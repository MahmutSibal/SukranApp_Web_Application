using AppSukran.Domain.Enums;

namespace AppSukran.Application.Abstractions.Notifications;

/// <summary>
/// Cihazlara, uygulama kapalıyken de ulaşan bildirim (Web Push) gönderir.
/// Notify hiçbir zaman beklemez ve hata fırlatmaz: mesaj bir kuyruğa bırakılır, arka planda gönderilir.
/// Bildirim gönderilemese bile sipariş, garson çağrısı gibi asıl işlem etkilenmez.
/// </summary>
public interface IPushNotifier
{
    void Notify(PushNotification notification);
}

/// <summary>
/// Kişisel veri içermeyen kısa bildirim. Hedef seçimi (biri yeterlidir):
/// - <see cref="StaffRoles"/>: restoranın bu rollerdeki aktif kullanıcıları (işletme sahibi, mutfak, garson),
/// - <see cref="UserId"/>: yalnızca o kullanıcı (deneme bildirimi),
/// - <see cref="TableNo"/>: o masada şu an oturan müşteri (yalnızca masanın güncel oturumu; önceki müşteriye gitmez).
/// </summary>
public sealed record PushNotification(
    string RestaurantId,
    string Title,
    string Body,
    string Tag,
    IReadOnlyCollection<UserRole>? StaffRoles = null,
    string? UserId = null,
    int? TableNo = null);

public static class PushAudiences
{
    public static readonly IReadOnlyCollection<UserRole> AllStaff = [UserRole.RestaurantOwner, UserRole.Kitchen, UserRole.Waiter];
    public static readonly IReadOnlyCollection<UserRole> FloorStaff = [UserRole.RestaurantOwner, UserRole.Waiter];
}
