using System.Security.Claims;
using System.Text.Json;
using AppSukran.Application.Abstractions.Notifications;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using AppSukran.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace AppSukran.API.Controllers;

public record MapSeat(int TableNo, string Floor, double X, double Y, int Seats, string Shape, int Angle, string Zone);
public record FloorDocument(int Revision, string Story, string Offer, int Minutes, List<MapSeat> Tables);
public record ServiceRequest(string OrderId, string ItemId);

[ApiController, Route("api/smart"), Authorize, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class SmartMapController(AppSukranDbContext db, ICurrentUserService user,
    IOrderRealtimePublisher events, IMemoryCache cache) : ControllerBase
{
    private const string Staff = "RestaurantOwner,Waiter,Kitchen";
    private string Rid => user.RestaurantId ?? string.Empty;
    private bool Owner => user.IsInRole(nameof(UserRole.RestaurantOwner));
    private IQueryable<Order> Orders => db.Orders.Where(o => o.RestaurantId == Rid && !(o is Bill));
    private Task<Restaurant?> RestaurantAsync(CancellationToken ct) =>
        db.Restaurants.AsNoTracking().FirstOrDefaultAsync(r => r.Id == Rid, ct);

    private async Task<FloorDocument> ReadAsync(CancellationToken ct)
    {
        var json = await db.SmartFloors.AsNoTracking().Where(d => d.RestaurantId == Rid)
            .Select(d => d.LayoutJson).FirstOrDefaultAsync(ct);
        return json is null ? new(0, "", "", 15, []) : JsonSerializer.Deserialize<FloorDocument>(json)!;
    }

    [HttpGet("access"), Authorize(Roles = Staff)]
    public async Task<IActionResult> Access(CancellationToken ct) => Ok(new { gold = await db.HasGoldAsync(Rid, ct) });

    [HttpGet("map"), Authorize(Roles = Staff)]
    public async Task<IActionResult> Map(CancellationToken ct)
    {
        if (!await db.HasGoldAsync(Rid, ct)) return Forbid();
        var restaurant = await RestaurantAsync(ct);
        if (restaurant is null) return NotFound();
        var orders = await Orders.AsNoTracking().Where(o => o.SessionStatus == OrderSessionStatus.Active)
            .Select(o => new { o.Id, o.TableNo, o.CreatedAt, o.RemainingAmount,
                Items = o.Items.Select(i => new { i.OrderItemId, i.Name, i.Status, i.PickedUpAt }).ToList() })
            .ToListAsync(ct);
        return Ok(new { restaurant.Name, layout = await ReadAsync(ct), owner = Owner,
            tables = restaurant.Tables.OrderBy(t => t.TableNo).Select(t => new {
                t.TableNo, status = t.Status.ToString(), t.SessionOpenedAt, t.SessionDiscountPercent,
                qrToken = Owner ? t.QrToken : null,
                orders = orders.Where(o => o.TableNo == t.TableNo && t.Status == RestaurantTableStatus.Occupied
                    && t.SessionClosedAt == null && o.CreatedAt >= (t.SessionOpenedAt ?? DateTime.MinValue))
            }) });
    }

    [HttpPut("map"), Authorize(Roles = nameof(UserRole.RestaurantOwner)), RequestSizeLimit(160000)]
    public async Task<IActionResult> Save(FloorDocument input, CancellationToken ct)
    {
        if (!await db.HasGoldAsync(Rid, ct)) return Forbid();
        var restaurant = await RestaurantAsync(ct);
        if (restaurant is null) return NotFound();
        if (input.Story.Length > 2400 || input.Offer.Length > 240 || input.Minutes is < 1 or > 180
            || input.Tables.Count != restaurant.Tables.Count
            || !input.Tables.Select(t => t?.TableNo ?? -1).Order().SequenceEqual(restaurant.Tables.Select(t => t.TableNo).Order())
            || input.Tables.Any(t => t is null || string.IsNullOrWhiteSpace(t.Floor) || t.Floor.Length > 35
                || t.Zone is null || t.Zone.Length > 48 || t.Shape is not ("round" or "square" or "long")
                || t.Seats is < 1 or > 24 || t.Angle is < 0 or > 360 || !double.IsFinite(t.X) || !double.IsFinite(t.Y)
                || t.X is < 0 or > 100 || t.Y is < 0 or > 100))
            return BadRequest(new { message = "Masa listesi veya yerleşim değişti. Haritayı yenileyin." });

        var record = await db.SmartFloors.FindAsync([Rid], ct);
        if (record is null)
        {
            record = new SmartFloor { RestaurantId = Rid };
            db.SmartFloors.Add(record);
        }
        if (input.Revision != record.Revision) return Conflict();
        var saved = input with { Revision = ++record.Revision };
        record.LayoutJson = JsonSerializer.Serialize(saved);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { return Conflict(); }
        catch (DbUpdateException) when (input.Revision == 0) { return Conflict(); }
        return Ok(saved);
    }

    [HttpGet("analysis"), Authorize(Roles = nameof(UserRole.RestaurantOwner))]
    public async Task<IActionResult> Analysis([FromQuery] int days, CancellationToken ct)
    {
        if (!await db.HasGoldAsync(Rid, ct)) return Forbid();
        if (days is not (1 or 7 or 30)) return BadRequest();
        var since = DateTime.UtcNow.AddDays(-days);
        var rows = await Orders.AsNoTracking().Where(o => o.CreatedAt >= since)
            .GroupBy(o => o.TableNo).Select(g => new { TableNo = g.Key, Count = g.Count(),
                Amount = g.Sum(o => o.TotalAmount) }).ToListAsync(ct);
        return Ok(rows);
    }

    [HttpPost("pickup"), Authorize(Roles = "RestaurantOwner,Waiter")]
    public async Task<IActionResult> Pickup(ServiceRequest input, CancellationToken ct)
    {
        if (!await db.HasGoldAsync(Rid, ct)) return Forbid();
        var order = await Orders.FirstOrDefaultAsync(o => o.Id == input.OrderId && o.SessionStatus == OrderSessionStatus.Active, ct);
        if (order is null) return NotFound();
        var table = (await RestaurantAsync(ct))?.Tables.FirstOrDefault(t => t.TableNo == order.TableNo);
        var item = order.Items.FirstOrDefault(i => i.OrderItemId == input.ItemId);
        if (table is not { Status: RestaurantTableStatus.Occupied, SessionClosedAt: null }
            || order.CreatedAt < table.SessionOpenedAt || item is not { Status: OrderItemStatus.Ready, PickedUpAt: null })
            return Conflict();
        item.PickedUpAt = DateTime.UtcNow;
        order.Version++;
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { return Conflict(); }
        await events.PublishOrderUpdatedAsync(order, ct);
        return NoContent();
    }

    [HttpGet("live"), Authorize(Roles = nameof(UserRole.Customer))]
    public async Task<IActionResult> Live(CancellationToken ct)
    {
        if (!await db.HasGoldAsync(Rid, ct)) return NoContent();
        var restaurant = await RestaurantAsync(ct);
        var table = restaurant?.Tables.FirstOrDefault(t => t.TableNo == user.TableNo);
        if (table is not { Status: RestaurantTableStatus.Occupied, SessionClosedAt: null }
            || string.IsNullOrEmpty(table.TableSessionId) || table.TableSessionId != User.FindFirstValue("tableSessionId"))
            return Forbid();

        var layout = await ReadAsync(ct);
        var start = table.SessionOpenedAt ?? DateTime.MinValue;
        var active = Orders.AsNoTracking().Where(o => o.SessionStatus == OrderSessionStatus.Active);
        var ownOrders = active.Where(o => o.TableNo == table.TableNo && o.CreatedAt >= start);
        if (!await ownOrders.AnyAsync(ct)) return NoContent();
        var items = await ownOrders.SelectMany(o => o.Items).Where(i => i.PickedUpAt != null && i.Status == OrderItemStatus.Ready)
            .Select(i => i.OrderItemId).ToListAsync(ct);
        // Only aggregate history, never send other tables' orders, staff names or QR data to a guest.
        var stats = await cache.GetOrCreateAsync("live-times:"+Rid, async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(2);
            var cutoff = DateTime.UtcNow.AddDays(-30);
            var recent = await Orders.AsNoTracking().Where(o => o.CreatedAt >= cutoff)
                .SelectMany(o => o.Items.Where(i => i.ReadyAt != null)
                    .Select(i => new { o.CreatedAt, i.ReadyAt }))
                .OrderByDescending(i => i.ReadyAt).Take(100).ToListAsync(ct);
            var minutes = recent.Select(i => (i.ReadyAt!.Value - i.CreatedAt).TotalMinutes)
                .Where(m => m is >= 1 and <= 180).Order().ToArray();
            var queue = await active.CountAsync(o => o.Items.Any(i => (int)i.Status < (int)OrderItemStatus.Ready), ct);
            return new { median = minutes.Length >= 5 ? minutes[minutes.Length / 2] : 0, queue };
        });
        var eta = (stats!.median > 0 ? stats.median : layout.Minutes) + Math.Min(stats.queue / 3, 10);
        var own = layout.Tables.Find(t => t.TableNo == table.TableNo);
        return Ok(new { layout.Story, layout.Offer, picked = items, minutes = (int)Math.Ceiling(eta),
            historical = stats.median > 0, x = own?.X ?? 65, y = own?.Y ?? 58,
            seats = layout.Tables.Where(t => t.Floor == own?.Floor && t.TableNo != table.TableNo)
                .Select(t => new { t.X, t.Y }) });
    }
}
