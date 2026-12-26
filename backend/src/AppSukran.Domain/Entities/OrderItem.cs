using AppSukran.Domain.Enums;

namespace AppSukran.Domain.Entities;

public sealed class OrderItem
{
    public string OrderItemId { get; set; } = Guid.NewGuid().ToString("N");
    public string MenuItemId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    /// <summary>Müşterinin ödeyeceği tutar (varsa indirim düşülmüş).</summary>
    public long Price { get; set; }

    /// <summary>İndirimsiz fiyat. Eski kayıtlarda 0'dır (indirim yoktu, <see cref="Price"/> ile aynı).</summary>
    public long ListPrice { get; set; }

    /// <summary>Uygulanan indirim oranı (%); 0 = indirim yok.</summary>
    public int DiscountPercent { get; set; }

    /// <summary>Müşterinin seçtiği ücretli ek malzemeler. Fiyatları <see cref="Price"/> içinde sunucuda toplanır.</summary>
    public List<string> Extras { get; set; } = [];
    public string OrderedBy { get; set; } = string.Empty;
    public OrderItemStatus Status { get; set; }
    public DateTime? ReadyAt { get; set; }
    public DateTime? PickedUpAt { get; set; }
    public PaymentStatus PaymentStatus { get; set; }

    /// <summary>
    /// Hesap kalemlerinde, kalemin geldiği sipariş kalemi. Masanın tek hesabına sonradan
    /// verilen siparişler eklenirken aynı kalemin iki kez girmesini önler. Sipariş kalemlerinde boştur.
    /// </summary>
    public string? SourceOrderItemId { get; set; }
}