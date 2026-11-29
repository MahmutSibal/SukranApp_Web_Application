using AppSukran.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AppSukran.Infrastructure.Persistence.Configurations;

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ConfigureAggregateRoot();
        builder.Property(user => user.Name).HasMaxLength(200).IsRequired();
        builder.Property(user => user.Email).HasMaxLength(320).IsRequired();
        builder.HasIndex(user => user.Email).IsUnique();
        builder.Property(user => user.RestaurantId).HasMaxLength(32);
        builder.Property(user => user.Phone).HasMaxLength(30);
        builder.Property(user => user.Address).HasMaxLength(500);
        // TOTP anahtarı şifreli saklanır (AES-256-GCM, bkz. PersonalDataProtection).
        builder.Property(user => user.TwoFactorSecret)
            .HasMaxLength(512)
            .HasConversion(PersonalDataProtection.Converter!);
        builder.Property(user => user.TwoFactorRecoveryCodes).HasMaxLength(1024);
    }
}
