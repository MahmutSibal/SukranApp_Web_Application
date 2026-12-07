using AppSukran.Domain.Enums;

namespace AppSukran.Domain.Entities;

public sealed class RestaurantTable
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public int TableNo { get; set; }
    public string QrToken { get; set; } = string.Empty;
    public string TableSessionId { get; set; } = string.Empty;
    public DateTime? SessionOpenedAt { get; set; }
    public DateTime? SessionClosedAt { get; set; }
    public RestaurantTableStatus Status { get; set; }

    /// <summary>
    /// Bu oturuma uygulanan sakin saat indirimi (%). Masa açılırken belirlenir ve oturum boyunca
    /// değişmez: müşteri menüde gördüğü indirimi, sonradan salon dolsa da öder. null = indirim yok.
    /// </summary>
    public int? SessionDiscountPercent { get; set; }
}