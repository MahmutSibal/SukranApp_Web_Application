using System.Diagnostics;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using AppSukran.API.Security;
using AppSukran.API.Storage;
using AppSukran.Application.Abstractions.Notifications;
using AppSukran.Infrastructure.Persistence;
using AppSukran.Infrastructure.Settings;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace AppSukran.API.Controllers;

/// <summary>
/// Developer paneli (yalnızca Developer rolü): bu sunucunun kaynak kullanımı ve bağlı olduğu bütün servislerin
/// (veritabanı, Redis, R2, görsel servisi, WhatsApp, e-posta, PayTR, Turnstile, frontend) sağlığı.
///
/// Her backend kendi durumunu verir; panel iki backend'i ayrı ayrı sorar (aynı JWT ikisinde de geçer).
/// Yanıtta hiçbir gizli değer (parola, anahtar, bağlantı dizesi) bulunmaz; yalnızca açık/kapalı,
/// ulaşılabilir/ulaşılamaz ve gecikme.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = nameof(AppSukran.Domain.Enums.UserRole.Developer))]
public sealed class DeveloperController(
    AppSukranDbContext dbContext,
    IConfiguration configuration,
    IWebHostEnvironment environment,
    ImageStorage storage,
    TurnstileVerifier turnstile,
    IWhatsAppService whatsApp,
    IOptions<EmailSettings> emailOptions,
    IOptions<PayTrSettings> payTrOptions,
    IHttpClientFactory httpClientFactory,
    RedisHealthProbe redisProbe) : ControllerBase
{
    private static readonly DateTime ProcessStartedUtc = Process.GetCurrentProcess().StartTime.ToUniversalTime();
    private static readonly TimeSpan CheckTimeout = TimeSpan.FromSeconds(6);

    [HttpGet("status")]
    public async Task<ActionResult<DeveloperStatusResponse>> GetStatus(CancellationToken cancellationToken)
    {
        var serverTask = MeasureServerAsync(cancellationToken);

        var checks = new List<Task<ServiceCheck>>
        {
            Check("Veritabanı (SQL Server)", "database", async ct =>
            {
                await dbContext.Database.ExecuteSqlRawAsync("SELECT 1", ct);
                var pending = (await dbContext.Database.GetPendingMigrationsAsync(ct)).Count();
                return pending == 0 ? "Bağlı" : $"Bağlı, {pending} bekleyen migration var";
            }, cancellationToken),

            Check("Redis (canlı bildirim)", "redis", async ct =>
                redisProbe.IsConfigured ? await redisProbe.PingAsync(ct) : throw new ServiceDisabledException("SUKRAN_REDIS_CONNECTION tanımlı değil"),
                cancellationToken),

            Check("Cloudflare R2 (görsel deposu)", "storage", async ct =>
            {
                if (!storage.IsRemote) throw new ServiceDisabledException("Görseller sunucu diskinde");
                await storage.ExistsAsync("uploads/.saglik-kontrolu", ct);
                return storage.HasPublicUrl ? $"Bağlı, görseller {storage.PublicBaseUrl} üzerinden" : "Bağlı, görseller backend üzerinden";
            }, cancellationToken),

            Check("Görsel servisi", "media", async ct =>
            {
                if (!storage.HasPublicUrl) throw new ServiceDisabledException("Görsel servisi kullanılmıyor");
                return await HttpCheckAsync($"{storage.PublicBaseUrl}/health", 200, ct);
            }, cancellationToken),

            Check("WhatsApp servisi", "whatsapp", async ct =>
            {
                if (!whatsApp.IsEnabled) throw new ServiceDisabledException("WhatsApp doğrulaması kapalı");
                var status = await whatsApp.GetStatusAsync(ct);
                return status.Status switch
                {
                    "connected" => $"Bağlı{(status.PhoneNumber is null ? "" : $" (+{status.PhoneNumber})")}",
                    "failed" => throw new InvalidOperationException(status.LastError ?? "Oturum hatalı"),
                    _ => throw new DegradedException($"Servis ayakta, oturum: {status.Status}"),
                };
            }, cancellationToken),

            Check("E-posta (SMTP)", "email", async ct =>
            {
                var email = emailOptions.Value;
                if (!email.Enabled || string.IsNullOrWhiteSpace(email.Password)) throw new ServiceDisabledException("E-posta gönderimi kapalı");
                using var tcp = new TcpClient();
                await tcp.ConnectAsync(email.Host, email.Port, ct);
                return $"{email.Host}:{email.Port} erişilebilir";
            }, cancellationToken),

            Check("PayTR (kartla ödeme)", "payments", ct =>
            {
                var payTr = payTrOptions.Value;
                if (!payTr.IsConfigured) throw new ServiceDisabledException("PayTR anahtarları yok");
                return Task.FromResult(payTr.TestMode ? "Açık (TEST modu)" : "Açık (CANLI)");
            }, cancellationToken),

            Check("Robot doğrulaması (Turnstile)", "security", ct =>
                turnstile.IsEnabled ? Task.FromResult("Açık") : throw new ServiceDisabledException("Turnstile anahtarları yok"),
                cancellationToken),
        };

        // Frontend ve eski adres: kullanıcıların gerçekten açtığı adresler.
        var appBaseUrl = payTrOptions.Value.AppBaseUrl.TrimEnd('/');
        if (Uri.TryCreate(appBaseUrl, UriKind.Absolute, out _))
        {
            checks.Add(Check("Frontend (site)", "frontend", ct => HttpCheckAsync(appBaseUrl + "/", 200, ct), cancellationToken));
        }
        var legacyUrl = configuration["Developer:LegacyFrontendUrl"] ?? "https://sukranapp.runasp.net";
        checks.Add(Check("Eski adres yönlendirmesi", "frontend", ct => HttpCheckAsync(legacyUrl + "/", 301, ct), cancellationToken));

        var results = await Task.WhenAll(checks);
        return Ok(new DeveloperStatusResponse(await serverTask, results, DateTime.UtcNow));
    }

    private async Task<ServerMetrics> MeasureServerAsync(CancellationToken cancellationToken)
    {
        using var process = Process.GetCurrentProcess();
        var cpuBefore = process.TotalProcessorTime;
        var clock = Stopwatch.StartNew();
        await Task.Delay(500, cancellationToken);
        process.Refresh();
        var cpuPercent = (process.TotalProcessorTime - cpuBefore).TotalMilliseconds
                         / (clock.Elapsed.TotalMilliseconds * Environment.ProcessorCount) * 100;

        var gc = GC.GetGCMemoryInfo();
        ThreadPool.GetAvailableThreads(out var freeWorkers, out _);
        ThreadPool.GetMaxThreads(out var maxWorkers, out _);

        return new ServerMetrics(
            Instance: configuration["Instance:Name"] ?? "yerel",
            Host: Request.Host.Host,
            Environment: environment.EnvironmentName,
            Runtime: RuntimeInformation.FrameworkDescription,
            Os: RuntimeInformation.OSDescription,
            ProcessorCount: Environment.ProcessorCount,
            CpuPercent: Math.Round(Math.Clamp(cpuPercent, 0, 100), 1),
            MemoryMb: Math.Round(process.WorkingSet64 / 1024d / 1024d, 1),
            ManagedHeapMb: Math.Round(GC.GetTotalMemory(false) / 1024d / 1024d, 1),
            MemoryLimitMb: gc.TotalAvailableMemoryBytes > 0 ? Math.Round(gc.TotalAvailableMemoryBytes / 1024d / 1024d) : null,
            ThreadCount: process.Threads.Count,
            BusyWorkerThreads: maxWorkers - freeWorkers,
            GcCollections: GC.CollectionCount(0) + GC.CollectionCount(1) + GC.CollectionCount(2),
            UptimeSeconds: (long)(DateTime.UtcNow - ProcessStartedUtc).TotalSeconds,
            // Son yayın zamanı: sunucuya gönderilen ana derlemenin dosya tarihi.
            DeployedAtUtc: System.IO.File.GetLastWriteTimeUtc(typeof(DeveloperController).Assembly.Location),
            // Paylaşımlı IIS barındırmada GPU yoktur; alan bilerek boş döner.
            Gpu: null);
    }

    private async Task<string> HttpCheckAsync(string url, int expectedStatus, CancellationToken cancellationToken)
    {
        var client = httpClientFactory.CreateClient("developer-probe");
        using var response = await client.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        var code = (int)response.StatusCode;
        if (code != expectedStatus)
        {
            throw new InvalidOperationException($"HTTP {code} (beklenen {expectedStatus})");
        }
        return $"HTTP {code}";
    }

    private static async Task<ServiceCheck> Check(string name, string group, Func<CancellationToken, Task<string>> probe, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(CheckTimeout);
        var clock = Stopwatch.StartNew();
        try
        {
            var detail = await probe(timeout.Token);
            return new ServiceCheck(name, group, "ok", detail, clock.ElapsedMilliseconds);
        }
        catch (ServiceDisabledException exception)
        {
            return new ServiceCheck(name, group, "disabled", exception.Message, null);
        }
        catch (DegradedException exception)
        {
            return new ServiceCheck(name, group, "degraded", exception.Message, clock.ElapsedMilliseconds);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return new ServiceCheck(name, group, "down", $"{CheckTimeout.TotalSeconds:0} sn içinde yanıt yok", clock.ElapsedMilliseconds);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            // Ayrıntı kısaltılır: bağlantı dizesi gibi değerler mesajlarda geçebilir.
            var message = exception.Message.Length > 160 ? exception.Message[..160] + "…" : exception.Message;
            return new ServiceCheck(name, group, "down", message, clock.ElapsedMilliseconds);
        }
    }

    private sealed class ServiceDisabledException(string message) : Exception(message);

    private sealed class DegradedException(string message) : Exception(message);
}

