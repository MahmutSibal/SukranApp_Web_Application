using System.ComponentModel.DataAnnotations;

namespace AppSukran.Domain.Entities;

public sealed class SmartFloor
{
    [Key, MaxLength(32)]
    public string RestaurantId { get; set; } = "";
    [ConcurrencyCheck]
    public int Revision { get; set; }
    public string LayoutJson { get; set; } = "{}";
}
