using System.Security.Claims;
using AppSukran.Application.Abstractions.Notifications;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using AppSukran.Infrastructure.Persistence;
using AppSukran.Infrastructure.Push;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace AppSukran.API.Controllers;

/// <summary>
/// Cihaz bildirimleri (Web Push) için abonelik uçları.
/// Personel (işletme sahibi, mutfak, garson) hesabına bağlı abone olur; masadaki müşteri yalnızca
/// o masa oturumu için abone olur. Abonelik isteğe bağlıdır; kimseye otomatik izin sorulmaz.
/// </summary>
[ApiController]
[Route("api/push")]
public sealed class PushController(
    AppSukranDbContext db,
    IOptions<WebPushSettings> settings,
    ICurrentUserService currentUser,
    IPushNotifier pushNotifier) : ControllerBase
{
    private const string StaffRoles = nameof(UserRole.RestaurantOwner) + "," + nameof(UserRole.Kitchen) + "," + nameof(UserRole.Waiter);
    private const int MaxDevicesPerUser = 10;
    private const int MaxDevicesPerTable = 20;

    /// <summary>Tarayıcının abone olurken kullandığı açık anahtar. Bildirimler kapalıysa enabled=false.</summary>
    [HttpGet("public-key")]
    [AllowAnonymous]
    public ActionResult<PushPublicKeyResponse> GetPublicKey()
    {
        var options = settings.Value;
        return Ok(new PushPublicKeyResponse(options.Enabled, options.Enabled ? options.PublicKey!.Trim() : null));
    }

    [HttpPost("subscriptions")]
    [Authorize(Roles = StaffRoles + "," + nameof(UserRole.Customer))]
    public async Task<IActionResult> Subscribe([FromBody] PushSubscriptionRequest request, CancellationToken cancellationToken)
    {
        if (!settings.Value.Enabled) return Problem(statusCode: 503, title: "Bildirimler şu anda kapalı.");
        if (!WebPushEndpoints.IsAllowed(request.Endpoint) || !IsKey(request.P256dh, 65) || !IsKey(request.Auth, 16))
        {
            return Problem(statusCode: 400, title: "Geçersiz bildirim aboneliği.");
        }

        var restaurantId = currentUser.RestaurantId;
        if (string.IsNullOrWhiteSpace(restaurantId)) return Forbid();

        var isCustomer = currentUser.IsInRole(nameof(UserRole.Customer));
        string? userId = null;
        int? tableNo = null;
        string? tableSessionId = null;
        if (isCustomer)
        {
            if (!await db.HasGoldAsync(restaurantId, HttpContext.RequestAborted)) return Forbid();
            tableNo = currentUser.TableNo;
            tableSessionId = User.FindFirstValue("tableSessionId");
            if (tableNo is null || string.IsNullOrWhiteSpace(tableSessionId)) return Forbid();
        }
        else
        {
            userId = currentUser.UserId;
            if (string.IsNullOrWhiteSpace(userId)) return Forbid();
        }

        var endpoint = request.Endpoint!.Trim();
        var hash = WebPushEndpoints.Hash(endpoint);
        var subscription = await db.WebPushSubscriptions.FirstOrDefaultAsync(s => s.EndpointHash == hash, cancellationToken);
        if (subscription is null)
        {
            subscription = new WebPushSubscription { Endpoint = endpoint, EndpointHash = hash };
            db.WebPushSubscriptions.Add(subscription);
        }

        // Aynı cihaz başka bir hesaba ya da masaya geçtiyse kayıt yeni sahibine taşınır.
        subscription.UserId = userId;
        subscription.RestaurantId = restaurantId;
        subscription.TableNo = tableNo;
        subscription.TableSessionId = tableSessionId;
        subscription.P256dh = request.P256dh!.Trim();
        subscription.Auth = request.Auth!.Trim();
        await db.SaveChangesAsync(cancellationToken);

        // Sınırsız kayıt birikmesin: en eski cihazlar silinir.
        var siblings = isCustomer
            ? db.WebPushSubscriptions.Where(s => s.RestaurantId == restaurantId && s.TableNo == tableNo && s.UserId == null)
            : db.WebPushSubscriptions.Where(s => s.UserId == userId);
        var overflow = await siblings
            .OrderByDescending(s => s.CreatedAt)
            .Skip(isCustomer ? MaxDevicesPerTable : MaxDevicesPerUser)
            .ToListAsync(cancellationToken);
        if (overflow.Count > 0)
        {
            db.WebPushSubscriptions.RemoveRange(overflow);
            await db.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    /// <summary>Bildirimleri kapatma ya da çıkış: cihazın aboneliği silinir.</summary>
    [HttpPost("subscriptions/remove")]
    [Authorize]
    public async Task<IActionResult> Unsubscribe([FromBody] PushUnsubscribeRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Endpoint)) return NoContent();
        var hash = WebPushEndpoints.Hash(request.Endpoint.Trim());
        var subscription = await db.WebPushSubscriptions.FirstOrDefaultAsync(s => s.EndpointHash == hash, cancellationToken);
        if (subscription is not null && subscription.RestaurantId == currentUser.RestaurantId)
        {
            db.WebPushSubscriptions.Remove(subscription);
            await db.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    /// <summary>Personelin kendi cihazlarına deneme bildirimi.</summary>
    [HttpPost("test")]
    [Authorize(Roles = StaffRoles)]
    public IActionResult SendTest()
    {
        if (!settings.Value.Enabled) return Problem(statusCode: 503, title: "Bildirimler şu anda kapalı.");
        if (string.IsNullOrWhiteSpace(currentUser.RestaurantId) || string.IsNullOrWhiteSpace(currentUser.UserId)) return Forbid();
        pushNotifier.Notify(new PushNotification(
            currentUser.RestaurantId,
            "Bildirimler açık",
            "Yeni sipariş ve garson çağrılarında bu cihaza bildirim gelecek.",
            "test",
            UserId: currentUser.UserId));
        return Accepted();
    }

    /// <summary>Tarayıcı anahtarı base64url ve beklenen uzunlukta mı (p256dh 65, auth 16 bayt).</summary>
    private static bool IsKey(string? value, int expectedBytes)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > 200) return false;
        var text = value.Trim().Replace('-', '+').Replace('_', '/');
        text = text.PadRight(text.Length + (4 - text.Length % 4) % 4, '=');
        try
        {
            return Convert.FromBase64String(text).Length == expectedBytes;
        }
        catch (FormatException)
        {
            return false;
        }
    }
}

public sealed record PushPublicKeyResponse(bool Enabled, string? PublicKey);
public sealed record PushSubscriptionRequest(string? Endpoint, string? P256dh, string? Auth);
public sealed record PushUnsubscribeRequest(string? Endpoint);
