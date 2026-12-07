using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using MediatR;

namespace AppSukran.Application.SiteDesigns;

// ---------------------------------------------------------------------------
// Yanıtlar
// ---------------------------------------------------------------------------

public sealed record PublishedSiteDesignResponse(string Json, int Version, DateTime? PublishedAt);

public sealed record SiteDesignVersionSummary(int Version, DateTime PublishedAt, string? Note);

public sealed record SiteDesignWorkspaceResponse(
    string DraftJson,
    DateTime? DraftUpdatedAt,
    string? PendingJson,
    DateTime? PendingSubmittedAt,
    string? PendingNote,
    string PublishedJson,
    int PublishedVersion,
    DateTime? PublishedAt,
    bool? LastReviewApproved,
    string? LastReviewNote,
    DateTime? LastReviewedAt,
    IReadOnlyList<SiteDesignVersionSummary> Versions);

public sealed record SiteDesignVersionResponse(int Version, string Json, DateTime PublishedAt, string? Note);

public sealed record SiteMediaItemResponse(string Id, string Url, string FileName, long SizeBytes, DateTime CreatedAt);

// ---------------------------------------------------------------------------
// Ortak yardımcılar
// ---------------------------------------------------------------------------

internal static class SiteDesignAccess
{
    public const int KeepVersions = 40;
    public const int MaxNoteLength = 500;

    public static void EnsureDesignerOrAdmin(ICurrentUserService currentUser)
    {
        if (!currentUser.IsInRole(nameof(UserRole.Designer)) && !currentUser.IsInRole(nameof(UserRole.SuperAdmin)))
        {
            throw new UnauthorizedAccessException("Bu işlem yalnızca tasarımcıya ve platform yöneticisine açıktır.");
        }
    }

    public static void EnsureAdmin(ICurrentUserService currentUser)
    {
        if (!currentUser.IsInRole(nameof(UserRole.SuperAdmin)))
        {
            throw new UnauthorizedAccessException("Tasarımı yalnızca platform yöneticisi yayına alabilir.");
        }
    }

    public static async Task<(SiteDesign Design, bool IsNew)> LoadAsync(IUnitOfWork unitOfWork, CancellationToken cancellationToken)
    {
        var existing = await unitOfWork.Repository<SiteDesign>().GetByIdAsync(SiteDesign.SingletonId, cancellationToken);
        return existing is null ? (new SiteDesign(), true) : (existing, false);
    }

    public static async Task SaveAsync(IUnitOfWork unitOfWork, SiteDesign design, bool isNew, CancellationToken cancellationToken)
    {
        if (isNew)
        {
            await unitOfWork.Repository<SiteDesign>().InsertAsync(design, cancellationToken);
        }
        else
        {
            await unitOfWork.Repository<SiteDesign>().ReplaceAsync(design, cancellationToken);
        }
    }

    public static string? CleanNote(string? note)
    {
        var text = (note ?? string.Empty).Trim();
        if (text.Length > MaxNoteLength)
        {
            throw new InvalidOperationException($"Not en fazla {MaxNoteLength} karakter olabilir.");
        }
        return text.Length == 0 ? null : text;
    }

    /// <summary>Yeni sürümü yayına alır, sürüm geçmişine yazar ve eski sürümleri budar.</summary>
    public static async Task PublishAsync(
        IUnitOfWork unitOfWork, SiteDesign design, string json, string? submittedBy, string? approvedBy, string? note,
        CancellationToken cancellationToken)
    {
        design.PublishedJson = json;
        design.PublishedVersion += 1;
        design.PublishedAt = DateTime.UtcNow;
        design.PublishedByUserId = approvedBy;

        var versions = unitOfWork.Repository<SiteDesignVersion>();
        await versions.InsertAsync(new SiteDesignVersion
        {
            Number = design.PublishedVersion,
            Json = json,
            PublishedAt = design.PublishedAt.Value,
            SubmittedByUserId = submittedBy,
            ApprovedByUserId = approvedBy,
            Note = note,
        }, cancellationToken);

        var old = await versions.QueryAsync(
            v => v.Number <= design.PublishedVersion - KeepVersions, v => v.Number, false, 0, 200, cancellationToken);
        foreach (var version in old)
        {
            await versions.DeleteAsync(version.Id, cancellationToken);
        }
    }
}

// ---------------------------------------------------------------------------
// Sorgular
// ---------------------------------------------------------------------------

