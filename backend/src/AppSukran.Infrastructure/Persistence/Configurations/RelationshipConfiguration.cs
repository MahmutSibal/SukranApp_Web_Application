using AppSukran.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AppSukran.Infrastructure.Persistence.Configurations;

/// <summary>
/// Tablolar arası yabancı anahtarlar (ilişkisel bütünlük). Var olmayan bir restorana veya
/// kullanıcıya bağlı kayıt yazılamaz; restoran silinemez (yalnızca kapatılır), kullanıcı
/// silinince oturum/token kayıtları birlikte silinir, "kim yaptı" alanları boşalır.
///
/// Bilerek ilişkilendirilmeyenler:
/// - AuditLogs: denetim kaydı hiçbir silmeden etkilenmemeli; ActorUserId QR müşterisi de olabilir.
/// - Reviews/ReviewReplies/ReviewReactions.UserId: QR müşterileri "qr:..." sentetik kimlik taşır.
/// - OrderItems.MenuItemId: ürün silinse de sipariş geçmişi (ad, fiyat) korunur.
/// - Ayar tabloları (PlanSettings, PlatformPaymentSettings, MaintenanceSettings, PlanCatalogSettings)
///   ve PhoneVerifications: tek satırlık ayar ya da telefona bağlı, başka tabloya bağlı değil.
/// </summary>
internal static class RelationshipConfiguration
{
    public static void ConfigureRelationships(this ModelBuilder modelBuilder)
    {
        // --- Restorana bağlı tablolar ---
        modelBuilder.Entity<Category>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<MenuItem>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Order>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Event>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<BillingProfile>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<CardPayment>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<RefundRequest>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Review>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Subscription>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<WebPushSubscription>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<Complaint>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<SupportRequest>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<User>().HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        // Ödeme ayarının kimliği restoranın kimliğidir (bire bir).
        modelBuilder.Entity<RestaurantPaymentSettings>().HasOne<Restaurant>().WithOne().HasForeignKey<RestaurantPaymentSettings>(x => x.Id).OnDelete(DeleteBehavior.Restrict);

        // Restoranın sahibi bir kullanıcıdır; sahibi olduğu işletme varken kullanıcı silinemez.
        modelBuilder.Entity<Restaurant>().HasOne<User>().WithMany().HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.Restrict);

        // Kart ödemesi ödenen adisyona bağlı; adisyon silinirse ödeme kaydı kalır, bağ boşalır.
        modelBuilder.Entity<CardPayment>().HasOne<Bill>().WithMany().HasForeignKey(x => x.BillId).OnDelete(DeleteBehavior.SetNull);

        // --- Kullanıcıya bağlı tablolar ---
        modelBuilder.Entity<RefreshToken>().HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<PasswordResetToken>().HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<WebPushSubscription>().HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Campaign>().HasOne<User>().WithMany().HasForeignKey(x => x.CreatedByUserId).OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<RefundRequest>().HasOne<User>().WithMany().HasForeignKey(x => x.ResolvedByUserId).OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<SupportRequest>().HasOne<User>().WithMany().HasForeignKey(x => x.CreatedByUserId).OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<SiteMediaItem>().HasOne<User>().WithMany().HasForeignKey(x => x.UploadedByUserId).OnDelete(DeleteBehavior.SetNull);

        // SQL Server aynı tablodan aynı tabloya birden çok zincirleme işlem kabul etmez; bu alanlar
        // kullanıcı silinmeden önce uygulama tarafından boşaltılır (DeleteUserCommandHandler).
        modelBuilder.Entity<SiteDesign>().HasOne<User>().WithMany().HasForeignKey(x => x.PublishedByUserId).OnDelete(DeleteBehavior.ClientSetNull);
        modelBuilder.Entity<SiteDesign>().HasOne<User>().WithMany().HasForeignKey(x => x.DraftUpdatedByUserId).OnDelete(DeleteBehavior.ClientSetNull);
        modelBuilder.Entity<SiteDesign>().HasOne<User>().WithMany().HasForeignKey(x => x.PendingSubmittedByUserId).OnDelete(DeleteBehavior.ClientSetNull);
        modelBuilder.Entity<SiteDesignVersion>().HasOne<User>().WithMany().HasForeignKey(x => x.SubmittedByUserId).OnDelete(DeleteBehavior.ClientSetNull);
        modelBuilder.Entity<SiteDesignVersion>().HasOne<User>().WithMany().HasForeignKey(x => x.ApprovedByUserId).OnDelete(DeleteBehavior.ClientSetNull);
    }
}
