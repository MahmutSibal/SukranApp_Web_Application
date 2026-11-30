using System.Data;
using System.Data.Common;
using System.Diagnostics;
using System.Text.RegularExpressions;
using AppSukran.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AppSukran.API.Developer;

/// <summary>
/// Developer paneli > SQL Konsolu: canlı veritabanında YALNIZCA OKUMA.
///
/// Üç kat koruma:
/// 1. Metin denetimi: yorumlar ve metin sabitleri ayıklanır; tek bir SELECT/WITH ifadesi olmalı,
///    veri ya da şema değiştiren, sistem yordamı çağıran ya da dış kaynağa erişen hiçbir anahtar sözcük olamaz.
/// 2. Sorgu her zaman bir işlem içinde çalışır ve ROLLBACK edilir: denetimden kaçan bir şey olsa bile kalıcı olmaz.
/// 3. Gizli sütunlar (şifre özeti, jeton özeti, 2FA anahtarı, kurtarma kodları, IBAN, kimlik no) maskelenir.
/// Ayrıca: 15 sn zaman aşımı, en fazla 500 satır; her sorgu denetim kaydına yazılır (DeveloperController).
/// </summary>
public sealed partial class DeveloperSqlConsole(AppSukranDbContext dbContext)
{
    public const int MaxRows = 500;

    private static readonly HashSet<string> ForbiddenWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "insert", "update", "delete", "merge", "drop", "alter", "create", "truncate", "grant", "revoke", "deny",
        "exec", "execute", "into", "openrowset", "opendatasource", "openquery", "openxml", "bulk", "backup", "restore",
        "dbcc", "kill", "shutdown", "waitfor", "use", "reconfigure", "checkpoint", "set", "declare", "begin", "commit",
        "rollback", "transaction", "cursor", "deallocate", "sp_executesql", "xp_cmdshell", "readtext", "writetext", "updatetext",
        // Not: "fetch" (OFFSET ... FETCH NEXT), "role", "user" gibi sütun/sözdizimi adları bilerek yasak değildir.
    };

    // Sütun adına göre maskelenecek gizli alanlar.
    private static readonly Regex SensitiveColumn = SensitiveColumnRegex();

    public sealed record SqlResult(IReadOnlyList<string> Columns, IReadOnlyList<object?[]> Rows, bool Truncated, long ElapsedMs, IReadOnlyList<string> MaskedColumns);

    public sealed record TableInfo(string Name, long RowCount, bool HasCreatedAt);

    /// <summary>Sorgu okuma dışında bir şey yapıyorsa anlaşılır bir hata fırlatır.</summary>
    public static void EnsureReadOnly(string? sql)
    {
        if (string.IsNullOrWhiteSpace(sql)) throw new InvalidOperationException("Sorgu boş.");
        if (sql.Length > 10_000) throw new InvalidOperationException("Sorgu çok uzun (en fazla 10.000 karakter).");

        // Yorumları ve metin sabitlerini ayıkla: 'DELETE' gibi sözcükler bir metnin içinde geçebilir.
        var stripped = BlockComment().Replace(sql, " ");
        stripped = LineComment().Replace(stripped, " ");
        stripped = StringLiteral().Replace(stripped, "''");
        stripped = BracketIdentifier().Replace(stripped, "[x]");
        stripped = stripped.Trim().TrimEnd(';').Trim();

        if (stripped.Contains(';')) throw new InvalidOperationException("Tek seferde yalnızca bir sorgu çalıştırılabilir.");
        if (!LeadingSelect().IsMatch(stripped)) throw new InvalidOperationException("Yalnızca SELECT (ya da WITH ... SELECT) sorgularına izin verilir.");

        foreach (Match word in Word().Matches(stripped))
        {
            if (ForbiddenWords.Contains(word.Value) || word.Value.StartsWith("xp_", StringComparison.OrdinalIgnoreCase) || word.Value.StartsWith("sp_", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException($"Bu konsol salt okunurdur; “{word.Value.ToUpperInvariant()}” kullanılamaz.");
            }
        }
    }

    public async Task<SqlResult> RunAsync(string sql, CancellationToken cancellationToken)
    {
        EnsureReadOnly(sql);
        var connection = dbContext.Database.GetDbConnection();
        var openedHere = connection.State != ConnectionState.Open;
        if (openedHere) await connection.OpenAsync(cancellationToken);

        await using var transaction = await connection.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
        var clock = Stopwatch.StartNew();
        try
        {
            await using var command = connection.CreateCommand();
            command.Transaction = transaction;
            command.CommandTimeout = 15;
            command.CommandText = sql;

            await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleResult, cancellationToken);
            var columns = Enumerable.Range(0, reader.FieldCount).Select(reader.GetName).ToList();
            var masked = columns.Select((name, index) => (name, index)).Where(c => SensitiveColumn.IsMatch(c.name)).ToList();
            var rows = new List<object?[]>();
            var truncated = false;

            while (await reader.ReadAsync(cancellationToken))
            {
                if (rows.Count >= MaxRows)
                {
                    truncated = true;
                    break;
                }
                var values = new object?[reader.FieldCount];
                for (var i = 0; i < reader.FieldCount; i++)
                {
                    values[i] = reader.IsDBNull(i) ? null : ToDisplay(reader.GetValue(i));
                }
                foreach (var (_, index) in masked)
                {
                    if (values[index] is not null) values[index] = "***";
                }
                rows.Add(values);
            }

            return new SqlResult(columns, rows, truncated, clock.ElapsedMilliseconds, masked.Select(c => c.name).ToList());
        }
        finally
        {
            // Okuma da olsa her zaman geri al: kalıcı hiçbir şey bırakma.
            await transaction.RollbackAsync(CancellationToken.None);
            if (openedHere) await connection.CloseAsync();
        }
    }

    public async Task<IReadOnlyList<TableInfo>> ListTablesAsync(CancellationToken cancellationToken)
    {
        var result = await RunAsync("""
            SELECT t.name, SUM(p.rows) AS row_count,
                   CASE WHEN EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = t.object_id AND c.name = 'CreatedAt') THEN 1 ELSE 0 END AS has_created
            FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
            WHERE t.is_ms_shipped = 0
            GROUP BY t.name, t.object_id ORDER BY t.name
            """, cancellationToken);
        return result.Rows.Select(row => new TableInfo((string)row[0]!, Convert.ToInt64(row[1]), Convert.ToInt32(row[2]) == 1)).ToList();
    }

    private static object ToDisplay(object value) => value switch
    {
        byte[] bytes => $"<{bytes.Length} bayt ikili veri>",
        DateTime dt => dt.ToString("yyyy-MM-dd HH:mm:ss"),
        _ => value,
    };

    [GeneratedRegex(@"/\*.*?\*/", RegexOptions.Singleline)]
    private static partial Regex BlockComment();

    [GeneratedRegex(@"--[^\r\n]*")]
    private static partial Regex LineComment();

    [GeneratedRegex(@"N?'(?:[^']|'')*'")]
    private static partial Regex StringLiteral();

    [GeneratedRegex(@"\[[^\]]*\]")]
    private static partial Regex BracketIdentifier();

    [GeneratedRegex(@"^\s*(\(\s*)*(select|with)\b", RegexOptions.IgnoreCase)]
    private static partial Regex LeadingSelect();

    [GeneratedRegex(@"[A-Za-z_][A-Za-z0-9_]*")]
    private static partial Regex Word();

    [GeneratedRegex(@"(?i)(password|hash|secret|token|recovery|iban|nationalid|identity|tckn|taxnumber|merchantkey|salt)")]
    private static partial Regex SensitiveColumnRegex();
}