/// <summary>Ziyaretçilerin gördüğü yayındaki tasarım (giriş gerektirmez).</summary>
public sealed record GetPublishedSiteDesignQuery : IRequest<PublishedSiteDesignResponse>;

public sealed class GetPublishedSiteDesignQueryHandler(IUnitOfWork unitOfWork)
    : IRequestHandler<GetPublishedSiteDesignQuery, PublishedSiteDesignResponse>
{
    public async Task<PublishedSiteDesignResponse> Handle(GetPublishedSiteDesignQuery request, CancellationToken cancellationToken)
    {
        var design = await unitOfWork.Repository<SiteDesign>().GetByIdAsync(SiteDesign.SingletonId, cancellationToken);
        return design is null
            ? new PublishedSiteDesignResponse("{}", 0, null)
            : new PublishedSiteDesignResponse(design.PublishedJson, design.PublishedVersion, design.PublishedAt);
    }
}

public sealed record GetSiteDesignWorkspaceQuery : IRequest<SiteDesignWorkspaceResponse>;

public sealed class GetSiteDesignWorkspaceQueryHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    : IRequestHandler<GetSiteDesignWorkspaceQuery, SiteDesignWorkspaceResponse>
{
    public async Task<SiteDesignWorkspaceResponse> Handle(GetSiteDesignWorkspaceQuery request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureDesignerOrAdmin(currentUser);
        var (design, _) = await SiteDesignAccess.LoadAsync(unitOfWork, cancellationToken);
        var versions = await unitOfWork.Repository<SiteDesignVersion>()
            .QueryAsync(_ => true, v => v.Number, true, 0, SiteDesignAccess.KeepVersions, cancellationToken);

        return new SiteDesignWorkspaceResponse(
            design.DraftJson, design.DraftUpdatedAt,
            design.PendingJson, design.PendingSubmittedAt, design.PendingNote,
            design.PublishedJson, design.PublishedVersion, design.PublishedAt,
            design.LastReviewApproved, design.LastReviewNote, design.LastReviewedAt,
            versions.Select(v => new SiteDesignVersionSummary(v.Number, v.PublishedAt, v.Note)).ToList());
    }
}

public sealed record GetSiteDesignVersionQuery(int Version) : IRequest<SiteDesignVersionResponse>;

public sealed class GetSiteDesignVersionQueryHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    : IRequestHandler<GetSiteDesignVersionQuery, SiteDesignVersionResponse>
{
    public async Task<SiteDesignVersionResponse> Handle(GetSiteDesignVersionQuery request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureDesignerOrAdmin(currentUser);
        var version = await unitOfWork.Repository<SiteDesignVersion>()
            .FirstOrDefaultAsync(v => v.Number == request.Version, cancellationToken)
            ?? throw new InvalidOperationException("Sürüm bulunamadı.");
        return new SiteDesignVersionResponse(version.Number, version.Json, version.PublishedAt, version.Note);
    }
}

public sealed record GetSiteMediaQuery : IRequest<IReadOnlyList<SiteMediaItemResponse>>;

public sealed class GetSiteMediaQueryHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    : IRequestHandler<GetSiteMediaQuery, IReadOnlyList<SiteMediaItemResponse>>
{
    public async Task<IReadOnlyList<SiteMediaItemResponse>> Handle(GetSiteMediaQuery request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureDesignerOrAdmin(currentUser);
        var items = await unitOfWork.Repository<SiteMediaItem>()
            .QueryAsync(_ => true, m => m.CreatedAt, true, 0, 500, cancellationToken);
        return items.Select(m => new SiteMediaItemResponse(m.Id, m.Url, m.FileName, m.SizeBytes, m.CreatedAt)).ToList();
    }
}

// ---------------------------------------------------------------------------
// Komutlar (Tasarımcı)
// ---------------------------------------------------------------------------

/// <summary>Taslağı kaydeder. Taslak yalnızca önizlemede görünür; siteyi değiştirmez.</summary>
public sealed record SaveSiteDesignDraftCommand(string Json) : IRequest<DateTime>;

public sealed class SaveSiteDesignDraftCommandHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    : IRequestHandler<SaveSiteDesignDraftCommand, DateTime>
{
    public async Task<DateTime> Handle(SaveSiteDesignDraftCommand request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureDesignerOrAdmin(currentUser);
        var json = SiteDesignRules.Normalize(request.Json);
        var (design, isNew) = await SiteDesignAccess.LoadAsync(unitOfWork, cancellationToken);
        design.DraftJson = json;
        design.DraftUpdatedAt = DateTime.UtcNow;
        design.DraftUpdatedByUserId = currentUser.UserId;
        await SiteDesignAccess.SaveAsync(unitOfWork, design, isNew, cancellationToken);
        return design.DraftUpdatedAt.Value;
    }
}

