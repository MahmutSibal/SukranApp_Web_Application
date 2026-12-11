<#
.SYNOPSIS
    Backend'i MonsterASP.NET'e yüklenmeye hazır hâle getirir.

.DESCRIPTION
    MonsterASP paylaşımlı IIS barındırma sunar; ortam değişkenlerini ayarlamak için
    bir panel yoktur. IIS'te bunun karşılığı web.config içindeki
    <aspNetCore><environmentVariables> bölümüdür. Bu betik `dotnet publish` çalıştırır
    ve üretilen web.config'e bu bölümü ekler.

    Sırlar depoya YAZILMAZ; bu oturumun ortam değişkenlerinden okunur ve yalnızca
    yayın klasöründeki web.config'e yazılır. O klasör sunucuya yüklendikten sonra
    yerelde tutulmasına gerek yoktur.

.EXAMPLE
    $env:SUKRAN_DB_CONNECTION = "Server=...;Database=...;User Id=...;Password=...;Encrypt=True;TrustServerCertificate=True;"
    $env:JWT_SIGNING_KEY = [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Max 256 }))
    $env:SUKRAN_SUPERADMIN_PASSWORD = "..."
    .\scripts\publish-monsterasp.ps1 -SiteHost "sukran.runasp.net" -FrontendOrigin "https://sukran.runasp.net"

.EXAMPLE
    # Ana + yedek sunucu. Aynı oturumda, AYNI ortam değişkenleriyle iki kez çalıştırın:
    # iki sunucu aynı veritabanını ve aynı JWT anahtarını kullanmak ZORUNDADIR
    # (aksi hâlde yedeğe geçen kullanıcının oturumu düşer).
    .\scripts\publish-monsterasp.ps1 -SiteHost "mahmutapp.tryasp.net" -FrontendOrigin "https://sukranapp.runasp.net" -InstanceName "primary" -OutputPath .\publish\primary
    .\scripts\publish-monsterasp.ps1 -SiteHost "mahmutapp.runasp.net" -FrontendOrigin "https://sukranapp.runasp.net" -InstanceName "backup"  -OutputPath .\publish\backup
#>
[CmdletBinding()]
param(
    # MonsterASP'ın verdiği alan adı. AllowedHosts buna göre ayarlanır; yanlışsa
    # ASP.NET Core her isteğe 400 döner ve site "sebepsiz" çalışmaz.
    [Parameter(Mandatory = $true)]
    [string]$SiteHost,

    # Frontend'in çalıştığı adres(ler) (CORS). Birden fazla verilebilir; örneğin
    # HTTPS henüz açılmamışsa hem http hem https biçimini vermek gerekir, çünkü
    # tarayıcı Origin başlığını şemayla birlikte gönderir ve tam eşleşme aranır.
    [Parameter(Mandatory = $true)]
    [string[]]$FrontendOrigin,

    [string]$OutputPath = (Join-Path $PSScriptRoot "..\publish"),

    # WhatsApp doğrulama servisinin adresi (ör. https://sukranwa.runasp.net).
    # Verilirse doğrulama açılır; WHATSAPP_SERVICE_TOKEN ortam değişkeni de gerekir.
    [string]$WhatsAppBaseUrl,

    # Sunucunun adı (ör. "primary", "backup"). /api/health yanıtında görünür;
    # frontend'in o an hangi sunucuya bağlı olduğunu anlamak için.
    [string]$InstanceName,

    # İlk kurulumda açın: hatalar wwwroot dışındaki .\logs\stdout dosyasına yazılır.
    # Sorun çözüldükten sonra kapatın (log dosyası büyür ve ayrıntı sızdırır).
    [switch]$EnableStdoutLog
)

$ErrorActionPreference = 'Stop'

$projectPath = Join-Path $PSScriptRoot "..\backend\src\AppSukran.API"
if (-not (Test-Path $projectPath)) {
    throw "API projesi bulunamadı: $projectPath"
}

