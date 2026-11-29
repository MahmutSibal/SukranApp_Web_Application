using AppSukran.Domain.Common;
using AppSukran.Domain.Enums;

namespace AppSukran.Domain.Entities;

public sealed class User : AggregateRoot
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public string? RestaurantId { get; set; }
    public bool IsActive { get; set; } = true;

    /// <summary>İletişim telefonu (QR menüden üye olan müşteri girer; isteğe bağlı).</summary>
    public string? Phone { get; set; }

    /// <summary>Adres (müşteri profili; isteğe bağlı).</summary>
    public string? Address { get; set; }

    /// <summary>
    /// Kampanya/ticari ileti izni (İYS kapsamında AÇIK RIZA). Varsayılan kapalıdır;
    /// yalnızca kullanıcı onay kutusunu işaretlerse açılır. <see cref="MarketingConsentAt"/>
    /// rızanın ne zaman verildiğinin kanıtıdır.
    /// </summary>
    public bool MarketingConsent { get; set; }

    public DateTime? MarketingConsentAt { get; set; }

    /// <summary>
    /// İki adımlı doğrulama (TOTP, Google Authenticator) gizli anahtarı, Base32. Veritabanında
    /// şifreli tutulur. Kurulum başlatılmış ama onaylanmamışsa dolu, <see cref="TwoFactorEnabled"/> false'tur.
    /// Developer rolü için zorunludur.
    /// </summary>
    public string? TwoFactorSecret { get; set; }

    public bool TwoFactorEnabled { get; set; }

    /// <summary>Son kabul edilen TOTP zaman adımı: aynı kodun ikinci kez kullanılmasını engeller.</summary>
    public long? TwoFactorLastStep { get; set; }

    /// <summary>
    /// Tek kullanımlık kurtarma kodlarının SHA-256 özetleri, ";" ile ayrılmış. Telefon kaybında
    /// bu kodlardan biriyle giriş yapılır; kullanılan kod listeden silinir. Açık hâlleri saklanmaz.
    /// </summary>
    public string? TwoFactorRecoveryCodes { get; set; }
}
