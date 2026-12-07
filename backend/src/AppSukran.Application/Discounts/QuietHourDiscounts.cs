using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Application.Common.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using AppSukran.Domain.Subscriptions;
using FluentValidation;
using MediatR;

namespace AppSukran.Application.Discounts;

/// <param name="OccupancyPercent">Şu anki doluluk (%).</param>
/// <param name="ActiveNow">Şu an açılacak bir masa indirim alır mı?</param>
public sealed record DiscountSettingsResponse(
    bool Enabled,
    int Percent,
    int BusyThresholdPercent,
    int OccupancyPercent,
    int OccupiedTables,
    int TotalTables,
    bool ActiveNow);

public sealed record GetDiscountSettingsQuery(string RestaurantId) : IRequest<DiscountSettingsResponse>;

public sealed class GetDiscountSettingsQueryHandler(IUnitOfWork unitOfWork, IRestaurantAccessGuard accessGuard)
    : IRequestHandler<GetDiscountSettingsQuery, DiscountSettingsResponse>
{
    public async Task<DiscountSettingsResponse> Handle(GetDiscountSettingsQuery request, CancellationToken cancellationToken)
    {
        accessGuard.EnsureCanAccess(request.RestaurantId);
        var restaurant = await unitOfWork.Repository<Restaurant>().GetByIdAsync(request.RestaurantId, cancellationToken)
            ?? throw new InvalidOperationException("İşletme bulunamadı.");
        return DiscountMapping.ToResponse(restaurant);
    }
}

public sealed record UpdateDiscountSettingsCommand(string RestaurantId, bool Enabled, int Percent, int BusyThresholdPercent)
    : IRequest<DiscountSettingsResponse>;

public sealed class UpdateDiscountSettingsCommandValidator : AbstractValidator<UpdateDiscountSettingsCommand>
{
    public UpdateDiscountSettingsCommandValidator()
    {
        RuleFor(x => x.Percent).InclusiveBetween(QuietHourDiscount.MinPercent, QuietHourDiscount.MaxPercent)
            .WithMessage($"İndirim oranı %{QuietHourDiscount.MinPercent} ile %{QuietHourDiscount.MaxPercent} arasında olmalı.");
        RuleFor(x => x.BusyThresholdPercent).InclusiveBetween(QuietHourDiscount.MinThreshold, QuietHourDiscount.MaxThreshold)
            .WithMessage($"Yoğunluk eşiği %{QuietHourDiscount.MinThreshold} ile %{QuietHourDiscount.MaxThreshold} arasında olmalı.");
    }
}

public sealed class UpdateDiscountSettingsCommandHandler(
    IUnitOfWork unitOfWork,
    IRestaurantAccessGuard accessGuard,
    ICurrentUserService currentUserService,
    IAuditLogService auditLogService,
    ISubscriptionGuard subscriptionGuard) : IRequestHandler<UpdateDiscountSettingsCommand, DiscountSettingsResponse>
{
    public async Task<DiscountSettingsResponse> Handle(UpdateDiscountSettingsCommand request, CancellationToken cancellationToken)
    {
        accessGuard.EnsureCanAccess(request.RestaurantId);
        // Kapatmak her pakette serbest; açmak Silver ve üstü paket ister.
        if (request.Enabled)
        {
            await subscriptionGuard.EnsureFeatureAsync(request.RestaurantId, SubscriptionFeature.QuietHourDiscount, cancellationToken);
        }

        var repository = unitOfWork.Repository<Restaurant>();
        var restaurant = await repository.GetByIdAsync(request.RestaurantId, cancellationToken)
            ?? throw new InvalidOperationException("İşletme bulunamadı.");

        // Yalnızca bundan sonra açılan masaları etkiler; açık masalar oturum başındaki oranı korur.
        restaurant.Discount.Enabled = request.Enabled;
        restaurant.Discount.Percent = request.Percent;
        restaurant.Discount.BusyThresholdPercent = request.BusyThresholdPercent;
        await repository.ReplaceAsync(restaurant, cancellationToken);
        await auditLogService.RecordAsync("DiscountSettingsUpdated", nameof(Restaurant), restaurant.Id,
            $"Sakin saat indirimi: {(request.Enabled ? "açık" : "kapalı")}, %{request.Percent}, eşik %{request.BusyThresholdPercent}.",
            currentUserService.UserId, cancellationToken);
        return DiscountMapping.ToResponse(restaurant);
    }
}

/// <summary>Masadaki müşterinin oturumuna uygulanan indirim (menüde göstermek için).</summary>
public sealed record MyTableDiscountResponse(int Percent);

public sealed record GetMyTableDiscountQuery : IRequest<MyTableDiscountResponse>;

public sealed class GetMyTableDiscountQueryHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUserService)
    : IRequestHandler<GetMyTableDiscountQuery, MyTableDiscountResponse>
{
    public async Task<MyTableDiscountResponse> Handle(GetMyTableDiscountQuery request, CancellationToken cancellationToken)
    {
        var restaurantId = currentUserService.RestaurantId;
        var tableNo = currentUserService.TableNo;
        if (!currentUserService.IsInRole(nameof(UserRole.Customer)) || string.IsNullOrWhiteSpace(restaurantId) || tableNo is null)
        {
            return new MyTableDiscountResponse(0);
        }

        var restaurant = await unitOfWork.Repository<Restaurant>().GetByIdAsync(restaurantId, cancellationToken);
        var table = restaurant?.Tables.FirstOrDefault(t => t.TableNo == tableNo.Value);
        return new MyTableDiscountResponse(table is not null && QuietHourDiscount.IsOccupied(table) ? table.SessionDiscountPercent ?? 0 : 0);
    }
}

internal static class DiscountMapping
{
    public static DiscountSettingsResponse ToResponse(Restaurant restaurant)
    {
        var occupied = restaurant.Tables.Count(QuietHourDiscount.IsOccupied);
        var settings = restaurant.Discount;
        var occupancy = QuietHourDiscount.OccupancyPercent(restaurant);
        return new DiscountSettingsResponse(
            settings.Enabled,
            settings.Percent,
            settings.BusyThresholdPercent,
            occupancy,
            occupied,
            restaurant.Tables.Count,
            settings.Enabled && occupancy < settings.BusyThresholdPercent);
    }
}
