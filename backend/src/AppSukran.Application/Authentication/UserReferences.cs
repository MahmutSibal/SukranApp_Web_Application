using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Domain.Entities;

namespace AppSukran.Application.Authentication;

/// <summary>
/// Veritabanındaki yabancı anahtarlarla uyumlu kayıt: kullanıcı/restoran bağlantıları yazılmadan
/// önce karşı kaydın var olduğu doğrulanır, kullanıcı silinmeden önce ona bağlı alanlar boşaltılır.
/// Böylece kısıt ihlali 500 hatası yerine anlaşılır bir mesaja dönüşür.
/// </summary>
public static class UserReferences
{
    public static async Task<string?> RequireRestaurantAsync(IUnitOfWork unitOfWork, string? restaurantId, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(restaurantId))
        {
            return null;
        }

        var id = restaurantId.Trim();
        if (!await unitOfWork.Repository<Restaurant>().AnyAsync(restaurant => restaurant.Id == id, cancellationToken))
        {
            throw new InvalidOperationException("Seçilen işletme bulunamadı.");
        }

        return id;
    }

    public static async Task RequireUserAsync(IUnitOfWork unitOfWork, string? userId, CancellationToken cancellationToken)
    {
        var id = userId?.Trim() ?? string.Empty;
        if (id.Length == 0 || !await unitOfWork.Repository<User>().AnyAsync(user => user.Id == id, cancellationToken))
        {
            throw new InvalidOperationException("İşletme sahibi olarak seçilen kullanıcı bulunamadı.");
        }
    }

    /// <summary>Kullanıcı kalıcı silinmeden önce: işletme sahibiyse reddedilir, tasarım kayıtlarındaki izleri boşaltılır.</summary>
    public static async Task ReleaseForDeleteAsync(IUnitOfWork unitOfWork, string userId, CancellationToken cancellationToken)
    {
        if (await unitOfWork.Repository<Restaurant>().AnyAsync(restaurant => restaurant.OwnerId == userId, cancellationToken))
        {
            throw new InvalidOperationException(
                "Bu kullanıcı bir işletmenin sahibi; silinemez. Hesabı devre dışı bırakın veya işletme sahibinin kendi hesabını silmesini isteyin.");
        }

        var designs = unitOfWork.Repository<SiteDesign>();
        foreach (var design in await designs.FindAsync(
            d => d.PublishedByUserId == userId || d.DraftUpdatedByUserId == userId || d.PendingSubmittedByUserId == userId, cancellationToken))
        {
            if (design.PublishedByUserId == userId) design.PublishedByUserId = null;
            if (design.DraftUpdatedByUserId == userId) design.DraftUpdatedByUserId = null;
            if (design.PendingSubmittedByUserId == userId) design.PendingSubmittedByUserId = null;
            await designs.ReplaceAsync(design, cancellationToken);
        }

        var versions = unitOfWork.Repository<SiteDesignVersion>();
        foreach (var version in await versions.FindAsync(
            v => v.SubmittedByUserId == userId || v.ApprovedByUserId == userId, cancellationToken))
        {
            if (version.SubmittedByUserId == userId) version.SubmittedByUserId = null;
            if (version.ApprovedByUserId == userId) version.ApprovedByUserId = null;
            await versions.ReplaceAsync(version, cancellationToken);
        }
    }
}
