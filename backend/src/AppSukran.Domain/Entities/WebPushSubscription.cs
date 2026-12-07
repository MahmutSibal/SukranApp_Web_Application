using AppSukran.Domain.Common;

namespace AppSukran.Domain.Entities;

/// <summary>
/// Bir cihazın (telefon, tablet, bilgisayar) tarayıcı bildirim aboneliği.
/// - Personel aboneliği: <see cref="UserId"/> dolu; uygulama kapalıyken de yeni sipariş ve garson
///   çağrısı bildirimi alır.
/// - Müşteri aboneliği: <see cref="TableNo"/> ve <see cref="TableSessionId"/> dolu; yalnızca o masa
///   oturumu süresince "siparişiniz hazır" bildirimi alır. Oturum kapanınca bildirim gitmez ve kayıt silinir.
/// Endpoint, tarayıcı üreticisinin bildirim sunucusundaki adrestir (FCM, Mozilla, Apple, Microsoft);
/// P256dh ve Auth, bildirim içeriğini uçtan uca şifrelemek için tarayıcının verdiği anahtarlardır.
/// </summary>
public sealed class WebPushSubscription : AggregateRoot
{
    public string? UserId { get; set; }
    public string RestaurantId { get; set; } = string.Empty;
    public int? TableNo { get; set; }
    public string? TableSessionId { get; set; }
    public string Endpoint { get; set; } = string.Empty;

    /// <summary>Endpoint'in SHA-256 özeti (hex): aynı cihazın iki kez kaydolmasını engelleyen benzersiz anahtar.</summary>
    public string EndpointHash { get; set; } = string.Empty;

    public string P256dh { get; set; } = string.Empty;
    public string Auth { get; set; } = string.Empty;
    public DateTime? LastSuccessAt { get; set; }
}
