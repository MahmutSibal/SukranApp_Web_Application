using AppSukran.Application.Abstractions.Integrations;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Application.Categories.Queries;
using AppSukran.Application.Common.Security;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AppSukran.API.Controllers;

/// <summary>
/// Menü fotoğrafından ürün önerisi çıkarır. Hiçbir şey kaydetmez: işletme sahibi listeyi düzeltip
/// onayladıktan sonra ürünler normal ürün ekleme ucuyla tek tek oluşturulur.
/// </summary>
[ApiController]
[Route("api/menu-photo-import")]
[Authorize(Roles = "RestaurantOwner")]
public sealed class MenuPhotoImportController(
    IMenuPhotoReader reader, ICurrentUserService currentUser, IMediator mediator, ISubscriptionGuard subscriptionGuard) : ControllerBase
{
    private const long MaxBytes = 5 * 1024 * 1024;

    private static readonly Dictionary<string, string> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        ["image/jpeg"] = "image/jpeg",
        ["image/jpg"] = "image/jpeg",
        ["image/png"] = "image/png",
        ["image/webp"] = "image/webp",
        ["image/gif"] = "image/gif",
    };

    /// <summary>Özellik sunucuda açık mı ve işletmenin paketi kapsıyor mu (Gold ve Kurumsal).</summary>
    [HttpGet("status")]
    public async Task<ActionResult<object>> Status(CancellationToken cancellationToken)
    {
        var allowed = !string.IsNullOrWhiteSpace(currentUser.RestaurantId)
            && await subscriptionGuard.HasFeatureAsync(currentUser.RestaurantId, SubscriptionFeature.MenuPhotoImport, cancellationToken);
        return Ok(new { enabled = reader.IsEnabled, allowed });
    }

    [HttpPost]
    [EnableRateLimiting("menu-photo")]
    [RequestSizeLimit(MaxBytes + 64 * 1024)]
    public async Task<IActionResult> Read(IFormFile? photo, CancellationToken cancellationToken)
    {
        if (!reader.IsEnabled)
            return Problem(statusCode: 503, detail: "Fotoğraftan ürün girişi bu sunucuda etkin değil.");
        if (string.IsNullOrWhiteSpace(currentUser.RestaurantId))
            return Problem(statusCode: 403, detail: "Hesabınıza bağlı bir işletme bulunamadı.");
        // Paket denetimi: Gold ve Kurumsal dışındakiler için SubscriptionRequiredException (402/403) fırlatır.
        await subscriptionGuard.EnsureFeatureAsync(currentUser.RestaurantId, SubscriptionFeature.MenuPhotoImport, cancellationToken);
        if (photo is null || photo.Length == 0)
            return Problem(statusCode: 400, detail: "Lütfen bir menü fotoğrafı seçin.");
        if (photo.Length > MaxBytes)
            return Problem(statusCode: 400, detail: "Fotoğraf en fazla 5 MB olabilir.");
        if (!AllowedTypes.TryGetValue(photo.ContentType ?? string.Empty, out var mediaType))
            return Problem(statusCode: 400, detail: "Yalnızca JPG, PNG, WEBP veya GIF fotoğraf yükleyebilirsiniz.");

        byte[] bytes;
        await using (var stream = photo.OpenReadStream())
        using (var memory = new MemoryStream())
        {
            await stream.CopyToAsync(memory, cancellationToken);
            bytes = memory.ToArray();
        }

        var categories = await mediator.Send(new GetCategoriesByRestaurantQuery(currentUser.RestaurantId), cancellationToken);

        try
        {
            var items = await reader.ReadAsync(bytes, mediaType, categories.Select(c => c.Name).ToList(), cancellationToken);
            return Ok(new { items });
        }
        catch (MenuPhotoReadException ex)
        {
            return Problem(statusCode: 422, detail: ex.Message);
        }
    }
}
