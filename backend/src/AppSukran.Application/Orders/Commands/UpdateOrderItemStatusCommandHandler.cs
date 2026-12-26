using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Notifications;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Application.Common.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using MediatR;

namespace AppSukran.Application.Orders.Commands;

public sealed class UpdateOrderItemStatusCommandHandler(IUnitOfWork unitOfWork, IOrderRealtimePublisher orderRealtimePublisher, IAuditLogService auditLogService, ICurrentUserService currentUserService, IRestaurantAccessGuard restaurantAccessGuard, IPushNotifier pushNotifier)
    : IRequestHandler<UpdateOrderItemStatusCommand, Unit>
{
    public async Task<Unit> Handle(UpdateOrderItemStatusCommand request, CancellationToken cancellationToken)
    {
        var repository = unitOfWork.Repository<Order>();
        var order = await repository.GetByIdAsync(request.OrderId, cancellationToken)
            ?? throw new InvalidOperationException("Order not found.");

        restaurantAccessGuard.EnsureCanAccess(order.RestaurantId);

        var item = order.Items.FirstOrDefault(orderItem => orderItem.OrderItemId == request.OrderItemId)
            ?? throw new InvalidOperationException("Order item not found.");

        if (item.PaymentStatus != PaymentStatus.Unpaid)
        {
            throw new InvalidOperationException("Paid or processing items cannot be modified.");
        }

        var becameReady = request.Status == OrderItemStatus.Ready && item.Status != OrderItemStatus.Ready;
        if (becameReady || (int)request.Status < (int)OrderItemStatus.Ready)
        {
            item.PickedUpAt = null;
            item.ReadyAt = becameReady ? DateTime.UtcNow : null;
        }
        item.Status = request.Status;
        await repository.ReplaceAsync(order, cancellationToken);
        await orderRealtimePublisher.PublishOrderUpdatedAsync(order, cancellationToken);

        if (becameReady)
        {
            // Salona (garson ve işletme sahibi) servis, masadaki müşteriye "hazır" bildirimi. Aynı siparişin bildirimleri tek kartta birleşir.
            pushNotifier.Notify(new PushNotification(
                order.RestaurantId,
                $"Servise hazır: Masa {order.TableNo}",
                $"{item.Name} hazır.",
                $"ready-{order.Id}",
                StaffRoles: PushAudiences.FloorStaff));
            pushNotifier.Notify(new PushNotification(
                order.RestaurantId,
                "Siparişiniz hazır",
                $"{item.Name} hazırlandı, birazdan masanıza gelecek.",
                $"ready-{order.Id}",
                TableNo: order.TableNo));
        }
        await auditLogService.RecordAsync("OrderItemStatusUpdated", nameof(OrderItem), item.OrderItemId, $"Status changed to {request.Status}.", currentUserService.UserId, cancellationToken);
        return Unit.Value;
    }
}