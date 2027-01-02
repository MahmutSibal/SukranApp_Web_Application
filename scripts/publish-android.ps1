param([Parameter(Mandatory)][ValidateRange(1000,2100000000)][int]$VersionCode,
    [switch]$VerifyOnly, [switch]$PublishApproved)
$ErrorActionPreference='Stop'
$repo='MahmutSibal/SukranApp_Web_Application'
$root=Split-Path $PSScriptRoot -Parent
Push-Location $root
try {
    if ($PublishApproved) {
        if ($VerifyOnly) { throw 'Publishing requires a fresh build.' }
        $sha=git rev-parse HEAD
        $main=gh api "repos/$repo/commits/main" --jq .sha
        $dirty=git status --porcelain -- mobile scripts/publish-android.ps1
        if ($LASTEXITCODE -or !$main -or $sha -ne $main -or $dirty) { throw 'Use clean, approved main.' }
        $versions=gh api "repos/$repo/releases?per_page=100" --paginate --jq '.[].tag_name'
        if ($LASTEXITCODE) { throw 'Cannot check releases.' }
        foreach ($v in $versions) {
            if ($v -match '^android-(\d+)$' -and [int]$Matches[1] -ge $VersionCode) { throw 'Increase VersionCode.' }
        }
    }
    $env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
    $env:Path="$env:JAVA_HOME\bin;$env:Path"
    $tools="$env:LOCALAPPDATA\Android\Sdk\build-tools\36.0.0"
    if (!$VerifyOnly) {
        Push-Location mobile
        try {
            $ErrorActionPreference='Stop'
            $d=Join-Path $HOME '.android\sukran-ekip-production'
            $env:ANDROID_KEYSTORE_PATH=Join-Path $d 'sukran-ekip.p12'
            $env:ANDROID_KEY_ALIAS='sukran-ekip'
            $pwfile=Join-Path $d 'password.dpapi'
            
            $pw=Get-Content -LiteralPath $pwfile | ConvertTo-SecureString
            $env:ANDROID_STORE_PASSWORD=[System.Net.NetworkCredential]::new('',$pw).Password
            $env:ANDROID_KEY_PASSWORD=$env:ANDROID_STORE_PASSWORD
            
            flutter build apk --release --build-number=$VersionCode
            if ($LASTEXITCODE) { throw 'Build failed.' }
        } finally {
            $env:ANDROID_STORE_PASSWORD=$null
            $env:ANDROID_KEY_PASSWORD=$null
            Pop-Location
        }
    }
    $apk='mobile/build/app/outputs/flutter-apk/app-release.apk'
    $cert=& "$tools\apksigner.bat" verify --print-certs $apk
    if ($LASTEXITCODE -or !($cert -match '^Signer #1 certificate SHA-256 digest: 5174ed165f72c7aca3f7d2b2a8aefbd6a1b8dae9de132a1a55a4e5e5bd221482$') -or ($cert -match '^Signer #2 ')) { throw 'Invalid signature.' }
    $info=& "$tools\aapt.exe" dump badging $apk
    if ($LASTEXITCODE -or !$info[0].StartsWith("package: name='com.sukranapp.sukran_staff' versionCode='$VersionCode'")) { throw "Unexpected package $($info[0])" }
    $out="outputs/mobile/sukran-$VersionCode.apk"
    New-Item -ItemType Directory -Force outputs/mobile | Out-Null
    Copy-Item $apk $out
    Write-Output $info[0]
    if ($PublishApproved) {
        gh release create "android-$VersionCode" $out --repo $repo --target $sha --title "Sukran Ekip $VersionCode" --notes "Android build $VersionCode"
        if ($LASTEXITCODE) { throw 'Release failed.' }
    }
} finally { Pop-Location }

