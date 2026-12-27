using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Application.Common.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using MediatR;

namespace AppSukran.Application.Bills.Commands;

public sealed class CreateBillCommandHandler(IUnitOfWork unitOfWork, IAuditLogService auditLogService, ICurrentUserService currentUserService, IRestaurantAccessGuard restaurantAccessGuard) : IRequestHandler<CreateBillCommand, string>
{
    public async Task<string> Handle(CreateBillCommand request, CancellationToken cancellationToken)
    {
        restaurantAccessGuard.EnsureCanAccess(request.RestaurantId);

        var restaurant = await unitOfWork.Repository<Restaurant>().GetByIdAsync(request.RestaurantId, cancellationToken)
            ?? throw new InvalidOperationException("Restaurant not found.");

        var table = restaurant.Tables.FirstOrDefault(candidate => candidate.TableNo == request.TableNo)
            ?? throw new InvalidOperationException("Table not found.");

        if (table.Status != RestaurantTableStatus.Occupied ||
            table.TableSessionId != request.TableSessionId ||
            table.QrToken != request.QrToken ||
            table.SessionClosedAt.HasValue)
        {
            throw new InvalidOperationException("Invalid or expired table session.");
        }

        // Hesap, masanın açık siparişlerinden çıkarılır. "Orders" tablosu hesapları da
        // tuttuğu için (TPH) yalnızca gerçek sipariş kayıtları alınır.
        var sessionStart = table.SessionOpenedAt ?? throw new InvalidOperationException("Masa oturumu kapandı.");
        var activeOrders = (await unitOfWork.Repository<Order>().FindAsync(
                order => order.RestaurantId == request.RestaurantId
                    && order.TableNo == request.TableNo
                    && order.CreatedAt >= sessionStart
                    && order.SessionStatus == OrderSessionStatus.Active,
                cancellationToken))
            .Where(order => order.GetType() == typeof(Order))
            .ToList();

        var orderItems = activeOrders.SelectMany(order => order.Items).ToList();
        if (orderItems.Count == 0)
        {
            throw new InvalidOperationException("Bu masada hesabı çıkarılacak açık sipariş yok.");
        }

        // Masa oturumu başına tek hesap: hesabı bölüşen herkes aynı hesabı görür ve öder.
        // Her telefon ayrı hesap açsaydı aynı ürün iki kez ödenebilirdi.
        var bills = unitOfWork.Repository<Bill>();

        var existing = (await bills.FindAsync(
                candidate => candidate.RestaurantId == request.RestaurantId
                    && candidate.TableNo == request.TableNo
                    && candidate.SessionStatus == OrderSessionStatus.Active
                    && candidate.CreatedAt >= sessionStart,
                cancellationToken))
            .OrderByDescending(candidate => candidate.CreatedAt)
            .FirstOrDefault();

        if (existing is not null)
        {
            // Hesap istendikten sonra verilen siparişler aynı hesaba eklenir.
            var known = existing.Items.Select(item => item.SourceOrderItemId).Where(id => id != null).ToHashSet();
            var added = orderItems.Where(item => !known.Contains(item.OrderItemId)).Select(ToBillItem).ToList();
            if (added.Count > 0)
            {
                existing.Items.AddRange(added);
                existing.TotalAmount += added.Sum(item => item.Price);
                existing.RemainingAmount += added.Where(item => item.PaymentStatus != PaymentStatus.Paid).Sum(item => item.Price);
                await bills.ReplaceAsync(existing, cancellationToken);
            }
            return existing.Id;
        }

        var items = orderItems.Select(ToBillItem).ToList();
        var bill = new Bill
        {
            RestaurantId = request.RestaurantId,
            TableNo = request.TableNo,
            Items = items,
            SessionStatus = OrderSessionStatus.Active,
            TotalAmount = items.Sum(item => item.Price),
            RemainingAmount = items.Where(item => item.PaymentStatus != PaymentStatus.Paid).Sum(item => item.Price)
        };

        await bills.InsertAsync(bill, cancellationToken);
        await auditLogService.RecordAsync("BillCreated", nameof(Bill), bill.Id, $"Restaurant {bill.RestaurantId}, Table {bill.TableNo}.", currentUserService.UserId, cancellationToken);
        return bill.Id;
    }

    private static OrderItem ToBillItem(OrderItem item) => new()
    {
        MenuItemId = item.MenuItemId,
        Name = item.Name,
        Price = item.Price,
        ListPrice = item.ListPrice,
        DiscountPercent = item.DiscountPercent,
        Extras = item.Extras.ToList(),
        OrderedBy = item.OrderedBy,
        Status = item.Status,
        PaymentStatus = item.PaymentStatus,
        SourceOrderItemId = item.OrderItemId,
    };
}
