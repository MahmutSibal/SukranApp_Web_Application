using System.Security.Cryptography;
using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using FluentValidation;
using MediatR;

namespace AppSukran.Application.Profile.Commands;

/// <summary>
/// "Hesabımı sil" (KVKK m.11: kişisel verilerin silinmesini isteme hakkı).
///
/// - Müşteri ve personel: hesap hemen ANONİMLEŞTİRİLİR. Ad, e-posta, telefon, adres
///   silinir; hesap kapatılır, oturumlar sonlanır; yorumlardaki isim "Silinmiş kullanıcı"
///   olur. Kayıt satırı kalır çünkü siparişler/denetim kayıtları ona bağlıdır, ama kişiyi
///   tanımlayan hiçbir bilgi kalmaz.
/// - İşletme sahibi: hesap HEMEN silinir, işletmeye bağlı garson ve mutfak hesaplarıyla
///   birlikte. İşletme kapatılır (abonelik sona erer, masalar kapanır, QR kodları geçersiz
///   olur, cihaz bildirimleri silinir). Yasal saklama süresi olan sipariş, fatura ve ödeme
///   kayıtları silinmez ama artık kimseyi tanımlamaz. Bekleyen hakediş veya iade
///   olabileceği için Süper Admin'e bilgi notu düşer.
/// </summary>
public sealed record DeleteMyAccountCommand(string Password) : IRequest<DeleteMyAccountResult>;

/// <param name="Deleted">true: hesap silindi (anonimleştirildi).</param>
public sealed record DeleteMyAccountResult(bool Deleted, string Message);

public sealed class DeleteMyAccountCommandValidator : AbstractValidator<DeleteMyAccountCommand>
{
    public DeleteMyAccountCommandValidator()
    {
        RuleFor(x => x.Password).NotEmpty().WithMessage("Onay için şifrenizi girin.").MaximumLength(200);
    }
}

