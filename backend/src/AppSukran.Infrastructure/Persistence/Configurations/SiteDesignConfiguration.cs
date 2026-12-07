using AppSukran.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AppSukran.Infrastructure.Persistence.Configurations;

public sealed class SiteDesignConfiguration : IEntityTypeConfiguration<SiteDesign>
{
    public void Configure(EntityTypeBuilder<SiteDesign> builder)
    {
        builder.ConfigureAggregateRoot();
        builder.ToTable("SiteDesigns");
        builder.Property(design => design.PublishedJson).IsRequired();
        builder.Property(design => design.DraftJson).IsRequired();
        builder.Property(design => design.PublishedByUserId).HasMaxLength(32);
        builder.Property(design => design.DraftUpdatedByUserId).HasMaxLength(32);
        builder.Property(design => design.PendingSubmittedByUserId).HasMaxLength(32);
        builder.Property(design => design.PendingNote).HasMaxLength(500);
        builder.Property(design => design.LastReviewNote).HasMaxLength(500);
    }
}

public sealed class SiteDesignVersionConfiguration : IEntityTypeConfiguration<SiteDesignVersion>
{
    public void Configure(EntityTypeBuilder<SiteDesignVersion> builder)
    {
        builder.ConfigureAggregateRoot();
        builder.ToTable("SiteDesignVersions");
        builder.HasIndex(version => version.Number).IsUnique();
        builder.Property(version => version.Json).IsRequired();
        builder.Property(version => version.SubmittedByUserId).HasMaxLength(32);
        builder.Property(version => version.ApprovedByUserId).HasMaxLength(32);
        builder.Property(version => version.Note).HasMaxLength(500);
    }
}

public sealed class SiteMediaItemConfiguration : IEntityTypeConfiguration<SiteMediaItem>
{
    public void Configure(EntityTypeBuilder<SiteMediaItem> builder)
    {
        builder.ConfigureAggregateRoot();
        builder.ToTable("SiteMediaItems");
        builder.Property(item => item.Url).HasMaxLength(500).IsRequired();
        builder.Property(item => item.FileName).HasMaxLength(200).IsRequired();
        builder.Property(item => item.UploadedByUserId).HasMaxLength(32);
    }
}
