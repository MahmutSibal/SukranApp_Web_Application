using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace AppSukran.Application.SiteDesigns;

/// <summary>
/// Tasarım belgesinin güvenlik kuralları. Belge herkese açık sayfalarda kullanıldığı için
/// sunucu yalnızca güvenli değerleri kabul eder:
/// - Metinler düz metindir (ön yüz HTML olarak işlemez); uzunlukları sınırlıdır.
/// - Bağlantılar yalnızca site içi yol, sayfa içi çapa, https, mailto veya tel olabilir
///   ("javascript:" gibi şemalar reddedilir).
/// - Görseller site içi yol veya https adresidir.
/// - Tema renkleri yalnızca #RRGGBB, yazı tipleri yalnızca izinli listedir, ölçüler sınırlı sayılardır
///   (CSS'e serbest metin yazılamaz).
/// </summary>
public static partial class SiteDesignRules
{
    public const int MaxBytes = 400_000;
    public const int MaxStringLength = 4_000;
    public const int MaxArrayLength = 60;
    public const int MaxDepth = 10;
    public const int MaxPages = 30;

    /// <summary>Tasarımcının seçebileceği yazı tipleri (Google Fonts).</summary>
    public static readonly IReadOnlySet<string> AllowedFonts = new HashSet<string>(StringComparer.Ordinal)
    {
        "Inter", "Montserrat", "Poppins", "Roboto", "Open Sans", "Lato", "Nunito", "Raleway",
        "Playfair Display", "Merriweather", "Lora", "DM Sans", "Work Sans", "Rubik", "Manrope",
        "Outfit", "Source Sans 3", "Cormorant Garamond", "Josefin Sans", "Quicksand",
    };

    /// <summary>Temadaki sayısal ölçüler ve izinli aralıkları.</summary>
    private static readonly IReadOnlyDictionary<string, (int Min, int Max)> NumberTokens = new Dictionary<string, (int, int)>
    {
        ["radius"] = (0, 32),
        ["buttonRadius"] = (0, 40),
        ["baseFontSize"] = (13, 20),
        ["headingWeight"] = (400, 900),
        ["contentWidth"] = (960, 1600),
        ["shadow"] = (0, 3),
    };

    private static readonly IReadOnlySet<string> FontTokens = new HashSet<string> { "headingFont", "bodyFont" };

    /// <summary>Seçim listesi olan tema değerleri.</summary>
    private static readonly IReadOnlyDictionary<string, IReadOnlySet<string>> ChoiceTokens = new Dictionary<string, IReadOnlySet<string>>
    {
        ["buttonStyle"] = new HashSet<string> { "solid", "outline", "soft" },
        ["headerStyle"] = new HashSet<string> { "light", "dark", "transparent" },
    };

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex HexColor();

    [GeneratedRegex("^[A-Za-z][A-Za-z0-9]{0,40}$")]
    private static partial Regex PropertyName();

    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$")]
    private static partial Regex Slug();

    [GeneratedRegex("^[a-z0-9_]{1,40}$")]
    private static partial Regex IconName();

    /// <summary>Belgeyi doğrular ve sıkıştırılmış (boşluksuz) hâlini döner. Hata varsa açıklamasıyla fırlatır.</summary>
    public static string Normalize(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return "{}";
        }

        if (json.Length > MaxBytes)
        {
            throw new InvalidOperationException($"Tasarım çok büyük (en fazla {MaxBytes / 1000} KB).");
        }

        JsonNode? root;
        try
        {
            root = JsonNode.Parse(json, documentOptions: new JsonDocumentOptions { MaxDepth = MaxDepth + 2 });
        }
        catch (JsonException)
        {
            throw new InvalidOperationException("Tasarım belgesi okunamadı.");
        }

        if (root is not JsonObject document)
        {
            throw new InvalidOperationException("Tasarım belgesi bir nesne olmalı.");
        }

        Walk(document, "", 0);

        if (document["theme"] is JsonObject theme)
        {
            ValidateTheme(theme);
        }
        else if (document["theme"] is not null)
        {
            throw new InvalidOperationException("Tema bölümü geçersiz.");
        }

        if (document["pages"] is JsonArray pages)
        {
            ValidatePages(pages);
        }
        else if (document["pages"] is not null)
        {
            throw new InvalidOperationException("Sayfalar bölümü geçersiz.");
        }

