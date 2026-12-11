namespace AppSukran.Application.Abstractions.Integrations;

/// <summary>
/// Menü fotoğrafından ürünleri okur (yapay zekâ ile). Sonuç yalnızca öneridir: işletme sahibi
/// listeyi gözden geçirip düzeltmeden hiçbir ürün kaydedilmez.
/// </summary>
public interface IMenuPhotoReader
{
    /// Anahtar tanımlı değilse false; arayüz bu durumda özelliği kapalı gösterir.
    bool IsEnabled { get; }

    Task<IReadOnlyList<MenuPhotoItem>> ReadAsync(
        byte[] image,
        string mediaType,
        IReadOnlyCollection<string> existingCategories,
        CancellationToken cancellationToken);
}

/// <param name="Price">Kuruş cinsinden fiyat; fotoğrafta okunamadıysa null.</param>
public sealed record MenuPhotoItem(
    string Name,
    string Category,
    long? Price,
    string? Description,
    IReadOnlyList<string> Ingredients);

/// Okuma başarısız olduğunda kullanıcıya gösterilecek Türkçe mesajla fırlatılır.
public sealed class MenuPhotoReadException(string message) : Exception(message);
