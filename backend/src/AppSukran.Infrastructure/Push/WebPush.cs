using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using AppSukran.Application.Abstractions.Notifications;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using AppSukran.Infrastructure.Persistence;
using AppSukran.Infrastructure.Realtime;
using Lib.Net.Http.WebPush;
using Lib.Net.Http.WebPush.Authentication;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace AppSukran.Infrastructure.Push;

/// <summary>
/// VAPID anahtarları (Web Push kimliği). İkisi de tanımlı değilse bildirimler kapalıdır ve
/// hiçbir şey gönderilmez; uygulamanın geri kalanı aynen çalışır.
/// Ortam değişkenleri: SUKRAN_VAPID_PUBLIC_KEY, SUKRAN_VAPID_PRIVATE_KEY (base64url).
/// </summary>
public sealed class WebPushSettings
{
    public string? PublicKey { get; set; }
    public string? PrivateKey { get; set; }

    /// <summary>Bildirim sunucularına iletilen iletişim adresi (mailto: ya da https:).</summary>
    public string Subject { get; set; } = "https://sukranapp.com";

    public bool Enabled => !string.IsNullOrWhiteSpace(PublicKey) && !string.IsNullOrWhiteSpace(PrivateKey);
}

public static class WebPushEndpoints
{
    // Yalnızca tarayıcı üreticilerinin bildirim sunucularına istek atılır. Kullanıcının verdiği
    // adrese körü körüne istek atmak sunucuyu iç ağa saldırı aracı (SSRF) yapabilirdi.
    private static readonly string[] AllowedHostSuffixes =
    [
        "fcm.googleapis.com",          // Chrome, Edge (Android), Opera, Samsung
        "push.services.mozilla.com",   // Firefox
        "notify.windows.com",          // Edge (Windows)
        "push.apple.com",              // Safari (macOS, iOS 16.4+)
    ];

    public static bool IsAllowed(string? endpoint)
    {
        if (string.IsNullOrWhiteSpace(endpoint) || endpoint.Length > 1024) return false;
        if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps) return false;
        if (!uri.IsDefaultPort) return false;
        var host = uri.IdnHost.ToLowerInvariant();
        return AllowedHostSuffixes.Any(suffix => host == suffix || host.EndsWith("." + suffix, StringComparison.Ordinal));
    }

    public static string Hash(string endpoint)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(endpoint))).ToLowerInvariant();
}

/// <summary>
/// Bildirim kuyruğu. Notify anında döner; dolarsa en eski mesaj düşürülür (bildirim kaybı,
/// isteği yavaşlatmaktan iyidir). Her sunucu kendi kuyruğunu kendisi gönderir.
/// </summary>
public sealed class WebPushQueue(IOptions<WebPushSettings> settings, ILogger<WebPushQueue> logger) : IPushNotifier
{
    private readonly Channel<PushNotification> channel = Channel.CreateBounded<PushNotification>(
        new BoundedChannelOptions(1000) { FullMode = BoundedChannelFullMode.DropOldest, SingleReader = true });

    public ChannelReader<PushNotification> Reader => channel.Reader;

    public void Notify(PushNotification notification)
    {
        // Cihaz bildirimi kapalı olsa da ekran uyarısı gönderilir.
        if (!settings.Value.Enabled && !notification.InApp) return;
        if (!channel.Writer.TryWrite(notification))
        {
            logger.LogWarning("[Push] Kuyruğa yazılamadı: {Tag}", notification.Tag);
        }
    }
}