        return document.ToJsonString();
    }

    private static void Walk(JsonNode? node, string path, int depth)
    {
        if (depth > MaxDepth)
        {
            throw new InvalidOperationException("Tasarım belgesi çok derin.");
        }

        switch (node)
        {
            case null:
                return;
            case JsonObject obj:
                foreach (var (key, value) in obj)
                {
                    if (!PropertyName().IsMatch(key))
                    {
                        throw new InvalidOperationException($"Geçersiz alan adı: {key}");
                    }
                    Walk(value, $"{path}.{key}", depth + 1);
                    if (value is JsonValue leaf && leaf.TryGetValue<string>(out var text))
                    {
                        ValidateLeaf(key, text, $"{path}.{key}");
                    }
                }
                return;
            case JsonArray array:
                if (array.Count > MaxArrayLength)
                {
                    throw new InvalidOperationException($"Bir listede en fazla {MaxArrayLength} öğe olabilir ({path}).");
                }
                foreach (var item in array)
                {
                    Walk(item, path + "[]", depth + 1);
                    if (item is JsonValue leaf && leaf.TryGetValue<string>(out var text) && text.Length > MaxStringLength)
                    {
                        throw new InvalidOperationException($"Metin çok uzun ({path}).");
                    }
                }
                return;
            case JsonValue value:
                var kind = value.GetValueKind();
                if (kind is not (JsonValueKind.String or JsonValueKind.Number or JsonValueKind.True or JsonValueKind.False))
                {
                    throw new InvalidOperationException($"Geçersiz değer ({path}).");
                }
                return;
        }
    }

    private static void ValidateLeaf(string key, string text, string path)
    {
        if (text.Length > MaxStringLength)
        {
            throw new InvalidOperationException($"Metin çok uzun ({path}, en fazla {MaxStringLength} karakter).");
        }

        var lower = key.ToLowerInvariant();
        if (lower.EndsWith("link") || lower.EndsWith("href"))
        {
            if (text.Length > 0 && !IsSafeLink(text))
            {
                throw new InvalidOperationException($"Bağlantı geçersiz: \"{text}\". Site içi yol (/...), # ile başlayan çapa, https://, mailto: veya tel: kullanın.");
            }
        }
        else if (lower.EndsWith("image") || lower.EndsWith("logo") || lower.EndsWith("src"))
        {
            if (text.Length > 0 && !IsSafeImage(text))
            {
                throw new InvalidOperationException($"Görsel adresi geçersiz: \"{text}\". Site içi yol veya https adresi kullanın.");
            }
        }
        else if (lower == "icon" || lower.EndsWith("icon"))
        {
            if (text.Length > 0 && !IconName().IsMatch(text))
            {
                throw new InvalidOperationException($"Simge adı geçersiz: \"{text}\".");
            }
        }
    }

    public static bool IsSafeLink(string link)
    {
        if (link.StartsWith("//", StringComparison.Ordinal))
        {
            return false;
        }
        if (link.StartsWith('/') || link.StartsWith('#'))
        {
            return !link.Any(char.IsWhiteSpace) || link.Length < 300;
        }
        if (link.StartsWith("mailto:", StringComparison.OrdinalIgnoreCase) || link.StartsWith("tel:", StringComparison.OrdinalIgnoreCase))
        {
            return link.Length < 200 && !link.Contains('<') && !link.Contains('>');
        }
        return Uri.TryCreate(link, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;
    }

    public static bool IsSafeImage(string src)
    {
        if (src.StartsWith('/') && !src.StartsWith("//", StringComparison.Ordinal))
        {
            return true;
        }
        return Uri.TryCreate(src, UriKind.Absolute, out var uri)
            && (uri.Scheme == Uri.UriSchemeHttps || (uri.Scheme == Uri.UriSchemeHttp && uri.IsLoopback));
    }

    private static void ValidateTheme(JsonObject theme)
    {
        foreach (var (key, value) in theme)
        {
            if (value is null)
            {
                continue;
            }

            if (FontTokens.Contains(key))
            {
                var font = value.GetValue<string>();
                if (!AllowedFonts.Contains(font))
                {
                    throw new InvalidOperationException($"Yazı tipi listede yok: {font}");
                }
            }
            else if (NumberTokens.TryGetValue(key, out var range))
            {
                if (value.GetValueKind() != JsonValueKind.Number || !value.AsValue().TryGetValue<int>(out var number) || number < range.Min || number > range.Max)
                {
                    throw new InvalidOperationException($"Tema değeri {key} {range.Min} ile {range.Max} arasında bir tam sayı olmalı.");
                }
            }
            else if (ChoiceTokens.TryGetValue(key, out var choices))
            {
                if (value.GetValueKind() != JsonValueKind.String || !choices.Contains(value.GetValue<string>()))
                {
                    throw new InvalidOperationException($"Tema değeri {key} geçersiz.");
                }
            }
            else
            {
                // Geri kalan her tema alanı bir renktir.
                if (value.GetValueKind() != JsonValueKind.String || !HexColor().IsMatch(value.GetValue<string>()))
                {
                    throw new InvalidOperationException($"Renk değeri geçersiz ({key}): #RRGGBB biçiminde olmalı.");
                }
            }
        }
    }

    private static void ValidatePages(JsonArray pages)
    {
        if (pages.Count > MaxPages)
        {
            throw new InvalidOperationException($"En fazla {MaxPages} özel sayfa olabilir.");
        }

        var slugs = new HashSet<string>(StringComparer.Ordinal);
        foreach (var page in pages)
        {
            if (page is not JsonObject obj)
            {
                throw new InvalidOperationException("Sayfa kaydı geçersiz.");
            }

            var slug = obj["slug"]?.GetValueKind() == JsonValueKind.String ? obj["slug"]!.GetValue<string>() : string.Empty;
            if (slug.Length is < 1 or > 60 || !Slug().IsMatch(slug))
            {
                throw new InvalidOperationException($"Sayfa adresi geçersiz: \"{slug}\". Küçük harf, rakam ve tire kullanın (ör. kampanya-2027).");
            }
            if (!slugs.Add(slug))
            {
                throw new InvalidOperationException($"Aynı adresle iki sayfa olamaz: {slug}");
            }

            var title = obj["title"]?.GetValueKind() == JsonValueKind.String ? obj["title"]!.GetValue<string>().Trim() : string.Empty;
            if (title.Length is < 1 or > 120)
            {
                throw new InvalidOperationException($"Sayfa başlığı 1-120 karakter olmalı ({slug}).");
            }
        }
    }
}
