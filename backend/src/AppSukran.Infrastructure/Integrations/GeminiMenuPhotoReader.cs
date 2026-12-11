using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using AppSukran.Application.Abstractions.Integrations;
using Microsoft.Extensions.Logging;

namespace AppSukran.Infrastructure.Integrations;

/// <summary>
/// Menü fotoğrafını Google Gemini'ye (generateContent) gönderip ürün listesini yapılandırılmış JSON olarak alır.
/// Anahtar SUKRAN_GEMINI_API_KEY ortam değişkeninden okunur; yoksa özellik kapalıdır.
/// Model SUKRAN_GEMINI_MODEL ile değiştirilebilir.
/// </summary>
public sealed class GeminiMenuPhotoReader : IMenuPhotoReader
{
    public const string DefaultModel = "gemini-3.5-flash-lite";

    private const string SystemPrompt =
        "Bir restoranın menü fotoğrafından ürünleri çıkarıyorsun. Fotoğraftaki her satılık ürünü " +
        "bir kez listele. Ürün adını menüde yazdığı gibi, Türkçe karakterleri koruyarak yaz. " +
        "Fiyatı Türk lirası cinsinden sayı olarak ver (ör. 145.50); fiyat yoksa ya da okunamıyorsa null ver, tahmin etme. " +
        "Kategori için mümkünse verilen mevcut kategorilerden birini aynen kullan; uymuyorsa menüdeki başlığı ya da " +
        "kısa, genel bir Türkçe kategori adı yaz. Açıklama yalnızca menüde yazıyorsa doldurulur, yoksa null. " +
        "İçindekiler yalnızca menüde açıkça sayılmışsa listelenir, yoksa boş liste. " +
        "Fotoğrafta menü yoksa boş liste döndür.";

    private static readonly JsonObject Schema = new()
    {
        ["type"] = "object",
        ["properties"] = new JsonObject
        {
            ["items"] = new JsonObject
            {
                ["type"] = "array",
                ["items"] = new JsonObject
                {
                    ["type"] = "object",
                    ["properties"] = new JsonObject
                    {
                        ["name"] = new JsonObject { ["type"] = "string" },
                        ["category"] = new JsonObject { ["type"] = "string" },
                        ["price"] = new JsonObject { ["type"] = new JsonArray("number", "null") },
                        ["description"] = new JsonObject { ["type"] = new JsonArray("string", "null") },
                        ["ingredients"] = new JsonObject { ["type"] = "array", ["items"] = new JsonObject { ["type"] = "string" } },
                    },
                    ["required"] = new JsonArray("name", "category", "price", "description", "ingredients"),
                },
            },
        },
        ["required"] = new JsonArray("items"),
    };

    private readonly HttpClient _http;
    private readonly ILogger<GeminiMenuPhotoReader> _logger;
    private readonly string? _apiKey;
    private readonly string _model;

    public GeminiMenuPhotoReader(HttpClient http, ILogger<GeminiMenuPhotoReader> logger)
    {
        _http = http;
        _logger = logger;
        var key = Environment.GetEnvironmentVariable("SUKRAN_GEMINI_API_KEY");
        _apiKey = string.IsNullOrWhiteSpace(key) ? null : key.Trim();
        var model = Environment.GetEnvironmentVariable("SUKRAN_GEMINI_MODEL");
        _model = string.IsNullOrWhiteSpace(model) ? DefaultModel : model.Trim();
    }

    public bool IsEnabled => _apiKey is not null;

    public async Task<IReadOnlyList<MenuPhotoItem>> ReadAsync(
        byte[] image, string mediaType, IReadOnlyCollection<string> existingCategories, CancellationToken cancellationToken)
    {
        if (_apiKey is null) throw new MenuPhotoReadException("Fotoğraftan ürün girişi bu sunucuda etkin değil.");

        var categoriesText = existingCategories.Count == 0
            ? "Mevcut kategori yok."
            : "Mevcut kategoriler: " + string.Join(", ", existingCategories);

        var body = new JsonObject
        {
            ["systemInstruction"] = new JsonObject
            {
                ["parts"] = new JsonArray(new JsonObject { ["text"] = SystemPrompt }),
            },
            ["contents"] = new JsonArray(new JsonObject
            {
                ["role"] = "user",
                ["parts"] = new JsonArray(
                    new JsonObject { ["text"] = categoriesText + "\nBu menüdeki ürünleri çıkar." },
                    new JsonObject
                    {
                        ["inline_data"] = new JsonObject
                        {
                            ["mime_type"] = mediaType,
                            ["data"] = Convert.ToBase64String(image),
                        },
                    }),
            }),
            ["generationConfig"] = new JsonObject
            {
                ["responseMimeType"] = "application/json",
                ["responseJsonSchema"] = Schema.DeepClone(),
                ["maxOutputTokens"] = 16000,
            },
        };

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(_model)}:generateContent")
        {
            Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
        };
        request.Headers.Add("x-goog-api-key", _apiKey);

