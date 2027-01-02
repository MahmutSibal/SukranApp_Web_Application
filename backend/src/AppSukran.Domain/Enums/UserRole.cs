namespace AppSukran.Domain.Enums;

public enum UserRole
{
    SuperAdmin = 1,
    RestaurantOwner = 2,
    Customer = 4,
    // Restoran personeli rolleri (işletme sahibine bağlı çalışanlar)
    Kitchen = 8,
    Waiter = 16,
    // Teknik ekip: yalnızca Developer panelini (sunucu ve servis sağlığı) görür; restoran,
    // ödeme ve kullanıcı verisine erişimi yoktur. Hesabı SuperAdmin açar.
    Developer = 32,
    // Tasarım ekibi: yalnızca Tasarım panelini (site teması ve genel sayfa içerikleri) görür;
    // restoran, ödeme ve kullanıcı verisine erişimi yoktur. Değişiklikleri SuperAdmin onaylayınca yayına girer.
    Designer = 64,
    MobileDeveloper = 128
}