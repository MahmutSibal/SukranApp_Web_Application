using AppSukran.Application.Abstractions.Notifications;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Domain.Entities;
using FluentValidation;
using MediatR;

namespace AppSukran.Application.Support.Commands;

/// <summary>SuperAdmin destek talebine cevap yazar; cevap işletme sahibinin Destek sayfasında görünür.</summary>
public sealed record ReplySupportRequestCommand(string Id, string Reply) : IRequest<Unit>;

public sealed class ReplySupportRequestCommandValidator : AbstractValidator<ReplySupportRequestCommand>
{
    public ReplySupportRequestCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Reply).NotEmpty().WithMessage("Cevap boş olamaz.").MaximumLength(2000);
    }
}

public sealed class ReplySupportRequestCommandHandler(IUnitOfWork unitOfWork, IPushNotifier pushNotifier)
    : IRequestHandler<ReplySupportRequestCommand, Unit>
{
    public async Task<Unit> Handle(ReplySupportRequestCommand request, CancellationToken cancellationToken)
    {
        var repository = unitOfWork.Repository<SupportRequest>();
        var entity = await repository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new InvalidOperationException("Destek talebi bulunamadı.");

        entity.Reply = request.Reply.Trim();
        entity.RepliedAt = DateTime.UtcNow;

        await repository.ReplaceAsync(entity, cancellationToken);

        // Talebi açan kişiye (işletme sahibi ya da personel) haber verilir.
        if (!string.IsNullOrWhiteSpace(entity.RestaurantId) && !string.IsNullOrWhiteSpace(entity.CreatedByUserId))
        {
            pushNotifier.Notify(new PushNotification(
                entity.RestaurantId,
                "Destek talebinize yanıt geldi",
                string.IsNullOrWhiteSpace(entity.Topic) ? "Yanıtı Destek sayfasında görebilirsiniz." : $"Konu: {entity.Topic}",
                $"support-{entity.Id}",
                UserId: entity.CreatedByUserId));
        }

        return Unit.Value;
    }
}
