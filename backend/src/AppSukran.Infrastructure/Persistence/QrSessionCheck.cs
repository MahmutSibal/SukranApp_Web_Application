using System.Security.Claims;
using AppSukran.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace AppSukran.Infrastructure.Persistence;

public static class QrSessionCheck
{
    public static async Task<DateTime?> OpenedAtAsync(AppSukranDbContext db, ClaimsPrincipal user, CancellationToken ct)
    {
        var rid = user.FindFirstValue("restaurantId");
        var sid = user.FindFirstValue("tableSessionId");
        var qr = user.FindFirstValue("qrToken");
        if (string.IsNullOrEmpty(rid) || string.IsNullOrEmpty(sid) || string.IsNullOrEmpty(qr)
            || !int.TryParse(user.FindFirstValue("tableNo"), out var number)) return null;

        // Never cache positive results across requests: both API instances share this row.
        return await db.Restaurants.AsNoTracking().Where(r => r.Id == rid)
            .SelectMany(r => r.Tables).Where(t =>
            t.TableNo == number && t.Status == RestaurantTableStatus.Occupied && t.SessionClosedAt == null
            && t.TableSessionId == sid && t.QrToken == qr)
            .Select(t => t.SessionOpenedAt).SingleOrDefaultAsync(ct);
    }
}
