using AppSukran.Domain.Common;

namespace AppSukran.Domain.Entities;

public sealed class Restaurant : AggregateRoot
{
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string OwnerId { get; set; } = string.Empty;
    public double Longitude { get; set; }
    public double Latitude { get; set; }
    public string Address { get; set; } = string.Empty;

    /// <summary>
    /// İşletmenin, satışlarına ilişkin mali belge (ÖKC fişi, e-Arşiv, e-Fatura) düzenleme
    /// yükümlülüğünün kendisine ait olduğunu kabul ettiği an (UTC). Eski kayıtlarda boştur.
    /// </summary>
    public DateTime? FiscalResponsibilityAcceptedAt { get; set; }

    public List<RestaurantTable> Tables { get; set; } = [];
    public RestaurantFinancials Financials { get; set; } = new();

    /// <summary>Yoğunluğa bağlı indirim ayarı (bkz. <see cref="Subscriptions.QuietHourDiscount"/>).</summary>
    public RestaurantDiscountSettings Discount { get; set; } = new();
}

/// <summary>
/// Sakin saat indirimi: restoran yoğun değilken açılan masalara otomatik indirim.
/// Doluluk, açılan masa sayılmadan, dolu masaların toplam masalara oranıdır.
/// </summary>
public sealed class RestaurantDiscountSettings
{
    public bool Enabled { get; set; }

    /// <summary>İndirim oranı (%), 1–90.</summary>
    public int Percent { get; set; } = 10;

    /// <summary>Doluluk bu yüzdenin ALTINDAYSA indirim uygulanır; üstündeyse (yoğun) uygulanmaz.</summary>
    public int BusyThresholdPercent { get; set; } = 50;
}

public sealed class RestaurantFinancials
{
    public long TotalRevenue { get; set; }
    public long MonthlyProfit { get; set; }
}