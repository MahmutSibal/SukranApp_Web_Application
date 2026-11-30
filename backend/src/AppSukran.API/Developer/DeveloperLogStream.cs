using System.Text.RegularExpressions;
using System.Threading.Channels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace AppSukran.API.Developer;

/// <summary>
/// Developer paneli > Canlı Loglar. Uygulamanın uyarı ve hata kayıtlarını (ve AppSukran'ın kendi bilgi
/// kayıtlarını) bellekte son 500 satırlık bir halkada tutar ve SignalR ile Developer'lara anında akıtır.
/// Redis backplane açıkken iki sunucunun kayıtları da her bağlı panele ulaşır (satırda sunucu adı yazar).
///
/// Gizli değerler satıra yazılmadan maskelenir (parola, bağlantı dizesi, jeton, anahtar). Kayıtlar diske
/// yazılmaz; süreç yeniden başlayınca halka boşalır.
/// </summary>
public sealed record DeveloperLogEntry(long Id, DateTime TimeUtc, string Level, string Category, string Message, string? Exception, string Instance);

public sealed partial class DeveloperLogBuffer
{
    private const int Capacity = 500;
    private readonly DeveloperLogEntry[] _ring = new DeveloperLogEntry[Capacity];
    private readonly Lock _gate = new();
    private long _nextId;
    private int _count;

    public Channel<DeveloperLogEntry> Outgoing { get; } = Channel.CreateBounded<DeveloperLogEntry>(
        new BoundedChannelOptions(1000) { FullMode = BoundedChannelFullMode.DropOldest, SingleReader = true });

    public void Add(string level, string category, string message, Exception? exception, string instance)
    {
        DeveloperLogEntry entry;
        lock (_gate)
        {
            var id = ++_nextId;
            entry = new DeveloperLogEntry(id, DateTime.UtcNow, level, category, Mask(message), exception is null ? null : Mask(exception.ToString()), instance);
            _ring[(id - 1) % Capacity] = entry;
            _count = Math.Min(_count + 1, Capacity);
        }
        Outgoing.Writer.TryWrite(entry);
    }

    public IReadOnlyList<DeveloperLogEntry> Snapshot()
    {
        lock (_gate)
        {
            var list = new List<DeveloperLogEntry>(_count);
            for (var id = _nextId - _count + 1; id <= _nextId; id++)
            {
                list.Add(_ring[(id - 1) % Capacity]);
            }
            return list;
        }
    }

    // Parola, bağlantı dizesi parçaları, Bearer/JWT jetonları, query string'deki anahtarlar.
    [GeneratedRegex(@"(?i)(password|pwd|secret|token|apikey|api_key|access_token|refresh_token|merchant_key|merchant_salt|authorization)\s*[=:]\s*(""[^""]*""|'[^']*'|[^\s;,&""']+)")]
    private static partial Regex KeyValueSecret();

    [GeneratedRegex(@"(?i)bearer\s+[A-Za-z0-9\-_\.=]+")]
    private static partial Regex BearerToken();

    [GeneratedRegex(@"eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}")]
    private static partial Regex Jwt();

    public static string Mask(string text)
    {
        if (string.IsNullOrEmpty(text)) return text;
        var masked = KeyValueSecret().Replace(text, match => $"{match.Groups[1].Value}=***");
        masked = BearerToken().Replace(masked, "Bearer ***");
        masked = Jwt().Replace(masked, "***jwt***");
        return masked.Length > 8000 ? masked[..8000] + "…" : masked;
    }
}

public sealed class DeveloperLoggerProvider(DeveloperLogBuffer buffer, string instance) : ILoggerProvider
{
    public ILogger CreateLogger(string categoryName) => new DeveloperLogger(buffer, categoryName, instance);

    public void Dispose() { }

    private sealed class DeveloperLogger(DeveloperLogBuffer buffer, string category, string instance) : ILogger
    {
        // SignalR'ın kendi kayıtları akışa alınmaz: log gönderirken log üretip döngüye girmesin.
        private readonly bool _ignored = category.StartsWith("Microsoft.AspNetCore.SignalR", StringComparison.Ordinal)
                                         || category.StartsWith("Microsoft.AspNetCore.Http.Connections", StringComparison.Ordinal)
                                         || category.StartsWith("Microsoft.EntityFrameworkCore.Database.Command", StringComparison.Ordinal);

        private readonly bool _ownCode = category.StartsWith("AppSukran", StringComparison.Ordinal);

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel)
            => !_ignored && logLevel != LogLevel.None && (logLevel >= LogLevel.Warning || (_ownCode && logLevel >= LogLevel.Information));

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (!IsEnabled(logLevel)) return;
            buffer.Add(logLevel.ToString(), category, formatter(state, exception), exception, instance);
        }
    }
}

/// <summary>Developer'lara canlı log akışı. Yalnızca Developer rolü bağlanabilir.</summary>
[Authorize(Roles = nameof(AppSukran.Domain.Enums.UserRole.Developer))]
public sealed class DeveloperHub : Hub;

/// <summary>Halkaya düşen kayıtları SignalR ile gönderir (log yazan kodu bekletmez).</summary>
public sealed class DeveloperLogBroadcaster(DeveloperLogBuffer buffer, IHubContext<DeveloperHub> hub) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var entry in buffer.Outgoing.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await hub.Clients.All.SendAsync("log", entry, stoppingToken);
            }
            catch (Exception) when (!stoppingToken.IsCancellationRequested)
            {
                // Gönderilemeyen satır halkada durur; panel yeniden bağlanınca /api/developer/logs ile alır.
            }
        }
    }
}
