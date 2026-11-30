using AppSukran.API.Developer;
using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AppSukran.API.Controllers;

/// <summary>
/// Developer paneli araçları (yalnızca Developer rolü, girişte iki adımlı doğrulama zorunlu):
/// canlı log geçmişi ve salt okunur SQL konsolu. Kod düzenleme ve yayın GitHub üzerinden yapılır;
/// sunucuda GitHub ya da yayın anahtarı tutulmaz.
/// </summary>
[ApiController]
[Route("api/developer")]
[Authorize(Roles = nameof(AppSukran.Domain.Enums.UserRole.Developer))]
public sealed class DeveloperToolsController(
    DeveloperLogBuffer logBuffer,
    DeveloperSqlConsole sqlConsole,
    IAuditLogService auditLogService,
    ICurrentUserService currentUserService) : ControllerBase
{
    /// <summary>Bu sunucunun son 500 log satırı (canlı akış SignalR /hubs/developer üzerinden gelir).</summary>
    [HttpGet("logs")]
    public ActionResult<IReadOnlyList<DeveloperLogEntry>> GetLogs() => Ok(logBuffer.Snapshot());

    /// <summary>Tablolar ve satır sayıları.</summary>
    [HttpGet("sql/tables")]
    public async Task<ActionResult<IReadOnlyList<DeveloperSqlConsole.TableInfo>>> GetTables(CancellationToken cancellationToken)
        => Ok(await sqlConsole.ListTablesAsync(cancellationToken));

    /// <summary>Salt okunur sorgu. Her sorgu denetim kaydına yazılır.</summary>
    [HttpPost("sql/query")]
    [EnableRateLimiting("payments-write")]
    public async Task<ActionResult<DeveloperSqlConsole.SqlResult>> Query([FromBody] SqlQueryRequest request, CancellationToken cancellationToken)
    {
        var sql = request.Sql ?? string.Empty;
        DeveloperSqlConsole.EnsureReadOnly(sql);

        await auditLogService.RecordAsync("DeveloperSqlQuery", "Database", "-",
            sql.Length > 2000 ? sql[..2000] + "…" : sql, currentUserService.UserId, cancellationToken);

        return Ok(await sqlConsole.RunAsync(sql, cancellationToken));
    }
}

public sealed record SqlQueryRequest(string? Sql);