/// <summary>Kuyruktaki bildirimleri ilgili cihazlara (personel ya da masadaki müşteri) gönderir.</summary>
public sealed class WebPushDispatchWorker(
    WebPushQueue queue,
    IServiceScopeFactory scopeFactory,
    IHttpClientFactory httpClientFactory,
    IHubContext<OrderHub> hubContext,
    IOptions<WebPushSettings> settings,
    ILogger<WebPushDispatchWorker> logger) : BackgroundService
{
    public const string HttpClientName = "webpush";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var notification in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await DispatchAsync(notification, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "[Push] Bildirim gönderimi başarısız: {Tag}", notification.Tag);
            }
        }
    }

    private sealed record Target(WebPushSubscription Subscription, string Url);

    private async Task DispatchAsync(PushNotification notification, CancellationToken cancellationToken)
    {
        var options = settings.Value;
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppSukranDbContext>();

        // Re-check on dispatch so an old phone subscription cannot outlive Gold.
        if (notification.TableNo.HasValue && notification.Tag.StartsWith("ready-", StringComparison.Ordinal)
            && !await db.HasGoldAsync(notification.RestaurantId, cancellationToken)) return;

        if (notification.InApp)
        {
            try
            {
                await SendInAppAsync(notification, db, cancellationToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogWarning("[Bildirim] Ekran uyarısı gönderilemedi ({Tag}): {Message}", notification.Tag, exception.Message);
            }
        }

        if (!options.Enabled) return;
        var subscriptions = db.Set<WebPushSubscription>();
        var expired = new List<WebPushSubscription>();
        List<Target> targets;

        if (notification.TableNo is int tableNo)
        {
            // Müşteri: yalnızca masanın GÜNCEL oturumuna bağlı cihazlar. Önceki müşterinin aboneliği silinir.
            var restaurant = await db.Restaurants.FirstOrDefaultAsync(r => r.Id == notification.RestaurantId, cancellationToken);
            var table = restaurant?.Tables.FirstOrDefault(t => t.TableNo == tableNo);
            var currentSession = table is { Status: RestaurantTableStatus.Occupied, SessionClosedAt: null } ? table.TableSessionId : null;

            var tableSubscriptions = await subscriptions
                .Where(s => s.RestaurantId == notification.RestaurantId && s.TableNo == tableNo && s.UserId == null)
                .ToListAsync(cancellationToken);
            expired.AddRange(tableSubscriptions.Where(s => s.TableSessionId != currentSession));
            var url = $"/menu/{notification.RestaurantId}/{tableNo}";
            targets = tableSubscriptions
                .Where(s => currentSession is not null && s.TableSessionId == currentSession)
                .Select(s => new Target(s, url))
                .ToList();
        }
        else
        {
            // Personel: yalnızca o restorana bağlı, aktif ve hedef roldeki (ya da hedef) kullanıcıların cihazları.
            var roles = (notification.StaffRoles ?? []).ToList();
            var users = db.Users.Where(user => user.IsActive && user.RestaurantId == notification.RestaurantId);
            users = notification.UserId is not null
                ? users.Where(user => user.Id == notification.UserId)
                : users.Where(user => roles.Contains(user.Role));

            var rows = await subscriptions
                .Where(s => s.RestaurantId == notification.RestaurantId && s.UserId != null)
                .Join(users, s => s.UserId, user => user.Id, (s, user) => new { Subscription = s, user.Role })
                .ToListAsync(cancellationToken);
            targets = rows.Select(row => new Target(row.Subscription, StaffUrl(row.Role, notification.Tag))).ToList();
        }

        var delivered = new List<WebPushSubscription>();
        if (targets.Count > 0)
        {
            var client = new PushServiceClient(httpClientFactory.CreateClient(HttpClientName))
            {
                DefaultAuthentication = new VapidAuthentication(options.PublicKey!.Trim(), options.PrivateKey!.Trim()) { Subject = options.Subject },
            };

            foreach (var target in targets)
            {
                var payload = JsonSerializer.Serialize(new
                {
                    title = notification.Title,
                    body = notification.Body,
                    tag = notification.Tag,
                    url = target.Url,
                }, JsonOptions);

                try
                {
                    await client.RequestPushMessageDeliveryAsync(
                        new PushSubscription
                        {
                            Endpoint = target.Subscription.Endpoint,
                            Keys = new Dictionary<string, string>
                            {
                                ["p256dh"] = target.Subscription.P256dh,
                                ["auth"] = target.Subscription.Auth,
                            },
                        },
                        new PushMessage(payload) { Urgency = PushMessageUrgency.High, TimeToLive = 600 },
                        cancellationToken);
                    delivered.Add(target.Subscription);
                }
                catch (PushServiceClientException exception)
                    when (exception.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.Gone)
                {
                    // Tarayıcı aboneliği iptal etmiş (uygulama silinmiş, izin geri alınmış): kayıt silinir.
                    expired.Add(target.Subscription);
                }
                catch (Exception exception) when (exception is not OperationCanceledException)
                {
                    logger.LogWarning("[Push] {Host} bildirimi reddetti: {Message}",
                        new Uri(target.Subscription.Endpoint).Host, exception.Message);
                }
            }
        }

        if (delivered.Count == 0 && expired.Count == 0) return;
        var now = DateTime.UtcNow;
        foreach (var subscription in delivered) subscription.LastSuccessAt = now;
        subscriptions.RemoveRange(expired.Distinct());
        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("[Push] {Tag}: {Delivered} cihaza gönderildi, {Expired} eski abonelik silindi.",
            notification.Tag, delivered.Count, expired.Count);
    }

    /// <summary>
    /// Açık ekranlara anlık uyarı: masadaki müşteriye, hedef kullanıcıya ya da hedef rollerin
    /// gruplarına. Gruplar token'dan türetildiği için başka restoranın ekranına ulaşamaz.
    /// </summary>
    private async Task SendInAppAsync(PushNotification notification, AppSukranDbContext db, CancellationToken cancellationToken)
    {
        object Payload(string url) => new { title = notification.Title, body = notification.Body, tag = notification.Tag, url };

        if (notification.TableNo is int tableNo)
        {
            await hubContext.Clients.Group(OrderGroups.Table(notification.RestaurantId, tableNo))
                .SendAsync("notification", Payload($"/menu/{notification.RestaurantId}/{tableNo}"), cancellationToken);
            return;
        }

        if (notification.UserId is not null)
        {
            var role = await db.Users
                .Where(user => user.Id == notification.UserId && user.RestaurantId == notification.RestaurantId)
                .Select(user => (UserRole?)user.Role)
                .FirstOrDefaultAsync(cancellationToken);
            if (role is not null)
            {
                await hubContext.Clients.User(notification.UserId)
                    .SendAsync("notification", Payload(StaffUrl(role.Value, notification.Tag)), cancellationToken);
            }

            return;
        }

        foreach (var role in notification.StaffRoles ?? [])
        {
            await hubContext.Clients.Group(OrderGroups.Role(notification.RestaurantId, role.ToString()))
                .SendAsync("notification", Payload(StaffUrl(role, notification.Tag)), cancellationToken);
        }
    }

    /// <summary>Bildirime dokununca açılacak sayfa: etikete (olay türü) ve personelin rolüne göre.</summary>
    private static string StaffUrl(UserRole role, string tag)
    {
        var kind = tag.Split('-', 2)[0];
        if (role == UserRole.RestaurantOwner)
        {
            return kind switch
            {
                "waiter" => "/admin/tables",
                "payment" => "/admin/card-payments",
                "support" => "/admin/support",
                "subscription" => "/admin/subscription",
                _ => "/admin/orders/active",
            };
        }

        return kind switch
        {
            "waiter" or "payment" => "/kitchen/tables",
            "support" => "/kitchen/support",
            _ => "/kitchen/orders/active",
        };
    }
}
