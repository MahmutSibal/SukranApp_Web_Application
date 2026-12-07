using AppSukran.API.Storage;
using AppSukran.Application.SiteDesigns;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppSukran.API.Controllers;

/// <summary>
/// Site tasarımı (tema, üst menü, alt bilgi, ana sayfa, özel sayfalar, medya).
/// Akış: Tasarımcı taslağı kaydeder ve önizler → onaya gönderir → SuperAdmin onaylayınca yayına girer.
/// Yayındaki tasarım herkese açıktır; geri kalan uçlar Tasarımcı ve SuperAdmin içindir.
/// </summary>
[ApiController]
[Route("api/site-design")]
public sealed class SiteDesignController(IMediator mediator, ImageStorage storage) : ControllerBase
{
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase) { ".png", ".jpg", ".jpeg", ".webp" };
    private const long MaxFileSizeBytes = 5 * 1024 * 1024;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<PublishedSiteDesignResponse>> GetPublished(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-cache";
        return Ok(await mediator.Send(new GetPublishedSiteDesignQuery(), cancellationToken));
    }

    [HttpGet("workspace")]
    [Authorize(Roles = "Designer,SuperAdmin")]
    public async Task<ActionResult<SiteDesignWorkspaceResponse>> GetWorkspace(CancellationToken cancellationToken)
        => Ok(await mediator.Send(new GetSiteDesignWorkspaceQuery(), cancellationToken));

    [HttpPut("draft")]
    [Authorize(Roles = "Designer,SuperAdmin")]
    [RequestSizeLimit(600_000)]
    public async Task<IActionResult> SaveDraft([FromBody] SiteDesignJsonRequest request, CancellationToken cancellationToken)
    {
        var savedAt = await mediator.Send(new SaveSiteDesignDraftCommand(request.Json), cancellationToken);
        return Ok(new { savedAt });
    }

    [HttpPost("submit")]
    [Authorize(Roles = "Designer,SuperAdmin")]
    [RequestSizeLimit(600_000)]
    public async Task<IActionResult> Submit([FromBody] SiteDesignSubmitRequest request, CancellationToken cancellationToken)
    {
        await mediator.Send(new SubmitSiteDesignCommand(request.Json, request.Note), cancellationToken);
        return NoContent();
    }

    [HttpPost("withdraw")]
    [Authorize(Roles = "Designer,SuperAdmin")]
    public async Task<IActionResult> Withdraw(CancellationToken cancellationToken)
    {
        await mediator.Send(new WithdrawSiteDesignCommand(), cancellationToken);
        return NoContent();
    }

    [HttpGet("versions/{version:int}")]
    [Authorize(Roles = "Designer,SuperAdmin")]
    public async Task<ActionResult<SiteDesignVersionResponse>> GetVersion(int version, CancellationToken cancellationToken)
        => Ok(await mediator.Send(new GetSiteDesignVersionQuery(version), cancellationToken));

    [HttpPost("review")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> Review([FromBody] SiteDesignReviewRequest request, CancellationToken cancellationToken)
    {
        await mediator.Send(new ReviewSiteDesignCommand(request.Approve, request.Note), cancellationToken);
        return NoContent();
    }

    [HttpPost("versions/{version:int}/restore")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> Restore(int version, CancellationToken cancellationToken)
    {
        await mediator.Send(new RestoreSiteDesignVersionCommand(version), cancellationToken);
        return NoContent();
    }

    [HttpGet("media")]
    [Authorize(Roles = "Designer,SuperAdmin")]
    public async Task<ActionResult<IReadOnlyList<SiteMediaItemResponse>>> GetMedia(CancellationToken cancellationToken)
        => Ok(await mediator.Send(new GetSiteMediaQuery(), cancellationToken));

    [HttpPost("media")]
    [Authorize(Roles = "Designer,SuperAdmin")]
    [RequestSizeLimit(MaxFileSizeBytes + 64 * 1024)]
    public async Task<ActionResult<SiteMediaItemResponse>> UploadMedia(IFormFile file, CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { error = "Dosya seçilmedi." });
        }
        if (file.Length > MaxFileSizeBytes)
        {
            return BadRequest(new { error = "Görsel en fazla 5 MB olabilir." });
        }

        var extension = Path.GetExtension(file.FileName);
        if (!AllowedExtensions.Contains(extension))
        {
            return BadRequest(new { error = "Yalnızca PNG, JPG ve WEBP görseller yüklenebilir." });
        }

        await using var content = new MemoryStream();
        await file.CopyToAsync(content, cancellationToken);
        if (!LooksLikeImage(content.GetBuffer().AsSpan(0, (int)content.Length), extension))
        {
            return BadRequest(new { error = "Yalnızca PNG, JPG ve WEBP görseller yüklenebilir." });
        }
        content.Position = 0;

        var fileName = $"{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var url = await storage.SaveAsync(
            content, $"site/{fileName}", ImageStorage.ContentTypeFor(extension),
            $"{Request.Scheme}://{Request.Host}", cancellationToken);

        return Ok(await mediator.Send(new AddSiteMediaCommand(url, file.FileName, file.Length), cancellationToken));
    }

    [HttpDelete("media/{id}")]
    [Authorize(Roles = "Designer,SuperAdmin")]
    public async Task<IActionResult> DeleteMedia(string id, CancellationToken cancellationToken)
    {
        await mediator.Send(new DeleteSiteMediaCommand(id), cancellationToken);
        return NoContent();
    }

    private static bool LooksLikeImage(ReadOnlySpan<byte> data, string extension) => extension.ToLowerInvariant() switch
    {
        ".png" => data.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
        ".jpg" or ".jpeg" => data.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]),
        ".webp" => data.Length >= 12 && data[..4].SequenceEqual("RIFF"u8) && data.Slice(8, 4).SequenceEqual("WEBP"u8),
        _ => false,
    };
}

public sealed record SiteDesignJsonRequest(string Json);

public sealed record SiteDesignSubmitRequest(string Json, string? Note);

public sealed record SiteDesignReviewRequest(bool Approve, string? Note);
