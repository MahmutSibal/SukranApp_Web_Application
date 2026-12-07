using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;

namespace AppSukran.Domain.Subscriptions;

/// <summary>
/// Sakin saat indirimi kuralları — tek kaynak. Restoran sahibi bir oran ve bir yoğunluk eşiği
/// belirler; doluluk eşiğin altındayken açılan masalar o oranda indirim alır.
/// </summary>
public static class QuietHourDiscount
{
    public const int MinPercent = 1;
    public const int MaxPercent = 90;
    public const int MinThreshold = 10;
    public const int MaxThreshold = 100;

    public static bool IsOccupied(RestaurantTable table)
        => table.Status == RestaurantTableStatus.Occupied && table.SessionClosedAt is null;

    /// <summary>Dolu masaların tüm masalara oranı (%). <paramref name="excludingTableNo"/> sayılmaz.</summary>
    public static int OccupancyPercent(Restaurant restaurant, int? excludingTableNo = null)
    {
        var tables = restaurant.Tables.Where(t => t.TableNo != excludingTableNo).ToList();
        if (tables.Count == 0) return 0;
        return (int)Math.Round(tables.Count(IsOccupied) * 100.0 / tables.Count);
    }

    /// <summary>Şu an açılacak bir masa indirim alır mı? Alırsa oranı, almazsa null.</summary>
    public static int? ForNewSession(Restaurant restaurant, int tableNo)
    {
        var settings = restaurant.Discount;
        if (!settings.Enabled || settings.Percent < MinPercent) return null;
        return OccupancyPercent(restaurant, tableNo) < settings.BusyThresholdPercent
            ? Math.Min(settings.Percent, MaxPercent)
            : null;
    }

    /// <summary>İndirimli tutar (kuruş); yarım kuruş müşteri lehine yukarı değil, en yakına yuvarlanır.</summary>
    public static long Apply(long price, int percent)
        => percent <= 0 ? price : price - (long)Math.Round(price * percent / 100m, MidpointRounding.AwayFromZero);
}
