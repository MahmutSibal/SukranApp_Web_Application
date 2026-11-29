using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Caching.Memory;

// Şükran App görsel servisi.
//
// Ana API yüklenen görselleri Cloudflare R2'ye yazar ve adres olarak bu servisi verir
// (Storage__PublicBaseUrl = https://microservis.runasp.net). Bu servis görseli R2'den okuyup
// sunar. Neden doğrudan R2 değil: r2.dev adresleri Türkiye'de servis sağlayıcı düzeyinde engelli.
//
// - Yalnızca uploads/ altındaki PNG/JPEG/WEBP dosyaları sunulur; kovadaki başka hiçbir şey değil.
// - Dosya adları benzersiz (GUID) ve değişmez: tarayıcı süresiz önbellekler, sık istenen küçük
//   görseller ayrıca bellekte tutulur (R2 okuma sayısı ve gecikme düşer).
// - Veritabanı, oturum, kullanıcı verisi yok: çökerse yalnızca görseller etkilenir, sipariş akışı sürer.

var builder = WebApplication.CreateBuilder(args);

var settings = new R2Settings(
    AccountId: Setting("Storage:R2AccountId", "SUKRAN_R2_ACCOUNT_ID"),
    Bucket: Setting("Storage:R2Bucket", "SUKRAN_R2_BUCKET"),
    AccessKeyId: Setting("Storage:R2AccessKeyId", "SUKRAN_R2_ACCESS_KEY_ID"),
    SecretAccessKey: Setting("Storage:R2SecretAccessKey", "SUKRAN_R2_SECRET_ACCESS_KEY"));

builder.Services.AddSingleton(settings);
builder.Services.AddSingleton(_ => new AmazonS3Client(
    new BasicAWSCredentials(settings.AccessKeyId, settings.SecretAccessKey),
    new AmazonS3Config
    {
        ServiceURL = $"https://{settings.AccountId}.r2.cloudflarestorage.com",
        ForcePathStyle = true,
        AuthenticationRegion = "auto",
        RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
        ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED,
        Timeout = TimeSpan.FromSeconds(20),
    }));

// Paylaşımlı barındırmada bellek kısıtlı: önbellek toplam 64 MB, tek görsel en fazla 1 MB.
builder.Services.AddMemoryCache(options => options.SizeLimit = 64L * 1024 * 1024);

var app = builder.Build();

app.Use(async (context, next) =>
{
    var headers = context.Response.Headers;
    headers.XContentTypeOptions = "nosniff";
    // Yanıt yalnızca görseldir; tarayıcı içinde hiçbir betik/stil çalıştırılmasın.
    headers.ContentSecurityPolicy = "default-src 'none'; img-src 'self'; sandbox";
    headers["Cross-Origin-Resource-Policy"] = "cross-origin";
    headers["Referrer-Policy"] = "no-referrer";
    await next();
});

// Keep-alive ve dağıtım betiği bunu çağırır. R2'ye dokunmaz.
app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "media", configured = settings.IsConfigured }));

app.MapMethods("/uploads/{**path}", ["GET", "HEAD"], async (
    string path, HttpContext context, AmazonS3Client s3, IMemoryCache cache, ILogger<Program> logger) =>
{
    if (!settings.IsConfigured)
    {
        return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }

    var extension = Path.GetExtension(path).ToLowerInvariant();
    var contentType = extension switch
    {
        ".png" => "image/png",
        ".jpg" or ".jpeg" => "image/jpeg",
        ".webp" => "image/webp",
        _ => null,
    };
    if (contentType is null || path.Contains("..", StringComparison.Ordinal) || path.Contains('\\'))
    {
        return Results.NotFound();
    }

    var key = "uploads/" + path;
    var response = context.Response;
    response.Headers.CacheControl = "public, max-age=31536000, immutable";

    if (cache.TryGetValue(key, out CachedImage? cached) && cached is not null)
    {
        return Serve(cached);
    }

    try
    {
        using var image = await s3.GetObjectAsync(settings.Bucket, key, context.RequestAborted);
        var etag = image.ETag ?? string.Empty;

        if (image.ContentLength is > 0 and <= 1024 * 1024)
        {
            using var buffer = new MemoryStream((int)image.ContentLength);
            await image.ResponseStream.CopyToAsync(buffer, context.RequestAborted);
            var entry = new CachedImage(buffer.ToArray(), contentType, etag);
            cache.Set(key, entry, new MemoryCacheEntryOptions
            {
                Size = entry.Bytes.Length,
                SlidingExpiration = TimeSpan.FromHours(6),
            });
            return Serve(entry);
        }

        // Büyük görsel: belleğe almadan akıt.
        if (IsNotModified(context, etag))
        {
            return Results.StatusCode(StatusCodes.Status304NotModified);
        }
        response.Headers.ETag = etag;
        response.ContentType = contentType;
        response.ContentLength = image.ContentLength;
        if (HttpMethods.IsGet(context.Request.Method))
        {
            await image.ResponseStream.CopyToAsync(response.Body, context.RequestAborted);
        }
        return Results.Empty;
    }
    catch (AmazonS3Exception exception) when (exception.StatusCode == System.Net.HttpStatusCode.NotFound)
    {
        response.Headers.CacheControl = "public, max-age=60";
        return Results.NotFound();
    }
    catch (AmazonS3Exception exception)
    {
        logger.LogWarning(exception, "[R2] {Key} okunamadı.", key);
        response.Headers.CacheControl = "no-store";
        return Results.StatusCode(StatusCodes.Status502BadGateway);
    }

    IResult Serve(CachedImage image)
    {
        if (IsNotModified(context, image.ETag))
        {
            return Results.StatusCode(StatusCodes.Status304NotModified);
        }
        response.Headers.ETag = image.ETag;
        return HttpMethods.IsHead(context.Request.Method)
            ? Results.Empty
            : Results.Bytes(image.Bytes, image.ContentType);
    }
});

app.MapFallback(() => Results.NotFound());

app.Run();

string Setting(string configKey, string envName)
    => (Environment.GetEnvironmentVariable(envName) ?? builder.Configuration[configKey] ?? string.Empty).Trim();

static bool IsNotModified(HttpContext context, string etag)
    => etag.Length > 0 && context.Request.Headers.IfNoneMatch.ToString().Contains(etag, StringComparison.Ordinal);

sealed record R2Settings(string AccountId, string Bucket, string AccessKeyId, string SecretAccessKey)
{
    public bool IsConfigured => AccountId.Length > 0 && Bucket.Length > 0 && AccessKeyId.Length > 0 && SecretAccessKey.Length > 0;
}

sealed record CachedImage(byte[] Bytes, string ContentType, string ETag);
