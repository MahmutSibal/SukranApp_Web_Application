using AppSukran.Application.Discounts;
using AppSukran.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppSukran.API.Controllers;

/// <summary>Sakin saat indirimi: işletme sahibinin ayarı ve masadaki müşterinin indirimi.</summary>
[ApiController]
[Authorize]
public sealed class DiscountsController(IMediator mediator) : ControllerBase
{
    [HttpGet("api/restaurants/{restaurantId}/discount-settings")]
    [Authorize(Roles = nameof(UserRole.SuperAdmin) + "," + nameof(UserRole.RestaurantOwner))]
    public async Task<ActionResult<DiscountSettingsResponse>> Get(string restaurantId, CancellationToken cancellationToken)
        => Ok(await mediator.Send(new GetDiscountSettingsQuery(restaurantId), cancellationToken));

    [HttpPut("api/restaurants/{restaurantId}/discount-settings")]
    [Authorize(Roles = nameof(UserRole.RestaurantOwner))]
    public async Task<ActionResult<DiscountSettingsResponse>> Update(string restaurantId, [FromBody] UpdateDiscountSettingsRequest request, CancellationToken cancellationToken)
        => Ok(await mediator.Send(new UpdateDiscountSettingsCommand(restaurantId, request.Enabled, request.Percent, request.BusyThresholdPercent), cancellationToken));

    [HttpGet("api/discounts/my-table")]
    [Authorize(Roles = nameof(UserRole.Customer))]
    public async Task<ActionResult<MyTableDiscountResponse>> MyTable(CancellationToken cancellationToken)
        => Ok(await mediator.Send(new GetMyTableDiscountQuery(), cancellationToken));
}

public sealed record UpdateDiscountSettingsRequest(bool Enabled, int Percent, int BusyThresholdPercent);