        string responseText;
        try
        {
            using var response = await _http.SendAsync(request, cancellationToken);
            responseText = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                // Yanıt gövdesi anahtar içermez; ilk kısmı teşhis için loglanır.
                _logger.LogWarning("Gemini isteği başarısız: {Status} {Body}", (int)response.StatusCode,
                    responseText.Length > 500 ? responseText[..500] : responseText);
                throw new MenuPhotoReadException((int)response.StatusCode == 429
                    ? "Yapay zekâ servisi şu anda yoğun. Lütfen bir dakika sonra tekrar deneyin."
                    : "Fotoğraf şu anda okunamadı. Lütfen biraz sonra tekrar deneyin.");
            }
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (MenuPhotoReadException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Menü fotoğrafı okunamadı (Gemini isteği başarısız).");
            throw new MenuPhotoReadException("Fotoğraf şu anda okunamadı. Lütfen biraz sonra tekrar deneyin.");
        }

        return Parse(ExtractText(responseText));
    }

    private string ExtractText(string responseText)
    {
        try
        {
            using var doc = JsonDocument.Parse(responseText);
            var root = doc.RootElement;
            if (root.TryGetProperty("promptFeedback", out var feedback) && feedback.TryGetProperty("blockReason", out _))
                throw new MenuPhotoReadException("Bu fotoğraf işlenemedi. Lütfen yalnızca menüyü gösteren bir fotoğraf yükleyin.");

            if (!root.TryGetProperty("candidates", out var candidates) || candidates.GetArrayLength() == 0)
                throw new MenuPhotoReadException("Fotoğraf okunamadı. Lütfen tekrar deneyin.");

            var candidate = candidates[0];
            var finish = candidate.TryGetProperty("finishReason", out var f) ? f.GetString() : null;
            if (finish == "MAX_TOKENS")
                throw new MenuPhotoReadException("Menü çok uzun; lütfen fotoğrafı bölüp parça parça yükleyin.");
            if (finish is not null and not "STOP")
                throw new MenuPhotoReadException("Bu fotoğraf işlenemedi. Lütfen yalnızca menüyü gösteren bir fotoğraf yükleyin.");

            var text = new StringBuilder();
            if (candidate.TryGetProperty("content", out var content) && content.TryGetProperty("parts", out var parts))
            {
                foreach (var part in parts.EnumerateArray())
                {
                    if (part.TryGetProperty("text", out var t)) text.Append(t.GetString());
                }
            }
            return text.ToString();
        }
        catch (JsonException ex)
        {
            _logger.LogWarning(ex, "Gemini yanıtı çözümlenemedi.");
            throw new MenuPhotoReadException("Fotoğraf okundu ama sonuç anlaşılamadı. Lütfen tekrar deneyin.");
        }
    }

    private IReadOnlyList<MenuPhotoItem> Parse(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var result = new List<MenuPhotoItem>();
            foreach (var item in doc.RootElement.GetProperty("items").EnumerateArray())
            {
                var name = item.TryGetProperty("name", out var n) ? n.GetString()?.Trim() : null;
                if (string.IsNullOrWhiteSpace(name)) continue;

                long? price = null;
                if (item.TryGetProperty("price", out var p) && p.ValueKind == JsonValueKind.Number && p.TryGetDecimal(out var tl) && tl >= 0 && tl < 10_000_000m)
                {
                    price = (long)Math.Round(tl * 100m, MidpointRounding.AwayFromZero);
                }

                var description = item.TryGetProperty("description", out var d) && d.ValueKind == JsonValueKind.String
                    ? d.GetString()?.Trim()
                    : null;

                var ingredients = item.TryGetProperty("ingredients", out var ing) && ing.ValueKind == JsonValueKind.Array
                    ? ing.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String).Select(x => x.GetString()!.Trim()).Where(x => x.Length > 0).ToList()
                    : [];

                var category = item.TryGetProperty("category", out var c) && c.ValueKind == JsonValueKind.String ? c.GetString()?.Trim() : null;

                result.Add(new MenuPhotoItem(
                    Truncate(name, 150),
                    Truncate(string.IsNullOrWhiteSpace(category) ? "Diğer" : category, 100),
                    price,
                    string.IsNullOrWhiteSpace(description) ? null : Truncate(description, 2000),
                    ingredients.Select(x => Truncate(x, 100)).Take(30).ToList()));

                if (result.Count >= 200) break;
            }
            return result;
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            _logger.LogWarning(ex, "Menü fotoğrafı yanıtı çözümlenemedi.");
            throw new MenuPhotoReadException("Fotoğraf okundu ama sonuç anlaşılamadı. Lütfen tekrar deneyin.");
        }
    }

    private static string Truncate(string value, int max) => value.Length <= max ? value : value[..max];
}