/// <summary>Redis'e ayrı, hafif bir bağlantı: yalnızca Developer paneli için PING atar.</summary>
public sealed class RedisHealthProbe(IConfiguration configuration) : IDisposable
{
    private readonly string? _connection = (Environment.GetEnvironmentVariable("SUKRAN_REDIS_CONNECTION") ?? configuration["Redis:Connection"])?.Trim();
    private readonly SemaphoreSlim _gate = new(1, 1);
    private StackExchange.Redis.ConnectionMultiplexer? _multiplexer;

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_connection);

    public async Task<string> PingAsync(CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        try
        {
            _multiplexer ??= await StackExchange.Redis.ConnectionMultiplexer.ConnectAsync(_connection!);
        }
        finally
        {
            _gate.Release();
        }

        var latency = await _multiplexer.GetDatabase().PingAsync().WaitAsync(cancellationToken);
        return $"PING {latency.TotalMilliseconds:0} ms";
    }

    public void Dispose() => _multiplexer?.Dispose();
}

public sealed record DeveloperStatusResponse(ServerMetrics Server, IReadOnlyCollection<ServiceCheck> Services, DateTime CheckedAtUtc);

public sealed record ServerMetrics(
    string Instance, string Host, string Environment, string Runtime, string Os, int ProcessorCount,
    double CpuPercent, double MemoryMb, double ManagedHeapMb, double? MemoryLimitMb,
    int ThreadCount, int BusyWorkerThreads, int GcCollections, long UptimeSeconds, DateTime DeployedAtUtc, string? Gpu);

/// <param name="Status">ok | degraded | down | disabled</param>
public sealed record ServiceCheck(string Name, string Group, string Status, string Detail, long? LatencyMs);
