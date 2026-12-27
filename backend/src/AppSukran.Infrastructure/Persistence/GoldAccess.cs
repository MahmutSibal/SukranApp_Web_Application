using AppSukran.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace AppSukran.Infrastructure.Persistence;

public static class GoldAccess
{
    // Gold is Business (4). Neither a trial nor the enterprise tier inherits Live.
    public static async Task<bool> HasGoldAsync(this AppSukranDbContext db, string? restaurantId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(restaurantId)) return false;
        var plan = await db.Subscriptions.AsNoTracking()
            .FirstOrDefaultAsync(s => s.RestaurantId == restaurantId, ct);
        var now = DateTime.UtcNow;
        return plan is { Plan: SubscriptionPlan.Business, Status: not SubscriptionStatus.Trialing }
            // Extensions start billing after the remaining days, but grant the active plan immediately.
            && plan.GrantsAccess(now);
    }
}
