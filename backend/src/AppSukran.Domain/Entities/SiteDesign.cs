using AppSukran.Domain.Common;

namespace AppSukran.Domain.Entities;

/// <summary>
/// Sitenin görünümü ve genel sayfa içerikleri (tema, üst menü, alt bilgi, ana sayfa, özel sayfalar).
/// Tek satırlık kayıttır (<see cref="SingletonId"/>). Tasarım bir JSON belgesidir; üç hâli vardır:
/// - Taslak: Tasarımcının üzerinde çalıştığı, yalnızca önizlemede görünen hâl.
/// - Onay bekleyen: Tasarımcının yayına gönderdiği hâl; SuperAdmin onaylayınca yayına girer.
/// - Yayındaki: Ziyaretçilerin gördüğü hâl.
/// Yayına giren her sürüm <see cref="SiteDesignVersion"/> olarak saklanır; eski sürüme dönülebilir.
/// </summary>
public sealed class SiteDesign : AggregateRoot
{
    public const string SingletonId = "default";

    public SiteDesign()
    {
        Id = SingletonId;
    }

    public string PublishedJson { get; set; } = "{}";
    public int PublishedVersion { get; set; }
    public DateTime? PublishedAt { get; set; }
    public string? PublishedByUserId { get; set; }

    public string DraftJson { get; set; } = "{}";
    public DateTime? DraftUpdatedAt { get; set; }
    public string? DraftUpdatedByUserId { get; set; }

    public string? PendingJson { get; set; }
    public DateTime? PendingSubmittedAt { get; set; }
    public string? PendingSubmittedByUserId { get; set; }
    public string? PendingNote { get; set; }

    /// <summary>Son incelemenin sonucu (Tasarımcıya gösterilir).</summary>
    public bool? LastReviewApproved { get; set; }
    public string? LastReviewNote { get; set; }
    public DateTime? LastReviewedAt { get; set; }
}

/// <summary>Yayına girmiş bir tasarım sürümü (geri dönüş ve geçmiş için).</summary>
public sealed class SiteDesignVersion : AggregateRoot
{
    public int Number { get; set; }
    public string Json { get; set; } = "{}";
    public DateTime PublishedAt { get; set; } = DateTime.UtcNow;
    public string? SubmittedByUserId { get; set; }
    public string? ApprovedByUserId { get; set; }
    public string? Note { get; set; }
}

/// <summary>Tasarım medya kütüphanesindeki bir görsel.</summary>
public sealed class SiteMediaItem : AggregateRoot
{
    public string Url { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string? UploadedByUserId { get; set; }
}
