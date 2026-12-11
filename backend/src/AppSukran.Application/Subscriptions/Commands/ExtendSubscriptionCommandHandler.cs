using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using AppSukran.Domain.Subscriptions;
using MediatR;

namespace AppSukran.Application.Subscriptions.Commands;

public sealed class ExtendSubscriptionCommandHandler(
    IUnitOfWork unitOfWork,
    IAuditLogService auditLogService,
    ICurrentUserService currentUserService) : IRequestHandler<ExtendSubscriptionCommand, Unit>
{
    /// <summary>Ödemesiz (demo / destek) paket en fazla bu kadar ay verilebilir; uzatmak için yeniden, gerekçeyle verilir.</summary>
    public const int MaxFreeMonths = 3;

    public async Task<Unit> Handle(ExtendSubscriptionCommand request, CancellationToken cancellationToken)
    {
        // Yalnızca SuperAdmin çağırabilir (controller), yine de istek burada da sınırlandırılır.
        if (!currentUserService.IsInRole(nameof(UserRole.SuperAdmin)))
            throw new UnauthorizedAccessException("Bu işlem için yetkiniz yok.");
        if (!Enum.IsDefined(request.Plan) || request.Plan == SubscriptionPlan.Trial)
            throw new InvalidOperationException("Geçersiz paket. Bronz, Silver, Gold veya Kurumsal seçin.");
        if (request.Months is < 1 or > 36)
            throw new InvalidOperationException("Süre 1 ile 36 ay arasında olmalı.");
        if (request.RecordedAmount is < 0)
            throw new InvalidOperationException("Tutar negatif olamaz.");

        // Ödeme kaydı olmadan verilen paket: gerekçe zorunlu, süre kısa, gelir istatistiğine yansımaz.
        var isFree = request.RecordedAmount is null or 0;
        var note = request.Note?.Trim() ?? string.Empty;
        if (isFree && request.Months > MaxFreeMonths)
            throw new InvalidOperationException($"Ödemesiz paket en fazla {MaxFreeMonths} ay verilebilir. Süre dolunca gerekirse yeniden verin.");
        if (isFree && note.Length < 5)
            throw new InvalidOperationException("Ödemesiz paket için gerekçe yazmalısınız (ör. \"X firmasına demo\").");

        if (await unitOfWork.Repository<Restaurant>().GetByIdAsync(request.RestaurantId, cancellationToken) is null)
            throw new InvalidOperationException("İşletme bulunamadı.");

        var repository = unitOfWork.Repository<Subscription>();
        var subscriptions = await repository.FindAsync(
            subscription => subscription.RestaurantId == request.RestaurantId, cancellationToken);

        var now = DateTime.UtcNow;
        var subscription = subscriptions.FirstOrDefault();

        if (subscription is null)
        {
            subscription = new Subscription
            {
                RestaurantId = request.RestaurantId,
                CurrentPeriodStart = now,
                CurrentPeriodEnd = now,
            };
            await repository.InsertAsync(subscription, cancellationToken);
        }

        var periodStart = subscription.CurrentPeriodEnd > now ? subscription.CurrentPeriodEnd : now;
        var periodEnd = periodStart.AddMonths(request.Months);

        subscription.Plan = request.Plan;
        subscription.Status = SubscriptionStatus.Active;
        subscription.CurrentPeriodStart = periodStart;
        subscription.CurrentPeriodEnd = periodEnd;
        subscription.BillingPeriodMonths = request.Months;
        subscription.PricePerPeriod = isFree ? 0 : request.RecordedAmount!.Value;
        subscription.CancelledAt = null;

        if (request.RecordedAmount is > 0)
        {
            subscription.LastPaymentAt = now;
            subscription.Payments.Add(new SubscriptionPayment
            {
                Amount = request.RecordedAmount.Value,
                PaidAt = now,
                Provider = "Manual",
                PeriodEnd = periodEnd,
                TransactionId = null,
            });
        }

        await repository.ReplaceAsync(subscription, cancellationToken);
        await auditLogService.RecordAsync(
            isFree ? "SubscriptionGrantedFree" : "SubscriptionExtended", nameof(Subscription), subscription.Id,
            $"{PlanCatalog.Get(request.Plan).DisplayName}, +{request.Months} ay{(isFree ? ", ödemesiz" : string.Empty)}. {note}".Trim(),
            currentUserService.UserId, cancellationToken);

        return Unit.Value;
    }
}