public sealed class DeleteMyAccountCommandHandler(
    IUnitOfWork unitOfWork,
    ICurrentUserService currentUserService,
    IPasswordHashingService passwordHashingService,
    AppSukran.Application.Abstractions.Notifications.IOrderRealtimePublisher realtime,
    IAuditLogService auditLogService) : IRequestHandler<DeleteMyAccountCommand, DeleteMyAccountResult>
{
    public const string DeletedName = "Silinmiş kullanıcı";

    public async Task<DeleteMyAccountResult> Handle(DeleteMyAccountCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId ?? throw new InvalidOperationException("User is not authenticated.");
        var users = unitOfWork.Repository<User>();
        var user = await users.GetByIdAsync(userId, cancellationToken)
            ?? throw new InvalidOperationException("Kullanıcı bulunamadı.");

        if (!passwordHashingService.VerifyPassword(request.Password, user.PasswordHash))
        {
            throw new InvalidOperationException("Şifre hatalı.");
        }

        if (user.Role == UserRole.SuperAdmin)
        {
            throw new InvalidOperationException("Süper Admin hesabı bu yolla silinemez.");
        }

        if (user.Role == UserRole.RestaurantOwner && !string.IsNullOrWhiteSpace(user.RestaurantId))
        {
            return await DeleteBusinessAsync(user, cancellationToken);
        }

        await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            await AnonymizeUserAsync(user, cancellationToken);
            await unitOfWork.CommitAsync(cancellationToken);
        }
        catch
        {
            await unitOfWork.RollbackAsync(cancellationToken);
            throw;
        }

        await auditLogService.RecordAsync("AccountDeleted", nameof(User), user.Id,
            "Kullanıcı hesabını sildi (anonimleştirildi).", user.Id, cancellationToken);

        return new DeleteMyAccountResult(true, "Hesabınız ve kişisel bilgileriniz silindi.");
    }

    private async Task<DeleteMyAccountResult> DeleteBusinessAsync(User owner, CancellationToken cancellationToken)
    {
        var restaurantId = owner.RestaurantId!;
        var now = DateTime.UtcNow;
        var users = unitOfWork.Repository<User>();
        var restaurants = unitOfWork.Repository<Restaurant>();
        var restaurant = await restaurants.GetByIdAsync(restaurantId, cancellationToken);
        int staffCount;
        var closedSessions = new List<string>();

        await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            // İşletmeye bağlı personel (garson, mutfak) sahibiyle birlikte silinir.
            var staff = await users.FindAsync(
                candidate => candidate.RestaurantId == restaurantId
                    && candidate.Id != owner.Id
                    && (candidate.Role == UserRole.Waiter || candidate.Role == UserRole.Kitchen),
                cancellationToken);
            staffCount = staff.Count;
            foreach (var member in staff)
            {
                await AnonymizeUserAsync(member, cancellationToken);
            }

            await AnonymizeUserAsync(owner, cancellationToken);

            if (restaurant is not null)
            {
                // Masalar kapanır ve QR kodları yenilenir: eski QR ile menü açılamaz, sipariş verilemez.
                foreach (var table in restaurant.Tables)
                {
                    if (!string.IsNullOrEmpty(table.TableSessionId))
                        closedSessions.Add($"qr:{restaurantId}:{table.TableNo}:{table.TableSessionId}");
                    table.Status = RestaurantTableStatus.Closed;
                    table.SessionClosedAt ??= now;
                    table.QrToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
                    table.TableSessionId = Guid.NewGuid().ToString("N");
                }

                await restaurants.ReplaceAsync(restaurant, cancellationToken);
            }

            // Abonelik hemen sona erer: panel, menü ve sipariş uçları erişimi keser.
            var subscriptions = unitOfWork.Repository<Subscription>();
            foreach (var subscription in await subscriptions.FindAsync(x => x.RestaurantId == restaurantId, cancellationToken))
            {
                subscription.Status = SubscriptionStatus.Cancelled;
                subscription.CancelledAt ??= now;
                subscription.CurrentPeriodEnd = now;
                subscription.TrialEndsAt = subscription.TrialEndsAt is null ? null : now;
                await subscriptions.ReplaceAsync(subscription, cancellationToken);
            }

            // Bu işletmenin cihaz bildirimi abonelikleri (personel ve masa) silinir.
            var pushSubscriptions = unitOfWork.Repository<WebPushSubscription>();
            foreach (var push in await pushSubscriptions.FindAsync(x => x.RestaurantId == restaurantId, cancellationToken))
            {
                await pushSubscriptions.DeleteAsync(push.Id, cancellationToken);
            }

            await unitOfWork.Repository<SupportRequest>().InsertAsync(new SupportRequest
            {
                RestaurantId = restaurantId,
                CreatedByUserId = null,
                BusinessName = restaurant?.Name ?? "İşletme",
                Topic = "İşletme hesabı silindi",
                Content = $"İşletme sahibi hesabını sildi (KVKK m.11). Sahip ve {staffCount} personel hesabı anında " +
                          "silindi, işletme kapatıldı. Bekleyen hakediş, kart ödemesi iadesi veya abonelik iadesi " +
                          "varsa kontrol edin. Sipariş, fatura ve ödeme kayıtları yasal saklama süresi boyunca tutulur.",
                Phone = string.Empty,
                IsCalled = false,
            }, cancellationToken);

            await unitOfWork.CommitAsync(cancellationToken);
        }
        catch
        {
            await unitOfWork.RollbackAsync(cancellationToken);
            throw;
        }

        await realtime.EndTableSessionsAsync(closedSessions);
        await auditLogService.RecordAsync("BusinessAccountDeleted", nameof(Restaurant), restaurantId,
            $"İşletme sahibi hesabını sildi; {staffCount} personel hesabı da silindi.", owner.Id, cancellationToken);

        return new DeleteMyAccountResult(true,
            staffCount > 0
                ? $"İşletme hesabınız ve {staffCount} personel hesabı silindi."
                : "İşletme hesabınız silindi.");
    }

    /// <summary>
    /// Kişiyi tanımlayan her şeyi siler ve hesabı kapatır. E-posta benzersiz olmak zorunda
    /// olduğu için kimliğe bağlı, gerçek olmayan bir adresle değiştirilir (aynı e-postayla
    /// yeniden kayıt olunabilsin). Kayıt satırı kalır: siparişler ve denetim kayıtları ona bağlı.
    /// </summary>
    private async Task AnonymizeUserAsync(User user, CancellationToken cancellationToken)
    {
        user.Name = DeletedName;
        user.Email = $"silindi-{user.Id}@silinmis.invalid";
        user.Phone = null;
        user.Address = null;
        user.MarketingConsent = false;
        user.MarketingConsentAt = null;
        user.IsActive = false;
        user.TwoFactorEnabled = false;
        user.TwoFactorSecret = null;
        user.TwoFactorRecoveryCodes = null;
        user.PasswordHash = passwordHashingService.HashPassword(Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)));
        await unitOfWork.Repository<User>().ReplaceAsync(user, cancellationToken);

        var tokens = unitOfWork.Repository<RefreshToken>();
        foreach (var token in await tokens.FindAsync(t => t.UserId == user.Id, cancellationToken))
        {
            await tokens.DeleteAsync(token.Id, cancellationToken);
        }

        await AnonymizeReviewsAsync(user.Id, cancellationToken);
    }

    private async Task AnonymizeReviewsAsync(string userId, CancellationToken cancellationToken)
    {
        var reviews = unitOfWork.Repository<Review>();
        // Kendi yorumları ve başkalarının yorumlarına yazdığı yanıtlar.
        var all = await reviews.FindAsync(
            r => r.UserId == userId || r.Replies.Any(reply => reply.UserId == userId), cancellationToken);

        foreach (var review in all)
        {
            if (review.UserId == userId)
            {
                review.UserName = DeletedName;
            }

            foreach (var reply in review.Replies.Where(reply => reply.UserId == userId))
            {
                reply.UserName = DeletedName;
            }

            await reviews.ReplaceAsync(review, cancellationToken);
        }
    }
}
