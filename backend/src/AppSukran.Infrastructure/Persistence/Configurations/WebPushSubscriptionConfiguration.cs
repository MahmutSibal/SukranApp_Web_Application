using AppSukran.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AppSukran.Infrastructure.Persistence.Configurations;

public sealed class WebPushSubscriptionConfiguration : IEntityTypeConfiguration<WebPushSubscription>
{
    public void Configure(EntityTypeBuilder<WebPushSubscription> builder)
    {
        builder.ConfigureAggregateRoot();
        builder.Property(subscription => subscription.UserId).HasMaxLength(32);
        builder.Property(subscription => subscription.RestaurantId).HasMaxLength(32).IsRequired();
        builder.Property(subscription => subscription.TableSessionId).HasMaxLength(32);
        builder.Property(subscription => subscription.Endpoint).HasMaxLength(1024).IsRequired();
        builder.Property(subscription => subscription.EndpointHash).HasMaxLength(64).IsRequired();
        builder.Property(subscription => subscription.P256dh).HasMaxLength(256).IsRequired();
        builder.Property(subscription => subscription.Auth).HasMaxLength(64).IsRequired();
        builder.HasIndex(subscription => subscription.EndpointHash).IsUnique();
        builder.HasIndex(subscription => new { subscription.RestaurantId, subscription.TableNo });
        builder.HasIndex(subscription => subscription.UserId);
    }
}