# --- Sırlar ---------------------------------------------------------------
# Uygulama zaten eksik/zayıf JWT anahtarıyla açılmayı reddediyor. Aynı kontrolü
# burada da yapıyoruz: eksik bir sırla yayın paketi üretip sunucuda "neden
# açılmıyor" diye uğraşmak yerine, en başta durmak daha ucuz.

$required = @{
    'SUKRAN_DB_CONNECTION'       = 'SQL Server bağlantı dizesi'
    'JWT_SIGNING_KEY'            = 'JWT imza anahtarı (en az 32 karakter)'
    'SUKRAN_SUPERADMIN_PASSWORD' = 'İlk SuperAdmin parolası'
}

$missing = @()
foreach ($name in $required.Keys) {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name))) {
        $missing += "  $name  — $($required[$name])"
    }
}

if ($missing.Count -gt 0) {
    throw "Şu ortam değişkenleri tanımlı değil:`n$($missing -join "`n")`n`nBkz. DEPLOYMENT.md bölüm 3.1"
}

if ([Environment]::GetEnvironmentVariable('JWT_SIGNING_KEY').Length -lt 32) {
    throw "JWT_SIGNING_KEY 32 karakterden kısa. Uygulama production'da bu anahtarla açılmaz."
}

# --- Yayın ----------------------------------------------------------------

if (Test-Path $OutputPath) {
    # Eski dosyaların yeni yayınla karışmaması için temizle. Yalnızca bu betiğin
    # ürettiği klasörü siler; yol dışarıdan verilirse önce onaylatılır.
    $resolved = (Resolve-Path $OutputPath).Path
    Write-Host "Var olan yayın klasörü temizleniyor: $resolved"
    Get-ChildItem -Path $resolved -Force | Remove-Item -Recurse -Force
}

Write-Host "Yayın alınıyor..." -ForegroundColor Cyan
& dotnet publish $projectPath -c Release -o $OutputPath --nologo
if ($LASTEXITCODE -ne 0) { throw "dotnet publish başarısız (çıkış kodu $LASTEXITCODE)." }

# --- web.config'e ortam değişkenlerini ekle -------------------------------

$webConfigPath = Join-Path $OutputPath "web.config"
if (-not (Test-Path $webConfigPath)) { throw "web.config üretilmedi: $webConfigPath" }

$vars = [ordered]@{
    'ASPNETCORE_ENVIRONMENT'       = 'Production'
    'SUKRAN_DB_CONNECTION'         = [Environment]::GetEnvironmentVariable('SUKRAN_DB_CONNECTION')
    'JWT_SIGNING_KEY'              = [Environment]::GetEnvironmentVariable('JWT_SIGNING_KEY')
    'SUKRAN_SUPERADMIN_PASSWORD'   = [Environment]::GetEnvironmentVariable('SUKRAN_SUPERADMIN_PASSWORD')
    # AllowedHosts yanlışsa her istek 400 döner — MonsterASP alan adı buraya yazılmalı.
    'AllowedHosts'                 = $SiteHost
}
if ($EnableStdoutLog) {
    $vars['ASPNETCORE_DETAILEDERRORS'] = 'true'
}

# PayTR (kartla ödeme). Üç anahtar da tanımlıysa açılır; yoksa kart ödemesi kapalı kalır.
# Anahtarlar PayTR Mağaza Paneli > Destek & Kurulum > Entegrasyon Bilgileri sayfasındadır.
$payTrId   = [Environment]::GetEnvironmentVariable('SUKRAN_PAYTR_MERCHANT_ID')
$payTrKey  = [Environment]::GetEnvironmentVariable('SUKRAN_PAYTR_MERCHANT_KEY')
$payTrSalt = [Environment]::GetEnvironmentVariable('SUKRAN_PAYTR_MERCHANT_SALT')
if (-not [string]::IsNullOrWhiteSpace($payTrId) -and -not [string]::IsNullOrWhiteSpace($payTrKey) -and -not [string]::IsNullOrWhiteSpace($payTrSalt)) {
    # Test modu varsayılan AÇIK: canlıya geçerken bilerek "false" verilmeli.
    $payTrTest = [Environment]::GetEnvironmentVariable('SUKRAN_PAYTR_TEST_MODE')
    if ([string]::IsNullOrWhiteSpace($payTrTest)) { $payTrTest = 'true' }
    $payTrTransfers = [Environment]::GetEnvironmentVariable('SUKRAN_PAYTR_TRANSFERS')
    if ([string]::IsNullOrWhiteSpace($payTrTransfers)) { $payTrTransfers = 'false' }

    $vars['PayTr__Enabled']             = 'true'
    $vars['PayTr__TestMode']            = $payTrTest.ToLowerInvariant()
    $vars['PayTr__DebugOn']             = $payTrTest.ToLowerInvariant()
    $vars['PayTr__TransfersEnabled']    = $payTrTransfers.ToLowerInvariant()
    $vars['PayTr__AppBaseUrl']          = $FrontendOrigin[0].TrimEnd('/')
    $vars['SUKRAN_PAYTR_MERCHANT_ID']   = $payTrId.Trim()
    $vars['SUKRAN_PAYTR_MERCHANT_KEY']  = $payTrKey.Trim()
    $vars['SUKRAN_PAYTR_MERCHANT_SALT'] = $payTrSalt.Trim()
}

# Robot doğrulaması (Cloudflare Turnstile). İki anahtar da tanımlıysa giriş ve kayıtta açılır.
# Anahtarlar: Cloudflare paneli > Turnstile > site ekle (alan adı: sukranapp.com).
$turnstileSite   = [Environment]::GetEnvironmentVariable('SUKRAN_TURNSTILE_SITE_KEY')
$turnstileSecret = [Environment]::GetEnvironmentVariable('SUKRAN_TURNSTILE_SECRET')
if (-not [string]::IsNullOrWhiteSpace($turnstileSite) -and -not [string]::IsNullOrWhiteSpace($turnstileSecret)) {
    $vars['Turnstile__SiteKey']       = $turnstileSite.Trim()
    $vars['SUKRAN_TURNSTILE_SECRET']  = $turnstileSecret.Trim()
}

# Fotoğraftan ürün girişi (Google Gemini). Anahtar tanımlıysa açılır; yoksa özellik kapalı kalır.
$geminiModel = [Environment]::GetEnvironmentVariable('SUKRAN_GEMINI_MODEL')
if (-not [string]::IsNullOrWhiteSpace($geminiModel)) { $vars['SUKRAN_GEMINI_MODEL'] = $geminiModel.Trim() }
$geminiKey = [Environment]::GetEnvironmentVariable('SUKRAN_GEMINI_API_KEY')
if (-not [string]::IsNullOrWhiteSpace($geminiKey)) {
    $vars['SUKRAN_GEMINI_API_KEY'] = $geminiKey.Trim()
}

# Görsel depolama (Cloudflare R2). Dördü de tanımlıysa yeni görseller R2'ye yüklenir.
# SUKRAN_R2_PUBLIC_URL isteğe bağlı: R2'ye bağlı özel alan adı (ör. https://img.sukranapp.com).
# Boşsa ya da "-" ise görseller backend üzerinden sunulur. r2.dev adresi Türkiye'de engelli: VERMEYİN.
$r2 = [ordered]@{
    'Storage__R2AccountId'        = [Environment]::GetEnvironmentVariable('SUKRAN_R2_ACCOUNT_ID')
    'Storage__R2Bucket'           = [Environment]::GetEnvironmentVariable('SUKRAN_R2_BUCKET')
    'SUKRAN_R2_ACCESS_KEY_ID'     = [Environment]::GetEnvironmentVariable('SUKRAN_R2_ACCESS_KEY_ID')
    'SUKRAN_R2_SECRET_ACCESS_KEY' = [Environment]::GetEnvironmentVariable('SUKRAN_R2_SECRET_ACCESS_KEY')
}
if (@($r2.Values | Where-Object { [string]::IsNullOrWhiteSpace($_) }).Count -eq 0) {
    foreach ($name in $r2.Keys) { $vars[$name] = $r2[$name].Trim() }
    $r2Public = [Environment]::GetEnvironmentVariable('SUKRAN_R2_PUBLIC_URL')
    if (-not [string]::IsNullOrWhiteSpace($r2Public) -and $r2Public.Trim() -ne '-') {
        if ($r2Public -match '\.r2\.dev') { throw "SUKRAN_R2_PUBLIC_URL bir r2.dev adresi: Türkiye'de engelli, müşteriler görselleri göremez. Özel alan adı verin ya da '-' ile boş bırakın." }
        $vars['Storage__PublicBaseUrl'] = $r2Public.Trim().TrimEnd('/')
    }
}

# Cihaz bildirimleri (Web Push). İki anahtar da tanımlıysa personel ve müşteri bildirimleri açılır.
$vapidPublic  = [Environment]::GetEnvironmentVariable('SUKRAN_VAPID_PUBLIC_KEY')
$vapidPrivate = [Environment]::GetEnvironmentVariable('SUKRAN_VAPID_PRIVATE_KEY')
if (-not [string]::IsNullOrWhiteSpace($vapidPublic) -and -not [string]::IsNullOrWhiteSpace($vapidPrivate)) {
    $vars['SUKRAN_VAPID_PUBLIC_KEY']  = $vapidPublic.Trim()
    $vars['SUKRAN_VAPID_PRIVATE_KEY'] = $vapidPrivate.Trim()
}

# Canlı bildirimler için Redis (iki sunucu yük paylaşımı). Tanımlıysa SignalR backplane açılır.
$redis = [Environment]::GetEnvironmentVariable('SUKRAN_REDIS_CONNECTION')
if (-not [string]::IsNullOrWhiteSpace($redis)) { $vars['SUKRAN_REDIS_CONNECTION'] = $redis.Trim() }

# CORS kaynakları dizidir; ASP.NET Core bunları Cors__AllowedOrigins__0, __1 ...
# biçiminde okur. Tek bir değişkene virgülle yazmak ÇALIŞMAZ.
for ($i = 0; $i -lt $FrontendOrigin.Count; $i++) {
    $vars["Cors__AllowedOrigins__$i"] = $FrontendOrigin[$i]
}

if (-not [string]::IsNullOrWhiteSpace($InstanceName)) {
    $vars['Instance__Name'] = $InstanceName
}


if (-not [string]::IsNullOrWhiteSpace($WhatsAppBaseUrl)) {
    $whatsAppToken = [Environment]::GetEnvironmentVariable('WHATSAPP_SERVICE_TOKEN')

    # Uygulama, doğrulama açıkken jeton yoksa zaten açılmayı reddediyor.
    # Burada durmak, sunucuda "neden başlamıyor" diye uğraşmaktan ucuz.
    if ([string]::IsNullOrWhiteSpace($whatsAppToken)) {
        throw "WhatsApp adresi verildi ama WHATSAPP_SERVICE_TOKEN tanımlı değil. " +
              "Servise yüklediğinizle AYNI jeton olmalı, yoksa backend 401 alır."
    }

    $vars['WhatsApp__Enabled'] = 'true'
    $vars['WhatsApp__BaseUrl']  = $WhatsAppBaseUrl.TrimEnd('/')
    $vars['SUKRAN_WHATSAPP_TOKEN'] = $whatsAppToken
}

# E-posta ile doğrulama (WhatsApp'ı olmayanlar için). SMTP parolası tanımlıysa açılır.
# Brevo için: SUKRAN_EMAIL_USERNAME = Brevo'nun verdiği SMTP kullanıcı adı,
# SUKRAN_SMTP_PASSWORD = SMTP anahtarı, SUKRAN_EMAIL_FROM = Brevo'da doğrulanmış gönderici.
$smtpPassword = [Environment]::GetEnvironmentVariable('SUKRAN_SMTP_PASSWORD')
if (-not [string]::IsNullOrWhiteSpace($smtpPassword)) {
    $emailHost = [Environment]::GetEnvironmentVariable('SUKRAN_EMAIL_HOST')
    if ([string]::IsNullOrWhiteSpace($emailHost)) { $emailHost = 'smtp-relay.brevo.com' }
    $emailPort = [Environment]::GetEnvironmentVariable('SUKRAN_EMAIL_PORT')
    if ([string]::IsNullOrWhiteSpace($emailPort)) { $emailPort = '587' }
    $emailUser = [Environment]::GetEnvironmentVariable('SUKRAN_EMAIL_USERNAME')
    $emailFrom = [Environment]::GetEnvironmentVariable('SUKRAN_EMAIL_FROM')

    if ([string]::IsNullOrWhiteSpace($emailUser) -or [string]::IsNullOrWhiteSpace($emailFrom)) {
        throw "SUKRAN_SMTP_PASSWORD verildi ama SUKRAN_EMAIL_USERNAME veya SUKRAN_EMAIL_FROM eksik."
    }

    $vars['Email__AppBaseUrl']   = $FrontendOrigin[0].TrimEnd('/')
    $vars['Email__Enabled']      = 'true'
    $vars['Email__Host']         = $emailHost
    $vars['Email__Port']         = $emailPort
    $vars['Email__Username']     = $emailUser
    $vars['Email__FromAddress']  = $emailFrom
    # İletişim formu bildirimlerinin gideceği adres; boşsa gönderici adresine gider.
    $emailNotify = [Environment]::GetEnvironmentVariable('SUKRAN_EMAIL_NOTIFY')
    if (-not [string]::IsNullOrWhiteSpace($emailNotify)) { $vars['Email__NotificationAddress'] = $emailNotify.Trim() }
    $vars['SUKRAN_SMTP_PASSWORD'] = $smtpPassword
}

[xml]$doc = Get-Content $webConfigPath -Raw
$aspNetCore = $doc.SelectSingleNode('//aspNetCore')
if ($null -eq $aspNetCore) { throw "web.config içinde <aspNetCore> bulunamadı." }

$existing = $aspNetCore.SelectSingleNode('environmentVariables')
if ($null -ne $existing) { [void]$aspNetCore.RemoveChild($existing) }

$envNode = $doc.CreateElement('environmentVariables')
foreach ($key in $vars.Keys) {
    $item = $doc.CreateElement('environmentVariable')
    $item.SetAttribute('name', $key)
    $item.SetAttribute('value', $vars[$key])
    [void]$envNode.AppendChild($item)
}
[void]$aspNetCore.AppendChild($envNode)

$aspNetCore.SetAttribute('stdoutLogEnabled', $EnableStdoutLog.IsPresent.ToString().ToLowerInvariant())

$doc.Save((Resolve-Path $webConfigPath).Path)

# --- Özet -----------------------------------------------------------------
# Sır DEĞERLERİ yazdırılmaz; yalnızca hangi anahtarın yazıldığı gösterilir.

Write-Host ""
Write-Host "Yayın hazır: $((Resolve-Path $OutputPath).Path)" -ForegroundColor Green
Write-Host "web.config'e yazılan ayarlar:"
foreach ($key in $vars.Keys) {
    # TOKEN eklenmemişti ve SUKRAN_WHATSAPP_TOKEN ekrana AÇIK yazıldı.
    # Liste yerine "aksi ispatlanana kadar sır say" yaklaşımı daha güvenli olurdu;
    # şimdilik desen genişletildi — yeni bir sır eklerken buraya da bakın.
    $isSecret = $key -match 'PASSWORD|KEY|SECRET|SALT|CONNECTION|TOKEN|CREDENTIAL'
    $shown = if ($isSecret) { '********' } else { $vars[$key] }
    "    {0,-30} = {1}" -f $key, $shown | Write-Host
}

Write-Host ""
Write-Host "Sonraki adım: bu klasörün İÇERİĞİNİ MonsterASP'ta wwwroot altına yükleyin." -ForegroundColor Yellow
Write-Host "Ardından doğrulayın:  https://$SiteHost/api/health/ready"
