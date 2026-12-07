using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AppSukran.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PlanCardPaymentsAndDiscount : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "HasCardPayments",
                table: "PlanSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "HasQuietHourDiscount",
                table: "PlanSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            // Paket düzeni (2026-12): Süper Admin'in kaydettiği paketlerde de yeni içerik geçerli olsun.
            // Fiyat, paket adı, kampanya indirimi ve görünürlük DEĞİŞTİRİLMEZ; yalnızca açıklama,
            // özellik maddeleri ve özellik/limit alanları güncellenir.
            migrationBuilder.Sql(@"UPDATE PlanSettings SET Summary = N'Tüm özellikleri 14 gün boyunca ücretsiz deneyin; kart bilgisi gerekmez.', MaxQrOrdersPerPeriod = 1500, MaxKitchenPanels = 1, MaxWaiterPanels = 1, HasDetailedReports = 1, HasEvents = 1, HasCardPayments = 1, HasQuietHourDiscount = 1 WHERE [Plan] = 1;");
            migrationBuilder.Sql(@"UPDATE PlanSettings SET Summary = N'QR menü ve masadan siparişle hızlı başlamak isteyen küçük işletmeler için.', Bullets = N'Sınırsız QR sipariş' + CHAR(10) + N'Dinamik QR menü' + CHAR(10) + N'1 mutfak + 1 garson paneli' + CHAR(10) + N'Garson çağırma ve anlık bildirimler' + CHAR(10) + N'Uygulama gerektirmeyen müşteri bildirimleri' + CHAR(10) + N'Masadan iade talebi' + CHAR(10) + N'Masa ve QR kod yönetimi' + CHAR(10) + N'Sipariş geçmişi ve günlük kazanç', MaxQrOrdersPerPeriod = NULL, MaxKitchenPanels = 1, MaxWaiterPanels = 1, HasDetailedReports = 0, HasEvents = 0, HasCardPayments = 0, HasQuietHourDiscount = 0 WHERE [Plan] = 2;");
            migrationBuilder.Sql(@"UPDATE PlanSettings SET Summary = N'Masada kartla ödeme, hesap bölüşme ve raporlarla büyüyen restoranlar için.', Bullets = N'Bronz paketteki her şey' + CHAR(10) + N'Masadan kartla ödeme' + CHAR(10) + N'Hesap bölüşme: kendi siparişi, ürün seçerek ya da eşit' + CHAR(10) + N'Sakin saat indirimi' + CHAR(10) + N'2 mutfak + 3 garson paneli' + CHAR(10) + N'Detaylı satış raporları' + CHAR(10) + N'Öncelikli teknik destek', MaxQrOrdersPerPeriod = NULL, MaxKitchenPanels = 2, MaxWaiterPanels = 3, HasDetailedReports = 1, HasEvents = 0, HasCardPayments = 1, HasQuietHourDiscount = 1, IsHighlighted = 1 WHERE [Plan] = 3;");
            migrationBuilder.Sql(@"UPDATE PlanSettings SET Summary = N'Kalabalık salonlar ve etkinlik düzenleyen işletmeler için sınırsız ekip.', Bullets = N'Silver paketteki her şey' + CHAR(10) + N'Sınırsız mutfak ve garson paneli' + CHAR(10) + N'Etkinlik tahtası' + CHAR(10) + N'Gelişmiş performans raporları' + CHAR(10) + N'Öncelikli teknik destek', MaxQrOrdersPerPeriod = NULL, MaxKitchenPanels = NULL, MaxWaiterPanels = NULL, HasDetailedReports = 1, HasEvents = 1, HasCardPayments = 1, HasQuietHourDiscount = 1, IsHighlighted = 0 WHERE [Plan] = 4;");
            migrationBuilder.Sql(@"UPDATE PlanSettings SET Summary = N'Çok şubeli ve özel entegrasyon ihtiyacı bulunan işletmeler için.', Bullets = N'Gold paketteki her şey' + CHAR(10) + N'Çoklu şube yönetimi' + CHAR(10) + N'Şubeler arası performans takibi' + CHAR(10) + N'İşletmeye özel raporlama' + CHAR(10) + N'Özel ödeme ve POS entegrasyonları' + CHAR(10) + N'Markaya özel QR menü tasarımı' + CHAR(10) + N'Özel API entegrasyonları' + CHAR(10) + N'7/24 öncelikli teknik destek', MaxQrOrdersPerPeriod = NULL, MaxKitchenPanels = NULL, MaxWaiterPanels = NULL, HasDetailedReports = 1, HasEvents = 1, HasCardPayments = 1, HasQuietHourDiscount = 1 WHERE [Plan] = 5;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HasCardPayments",
                table: "PlanSettings");

            migrationBuilder.DropColumn(
                name: "HasQuietHourDiscount",
                table: "PlanSettings");
        }
    }
}
