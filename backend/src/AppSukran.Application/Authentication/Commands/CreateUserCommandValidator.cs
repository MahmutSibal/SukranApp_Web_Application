using AppSukran.Domain.Enums;
using FluentValidation;

namespace AppSukran.Application.Authentication.Commands;

public sealed class CreateUserCommandValidator : AbstractValidator<CreateUserCommand>
{
    public CreateUserCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(250);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8).MaximumLength(200);
        // SuperAdmin panelden oluşturulamaz. RestaurantId opsiyoneldir:
        // sahip ataması restoran oluşturulurken yapılır.
        RuleFor(x => x.Role).IsInEnum().NotEqual(UserRole.SuperAdmin);

        // Developer altyapı bilgisini görür, Tasarımcı herkese açık sayfaları düzenler:
        // ikisi için de yönetici hesabı kadar güçlü şifre istenir ve restorana bağlanmazlar.
        When(x => x.Role is UserRole.Developer or UserRole.Designer or UserRole.MobileDeveloper, () =>
        {
            RuleFor(x => x.Password)
                .MinimumLength(12).WithMessage("Bu hesap türünde şifre en az 12 karakter olmalı.")
                .Matches("[a-z]").WithMessage("Şifre en az bir küçük harf içermeli.")
                .Matches("[A-Z]").WithMessage("Şifre en az bir büyük harf içermeli.")
                .Matches("[0-9]").WithMessage("Şifre en az bir rakam içermeli.")
                .Matches("[^a-zA-Z0-9]").WithMessage("Şifre en az bir özel karakter içermeli.");
            RuleFor(x => x.RestaurantId).Empty().WithMessage("Teknik ekip hesabı bir restorana bağlanmaz.");
        });
    }
}