/// <summary>Taslağı (önce kaydederek) yayın onayına gönderir.</summary>
public sealed record SubmitSiteDesignCommand(string Json, string? Note) : IRequest<Unit>;

public sealed class SubmitSiteDesignCommandHandler(
    IUnitOfWork unitOfWork, ICurrentUserService currentUser, IAuditLogService auditLog)
    : IRequestHandler<SubmitSiteDesignCommand, Unit>
{
    public async Task<Unit> Handle(SubmitSiteDesignCommand request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureDesignerOrAdmin(currentUser);
        var json = SiteDesignRules.Normalize(request.Json);
        var note = SiteDesignAccess.CleanNote(request.Note);
        var (design, isNew) = await SiteDesignAccess.LoadAsync(unitOfWork, cancellationToken);

        if (json == design.PublishedJson)
        {
            throw new InvalidOperationException("Taslak yayındaki tasarımla aynı; onaya gönderilecek bir değişiklik yok.");
        }

        var now = DateTime.UtcNow;
        design.DraftJson = json;
        design.DraftUpdatedAt = now;
        design.DraftUpdatedByUserId = currentUser.UserId;
        design.PendingJson = json;
        design.PendingSubmittedAt = now;
        design.PendingSubmittedByUserId = currentUser.UserId;
        design.PendingNote = note;
        await SiteDesignAccess.SaveAsync(unitOfWork, design, isNew, cancellationToken);

        await auditLog.RecordAsync("SiteDesignSubmitted", nameof(SiteDesign), design.Id,
            $"Tasarım onaya gönderildi. Not: {note ?? "-"}", currentUser.UserId, cancellationToken);
        return Unit.Value;
    }
}

/// <summary>Onay bekleyen tasarımı geri çeker (taslak yerinde kalır).</summary>
public sealed record WithdrawSiteDesignCommand : IRequest<Unit>;

public sealed class WithdrawSiteDesignCommandHandler(
    IUnitOfWork unitOfWork, ICurrentUserService currentUser, IAuditLogService auditLog)
    : IRequestHandler<WithdrawSiteDesignCommand, Unit>
{
    public async Task<Unit> Handle(WithdrawSiteDesignCommand request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureDesignerOrAdmin(currentUser);
        var (design, isNew) = await SiteDesignAccess.LoadAsync(unitOfWork, cancellationToken);
        if (design.PendingJson is null)
        {
            throw new InvalidOperationException("Onay bekleyen bir tasarım yok.");
        }
        design.PendingJson = null;
        design.PendingSubmittedAt = null;
        design.PendingSubmittedByUserId = null;
        design.PendingNote = null;
        await SiteDesignAccess.SaveAsync(unitOfWork, design, isNew, cancellationToken);
        await auditLog.RecordAsync("SiteDesignWithdrawn", nameof(SiteDesign), design.Id,
            "Onay bekleyen tasarım geri çekildi.", currentUser.UserId, cancellationToken);
        return Unit.Value;
    }
}

public sealed record AddSiteMediaCommand(string Url, string FileName, long SizeBytes) : IRequest<SiteMediaItemResponse>;

public sealed class AddSiteMediaCommandHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    : IRequestHandler<AddSiteMediaCommand, SiteMediaItemResponse>
{
    public async Task<SiteMediaItemResponse> Handle(AddSiteMediaCommand request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureDesignerOrAdmin(currentUser);
        var name = Path.GetFileName(request.FileName ?? string.Empty);
        if (name.Length > 200)
        {
            name = name[^200..];
        }
        var item = new SiteMediaItem
        {
            Url = request.Url,
            FileName = name,
            SizeBytes = request.SizeBytes,
            UploadedByUserId = currentUser.UserId,
        };
        await unitOfWork.Repository<SiteMediaItem>().InsertAsync(item, cancellationToken);
        return new SiteMediaItemResponse(item.Id, item.Url, item.FileName, item.SizeBytes, item.CreatedAt);
    }
}

/// <summary>Medya kaydını kütüphaneden kaldırır (dosya depoda kalır; yayındaki sürümler bozulmaz).</summary>
public sealed record DeleteSiteMediaCommand(string Id) : IRequest<Unit>;

public sealed class DeleteSiteMediaCommandHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUser)
    : IRequestHandler<DeleteSiteMediaCommand, Unit>
{
    public async Task<Unit> Handle(DeleteSiteMediaCommand request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureDesignerOrAdmin(currentUser);
        var repository = unitOfWork.Repository<SiteMediaItem>();
        if (await repository.GetByIdAsync(request.Id, cancellationToken) is null)
        {
            throw new InvalidOperationException("Görsel bulunamadı.");
        }
        await repository.DeleteAsync(request.Id, cancellationToken);
        return Unit.Value;
    }
}

// ---------------------------------------------------------------------------
// Komutlar (SuperAdmin)
// ---------------------------------------------------------------------------

/// <summary>Onay bekleyen tasarımı onaylar (yayına alır) veya not ile reddeder.</summary>
public sealed record ReviewSiteDesignCommand(bool Approve, string? Note) : IRequest<Unit>;

public sealed class ReviewSiteDesignCommandHandler(
    IUnitOfWork unitOfWork, ICurrentUserService currentUser, IAuditLogService auditLog)
    : IRequestHandler<ReviewSiteDesignCommand, Unit>
{
    public async Task<Unit> Handle(ReviewSiteDesignCommand request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureAdmin(currentUser);
        var note = SiteDesignAccess.CleanNote(request.Note);
        var (design, isNew) = await SiteDesignAccess.LoadAsync(unitOfWork, cancellationToken);
        if (design.PendingJson is null)
        {
            throw new InvalidOperationException("Onay bekleyen bir tasarım yok.");
        }
        if (!request.Approve && note is null)
        {
            throw new InvalidOperationException("Reddederken tasarımcıya bir not yazın.");
        }

        // Onaya gönderildikten sonra kurallar değişmiş olabilir: yayına almadan önce yeniden doğrula.
        var json = SiteDesignRules.Normalize(design.PendingJson);

        if (request.Approve)
        {
            await SiteDesignAccess.PublishAsync(unitOfWork, design, json, design.PendingSubmittedByUserId,
                currentUser.UserId, design.PendingNote ?? note, cancellationToken);
        }

        design.LastReviewApproved = request.Approve;
        design.LastReviewNote = note;
        design.LastReviewedAt = DateTime.UtcNow;
        design.PendingJson = null;
        design.PendingSubmittedAt = null;
        design.PendingSubmittedByUserId = null;
        design.PendingNote = null;
        await SiteDesignAccess.SaveAsync(unitOfWork, design, isNew, cancellationToken);

        await auditLog.RecordAsync(request.Approve ? "SiteDesignApproved" : "SiteDesignRejected",
            nameof(SiteDesign), design.Id,
            request.Approve ? $"Tasarım onaylandı, sürüm {design.PublishedVersion} yayında." : $"Tasarım reddedildi. Not: {note}",
            currentUser.UserId, cancellationToken);
        return Unit.Value;
    }
}

/// <summary>Eski bir sürümü yeni sürüm olarak yeniden yayına alır (geri dönüş).</summary>
public sealed record RestoreSiteDesignVersionCommand(int Version) : IRequest<Unit>;

public sealed class RestoreSiteDesignVersionCommandHandler(
    IUnitOfWork unitOfWork, ICurrentUserService currentUser, IAuditLogService auditLog)
    : IRequestHandler<RestoreSiteDesignVersionCommand, Unit>
{
    public async Task<Unit> Handle(RestoreSiteDesignVersionCommand request, CancellationToken cancellationToken)
    {
        SiteDesignAccess.EnsureAdmin(currentUser);
        var version = await unitOfWork.Repository<SiteDesignVersion>()
            .FirstOrDefaultAsync(v => v.Number == request.Version, cancellationToken)
            ?? throw new InvalidOperationException("Sürüm bulunamadı.");
        var (design, isNew) = await SiteDesignAccess.LoadAsync(unitOfWork, cancellationToken);

        await SiteDesignAccess.PublishAsync(unitOfWork, design, version.Json, currentUser.UserId, currentUser.UserId,
            $"Sürüm {version.Number} geri yüklendi.", cancellationToken);
        await SiteDesignAccess.SaveAsync(unitOfWork, design, isNew, cancellationToken);

        await auditLog.RecordAsync("SiteDesignRestored", nameof(SiteDesign), design.Id,
            $"Sürüm {version.Number}, sürüm {design.PublishedVersion} olarak yeniden yayına alındı.",
            currentUser.UserId, cancellationToken);
        return Unit.Value;
    }
}
