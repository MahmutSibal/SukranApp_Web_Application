using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Application.Common.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using MediatR;

namespace AppSukran.Application.Orders.Commands;

public sealed class DeleteOrderCommandHandler(IUnitOfWork unitOfWork, IAuditLogService auditLogService, ICurrentUserService currentUserService, IRestaurantAccessGuard restaurantAccessGuard) : IRequestHandler<DeleteOrderCommand, Unit>
{
    public async Task<Unit> Handle(DeleteOrderCommand request, CancellationToken cancellationToken)
    {
        var repository = unitOfWork.Repository<Order>();
        var order = await repository.GetByIdAsync(request.OrderId, cancellationToken)
            ?? throw new InvalidOperationException("Order not found.");

        restaurantAccessGuard.EnsureCanAccess(order.RestaurantId);

        // İptal edilen siparişte servis edilmemiş ürünlerin stoğu geri eklenir (stok takibi yapılanlarda).
        var returned = order.Items
            .Where(item => item.Status != OrderItemStatus.Delivered && !string.IsNullOrEmpty(item.MenuItemId))
            .GroupBy(item => item.MenuItemId)
            .ToDictionary(group => group.Key, group => group.Count());

        var menuRepository = unitOfWork.Repository<MenuItem>();
        var ids = returned.Keys.ToList();
        List<MenuItem> tracked = ids.Count == 0
            ? []
            : (await menuRepository.FindAsync(item => ids.Contains(item.Id) && item.RestaurantId == order.RestaurantId, cancellationToken))
                .Where(item => item.StockQuantity.HasValue)
                .ToList();

        await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            foreach (var menuItem in tracked)
            {
                menuItem.StockQuantity = Math.Min(1_000_000, menuItem.StockQuantity!.Value + returned[menuItem.Id]);
                await menuRepository.ReplaceAsync(menuItem, cancellationToken);
            }

            await repository.DeleteAsync(request.OrderId, cancellationToken);
            await unitOfWork.CommitAsync(cancellationToken);
        }
        catch
        {
            await unitOfWork.RollbackAsync(cancellationToken);
            throw;
        }

        await auditLogService.RecordAsync("OrderDeleted", nameof(Order), request.OrderId, "Order deleted.", currentUserService.UserId, cancellationToken);
        return Unit.Value;
    }
}