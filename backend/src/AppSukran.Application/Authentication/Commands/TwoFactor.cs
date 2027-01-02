using System.Security.Cryptography;
using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Application.Common.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using MediatR;

namespace AppSukran.Application.Authentication.Commands;

// İki adımlı doğrulama (TOTP / Google Authenticator).
//
// Kimin için:
// - SuperAdmin, Developer ve Designer: ZORUNLU. İlk girişte kurulur.
// - İşletme sahibi: İSTEĞE BAĞLI. Hesabım sayfasından açılır; açıksa her girişte kod sorulur.
// - Diğer roller: yok.
//
// Giriş akışı:
// 1. /auth/login şifreyi doğrular ama 2FA gereken hesaba oturum vermez; kısa ömürlü bir "bilet" döner
//    (TwoFactorRequiredException → controller 200 { twoFactorRequired, setupRequired, ticket }).
// 2a. Kurulum yoksa: /auth/2fa/setup bileti alır, anahtar üretir, QR adresi döner.
// 2b. /auth/2fa/verify bilet + 6 haneli kod ya da kurtarma kodu: doğruysa oturum verilir. İlk kurulumda
//     10 tek kullanımlık kurtarma kodu da bir kez döner.
//
// Bilet, JWT anahtarından türetilen AES-GCM ile şifrelenir (ISecretProtectionService): iki backend
// aynı anahtarı kullandığından bilet hangi sunucuya giderse gitsin geçerlidir. Bilet 5 dakika geçerli.

/// <summary>Şifre doğru, ama oturum için ikinci adım (TOTP) gerekiyor.</summary>
public sealed class TwoFactorRequiredException(string ticket, bool setupRequired)
    : Exception("İki adımlı doğrulama gerekiyor.")
{
    public string Ticket { get; } = ticket;

    public bool SetupRequired { get; } = setupRequired;
}

public static class TwoFactorPolicy
{
    /// <summary>İki adımlı doğrulamanın zorunlu olduğu roller.</summary>
    public static bool IsRequiredFor(UserRole role) => role is UserRole.SuperAdmin or UserRole.Developer or UserRole.Designer or UserRole.MobileDeveloper;

    /// <summary>İki adımlı doğrulamayı kullanabilen roller (zorunlu + isteğe bağlı).</summary>
    public static bool IsAvailableFor(UserRole role) => IsRequiredFor(role) || role == UserRole.RestaurantOwner;

    /// <summary>Girişte ikinci adım sorulmalı mı?</summary>
    public static bool ShouldChallenge(User user) => IsRequiredFor(user.Role) || (user.TwoFactorEnabled && IsAvailableFor(user.Role));
}

public static class TwoFactorTicket
{
    private const string Purpose = "2fa-login";
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);

    public static string Create(ISecretProtectionService protector, string userId)
        => protector.Protect($"{Purpose}|{userId}|{DateTimeOffset.UtcNow.Add(Lifetime).ToUnixTimeSeconds()}");

    /// <summary>Bilet geçerliyse kullanıcı kimliğini döner; aksi hâlde anlaşılır bir hata fırlatır.</summary>
    public static string Read(ISecretProtectionService protector, string? ticket)
    {
        string plain;
        try
        {
            plain = protector.Unprotect(ticket ?? string.Empty);
        }
        catch (Exception)
        {
            throw new InvalidOperationException("Doğrulama oturumu geçersiz. Lütfen yeniden giriş yapın.");
        }

        var parts = plain.Split('|');
        if (parts.Length != 3 || parts[0] != Purpose || !long.TryParse(parts[2], out var expires))
        {
            throw new InvalidOperationException("Doğrulama oturumu geçersiz. Lütfen yeniden giriş yapın.");
        }
        if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > expires)
        {
            throw new InvalidOperationException("Doğrulama süresi doldu. Lütfen yeniden giriş yapın.");
        }
        return parts[1];
    }
}

/// <summary>Tek kullanımlık kurtarma kodları: XXXXX-XXXXX (Base32, ~50 bit). Yalnızca özetleri saklanır.</summary>
public static class RecoveryCodes
{
    private const int Count = 10;
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    /// <summary>Yeni kodlar üretir; açık kodları (kullanıcıya bir kez gösterilir) ve saklanacak özetleri döner.</summary>
    public static (IReadOnlyList<string> Plain, string Stored) Generate()
    {
        var plain = new List<string>(Count);
        for (var i = 0; i < Count; i++)
        {
            var chars = new char[10];
            for (var j = 0; j < chars.Length; j++) chars[j] = Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];
            plain.Add($"{new string(chars, 0, 5)}-{new string(chars, 5, 5)}");
        }
        return (plain, string.Join(';', plain.Select(Hash)));
    }

    public static int Remaining(User user)
        => string.IsNullOrEmpty(user.TwoFactorRecoveryCodes) ? 0 : user.TwoFactorRecoveryCodes.Split(';', StringSplitOptions.RemoveEmptyEntries).Length;

    /// <summary>Kod geçerliyse listeden siler ve true döner.</summary>
    public static bool TryConsume(User user, string? code)
    {
        var normalized = Normalize(code);
        if (normalized.Length != 10 || string.IsNullOrEmpty(user.TwoFactorRecoveryCodes)) return false;

        var hash = Hash($"{normalized[..5]}-{normalized[5..]}");
        var stored = user.TwoFactorRecoveryCodes.Split(';', StringSplitOptions.RemoveEmptyEntries).ToList();
        var index = stored.FindIndex(candidate => CryptographicOperations.FixedTimeEquals(
            System.Text.Encoding.ASCII.GetBytes(candidate), System.Text.Encoding.ASCII.GetBytes(hash)));
        if (index < 0) return false;

        stored.RemoveAt(index);
        user.TwoFactorRecoveryCodes = stored.Count == 0 ? null : string.Join(';', stored);
        return true;
    }

    /// <summary>Girilen değer kurtarma kodu biçiminde mi (6 haneli TOTP kodu değil)?</summary>
    public static bool LooksLikeRecoveryCode(string? code) => Normalize(code).Length == 10;

    private static string Normalize(string? code)
        => new string((code ?? string.Empty).ToUpperInvariant().Where(c => Alphabet.Contains(c)).ToArray());

    private static string Hash(string code)
        => Convert.ToHexString(SHA256.HashData(System.Text.Encoding.ASCII.GetBytes(code)));
}

public sealed record TwoFactorSetupResponse(string Secret, string OtpAuthUri, string AccountName);

/// <summary>Oturum jetonları; ilk kurulumda (ya da yenilemede) kurtarma kodları da bir kez döner.</summary>
public sealed record TwoFactorLoginResponse(string AccessToken, string RefreshToken, DateTime RefreshTokenExpiresAt, IReadOnlyList<string>? RecoveryCodes);

internal static class TwoFactorSetup
{
    public static TwoFactorSetupResponse StartFor(User user)
    {
        user.TwoFactorSecret = Totp.GenerateSecret();
        user.TwoFactorLastStep = null;
        return new TwoFactorSetupResponse(user.TwoFactorSecret, Totp.BuildOtpAuthUri(user.TwoFactorSecret, user.Email), user.Email);
    }

    /// <summary>6 haneli kodu doğrular (aynı kod tekrar kabul edilmez); başarılıysa zaman adımını kaydeder.</summary>
    public static bool VerifyCode(User user, string? code)
    {
        if (string.IsNullOrEmpty(user.TwoFactorSecret)) return false;
        var step = Totp.Verify(user.TwoFactorSecret, code, DateTimeOffset.UtcNow, user.TwoFactorLastStep);
        if (step is null) return false;
        user.TwoFactorLastStep = step;
        return true;
    }
}

// ---------------------------------------------------------------- Girişte (biletle)

/// <summary>Kurulum: yeni anahtar üretir (onaylanana kadar etkin değildir).</summary>
public sealed record StartTwoFactorSetupCommand(string Ticket) : IRequest<TwoFactorSetupResponse>;

public sealed class StartTwoFactorSetupCommandHandler(IUnitOfWork unitOfWork, ISecretProtectionService protector)
    : IRequestHandler<StartTwoFactorSetupCommand, TwoFactorSetupResponse>
{
    public async Task<TwoFactorSetupResponse> Handle(StartTwoFactorSetupCommand request, CancellationToken cancellationToken)
    {
        var userId = TwoFactorTicket.Read(protector, request.Ticket);
        var repository = unitOfWork.Repository<User>();
        var user = await repository.FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, cancellationToken)
                   ?? throw new InvalidOperationException("Hesap bulunamadı.");

        // Etkin bir kurulumun anahtarı bilet ile değiştirilemez: telefon kaybında kurtarma kodu kullanılır
        // ya da platform yöneticisi sıfırlar.
        if (user.TwoFactorEnabled)
        {
            throw new InvalidOperationException("İki adımlı doğrulama zaten kurulu. Telefonunuzu kaybettiyseniz bir kurtarma kodu girin ya da yöneticiden sıfırlamasını isteyin.");
        }

        var response = TwoFactorSetup.StartFor(user);
        await repository.ReplaceAsync(user, cancellationToken);
        return response;
    }
}

/// <summary>Bilet + 6 haneli kod ya da kurtarma kodu: doğruysa oturum açar (kurulumdaysa onaylar).</summary>
public sealed record VerifyTwoFactorCommand(string Ticket, string Code) : IRequest<TwoFactorLoginResponse>;

public sealed class VerifyTwoFactorCommandHandler(
    IUnitOfWork unitOfWork,
    ISecretProtectionService protector,
    ITokenService tokenService,
    IRefreshTokenService refreshTokenService,
    ILoginAttemptGuard loginAttemptGuard,
    ICurrentUserService currentUserService,
    IAuditLogService auditLogService) : IRequestHandler<VerifyTwoFactorCommand, TwoFactorLoginResponse>
{
    public async Task<TwoFactorLoginResponse> Handle(VerifyTwoFactorCommand request, CancellationToken cancellationToken)
    {
        var userId = TwoFactorTicket.Read(protector, request.Ticket);
        var guardKey = "2fa:" + userId;
        var ip = currentUserService.IpAddress;

        if (loginAttemptGuard.GetRemainingLockout(guardKey, ip) is { } remaining)
        {
            var minutes = Math.Max(1, (int)Math.Ceiling(remaining.TotalMinutes));
            throw new InvalidOperationException($"Çok fazla hatalı kod girildi. Lütfen {minutes} dakika sonra tekrar deneyin.");
        }

        var repository = unitOfWork.Repository<User>();
        var user = await repository.FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, cancellationToken)
                   ?? throw new InvalidOperationException("Hesap bulunamadı.");

        if (string.IsNullOrEmpty(user.TwoFactorSecret))
        {
            throw new InvalidOperationException("İki adımlı doğrulama kurulmamış. Lütfen yeniden giriş yapın.");
        }

        // Kurtarma kodu yalnızca kurulu hesapta geçerlidir (kurulum ilk TOTP koduyla onaylanır).
        var usedRecoveryCode = user.TwoFactorEnabled && RecoveryCodes.LooksLikeRecoveryCode(request.Code) && RecoveryCodes.TryConsume(user, request.Code);
        if (!usedRecoveryCode && !TwoFactorSetup.VerifyCode(user, request.Code))
        {
            loginAttemptGuard.RegisterFailure(guardKey, ip);
            throw new InvalidOperationException(user.TwoFactorEnabled
                ? "Kod hatalı, süresi geçmiş ya da az önce kullanılmış. Uygulamada yeni kodun çıkmasını bekleyip tekrar deneyin ya da bir kurtarma kodu girin."
                : "Kod hatalı, süresi geçmiş ya da az önce kullanılmış. Uygulamada yeni kodun çıkmasını bekleyip tekrar deneyin.");
        }

        loginAttemptGuard.Reset(guardKey, ip);
        IReadOnlyList<string>? newRecoveryCodes = null;
        if (!user.TwoFactorEnabled)
        {
            user.TwoFactorEnabled = true;
            (newRecoveryCodes, user.TwoFactorRecoveryCodes) = RecoveryCodes.Generate();
            await auditLogService.RecordAsync("TwoFactorEnabled", nameof(User), user.Id, "İki adımlı doğrulama kuruldu.", user.Id, cancellationToken);
        }
        else if (usedRecoveryCode)
        {
            await auditLogService.RecordAsync("TwoFactorRecoveryCodeUsed", nameof(User), user.Id,
                $"Kurtarma koduyla giriş yapıldı; kalan kod: {RecoveryCodes.Remaining(user)}.", user.Id, cancellationToken);
        }
        await repository.ReplaceAsync(user, cancellationToken);

        var refreshToken = refreshTokenService.GenerateRefreshToken();
        var stored = new RefreshToken
        {
            UserId = user.Id,
            TokenHash = refreshTokenService.HashRefreshToken(refreshToken),
            ExpiresAt = refreshTokenService.GetExpiryUtc(),
            CreatedAt = DateTime.UtcNow,
        };
        await unitOfWork.Repository<RefreshToken>().InsertAsync(stored, cancellationToken);

        var accessToken = tokenService.CreateToken(user.Id, user.Email, user.Role, user.RestaurantId);
        return new TwoFactorLoginResponse(accessToken, refreshToken, stored.ExpiresAt, newRecoveryCodes);
    }
}

// ---------------------------------------------------------------- Hesabım (oturum açıkken)

public sealed record MyTwoFactorStatus(bool Available, bool Required, bool Enabled, int RecoveryCodesLeft);

public sealed record GetMyTwoFactorStatusQuery : IRequest<MyTwoFactorStatus>;

public sealed class GetMyTwoFactorStatusQueryHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUserService)
    : IRequestHandler<GetMyTwoFactorStatusQuery, MyTwoFactorStatus>
{
    public async Task<MyTwoFactorStatus> Handle(GetMyTwoFactorStatusQuery request, CancellationToken cancellationToken)
    {
        var user = await MyAccount.LoadAsync(unitOfWork, currentUserService, cancellationToken);
        return new MyTwoFactorStatus(TwoFactorPolicy.IsAvailableFor(user.Role), TwoFactorPolicy.IsRequiredFor(user.Role),
            user.TwoFactorEnabled, RecoveryCodes.Remaining(user));
    }
}

/// <summary>Hesabım > İki adımlı doğrulamayı aç: anahtar ve QR adresi.</summary>
public sealed record StartMyTwoFactorSetupCommand : IRequest<TwoFactorSetupResponse>;

public sealed class StartMyTwoFactorSetupCommandHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUserService)
    : IRequestHandler<StartMyTwoFactorSetupCommand, TwoFactorSetupResponse>
{
    public async Task<TwoFactorSetupResponse> Handle(StartMyTwoFactorSetupCommand request, CancellationToken cancellationToken)
    {
        var user = await MyAccount.LoadAsync(unitOfWork, currentUserService, cancellationToken);
        if (!TwoFactorPolicy.IsAvailableFor(user.Role)) throw new InvalidOperationException("Bu hesap türü için iki adımlı doğrulama yok.");
        if (user.TwoFactorEnabled) throw new InvalidOperationException("İki adımlı doğrulama zaten açık.");

        var response = TwoFactorSetup.StartFor(user);
        await unitOfWork.Repository<User>().ReplaceAsync(user, cancellationToken);
        return response;
    }
}

/// <summary>Hesabım > kurulumu ilk kodla onayla: kurtarma kodları bir kez döner.</summary>
public sealed record EnableMyTwoFactorCommand(string Code) : IRequest<IReadOnlyList<string>>;

public sealed class EnableMyTwoFactorCommandHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUserService, IAuditLogService auditLogService)
    : IRequestHandler<EnableMyTwoFactorCommand, IReadOnlyList<string>>
{
    public async Task<IReadOnlyList<string>> Handle(EnableMyTwoFactorCommand request, CancellationToken cancellationToken)
    {
        var user = await MyAccount.LoadAsync(unitOfWork, currentUserService, cancellationToken);
        if (user.TwoFactorEnabled) throw new InvalidOperationException("İki adımlı doğrulama zaten açık.");
        if (!TwoFactorSetup.VerifyCode(user, request.Code)) throw new InvalidOperationException("Kod hatalı, süresi geçmiş ya da az önce kullanılmış. Uygulamada yeni kodun çıkmasını bekleyip tekrar deneyin.");

        user.TwoFactorEnabled = true;
        var (plain, stored) = RecoveryCodes.Generate();
        user.TwoFactorRecoveryCodes = stored;
        await unitOfWork.Repository<User>().ReplaceAsync(user, cancellationToken);
        await auditLogService.RecordAsync("TwoFactorEnabled", nameof(User), user.Id, "İki adımlı doğrulama açıldı.", user.Id, cancellationToken);
        return plain;
    }
}

/// <summary>Hesabım > kurtarma kodlarını yenile (eskiler geçersizleşir). Güncel TOTP kodu ister.</summary>
public sealed record RegenerateMyRecoveryCodesCommand(string Code) : IRequest<IReadOnlyList<string>>;

public sealed class RegenerateMyRecoveryCodesCommandHandler(IUnitOfWork unitOfWork, ICurrentUserService currentUserService, IAuditLogService auditLogService)
    : IRequestHandler<RegenerateMyRecoveryCodesCommand, IReadOnlyList<string>>
{
    public async Task<IReadOnlyList<string>> Handle(RegenerateMyRecoveryCodesCommand request, CancellationToken cancellationToken)
    {
        var user = await MyAccount.LoadAsync(unitOfWork, currentUserService, cancellationToken);
        if (!user.TwoFactorEnabled) throw new InvalidOperationException("Önce iki adımlı doğrulamayı açın.");
        if (!TwoFactorSetup.VerifyCode(user, request.Code)) throw new InvalidOperationException("Kod hatalı, süresi geçmiş ya da az önce kullanılmış. Uygulamada yeni kodun çıkmasını bekleyip tekrar deneyin.");

        var (plain, stored) = RecoveryCodes.Generate();
        user.TwoFactorRecoveryCodes = stored;
        await unitOfWork.Repository<User>().ReplaceAsync(user, cancellationToken);
        await auditLogService.RecordAsync("TwoFactorRecoveryCodesRegenerated", nameof(User), user.Id, "Kurtarma kodları yenilendi.", user.Id, cancellationToken);
        return plain;
    }
}

/// <summary>Hesabım > iki adımlı doğrulamayı kapat (yalnızca isteğe bağlı rollerde). Şifre + güncel kod ister.</summary>
public sealed record DisableMyTwoFactorCommand(string Password, string Code) : IRequest<Unit>;

public sealed class DisableMyTwoFactorCommandHandler(
    IUnitOfWork unitOfWork,
    ICurrentUserService currentUserService,
    IPasswordHashingService passwordHashingService,
    IAuditLogService auditLogService) : IRequestHandler<DisableMyTwoFactorCommand, Unit>
{
    public async Task<Unit> Handle(DisableMyTwoFactorCommand request, CancellationToken cancellationToken)
    {
        var user = await MyAccount.LoadAsync(unitOfWork, currentUserService, cancellationToken);
        if (TwoFactorPolicy.IsRequiredFor(user.Role)) throw new InvalidOperationException("Bu hesap için iki adımlı doğrulama zorunludur; kapatılamaz.");
        if (!user.TwoFactorEnabled) throw new InvalidOperationException("İki adımlı doğrulama zaten kapalı.");
        if (!passwordHashingService.VerifyPassword(request.Password ?? string.Empty, user.PasswordHash)) throw new InvalidOperationException("Şifre hatalı.");
        if (!TwoFactorSetup.VerifyCode(user, request.Code) && !RecoveryCodes.TryConsume(user, request.Code)) throw new InvalidOperationException("Kod hatalı, süresi geçmiş ya da az önce kullanılmış. Uygulamada yeni kodun çıkmasını bekleyip tekrar deneyin.");

        user.TwoFactorEnabled = false;
        user.TwoFactorSecret = null;
        user.TwoFactorLastStep = null;
        user.TwoFactorRecoveryCodes = null;
        await unitOfWork.Repository<User>().ReplaceAsync(user, cancellationToken);
        await auditLogService.RecordAsync("TwoFactorDisabled", nameof(User), user.Id, "İki adımlı doğrulama kapatıldı.", user.Id, cancellationToken);
        return Unit.Value;
    }
}

internal static class MyAccount
{
    public static async Task<User> LoadAsync(IUnitOfWork unitOfWork, ICurrentUserService currentUserService, CancellationToken cancellationToken)
    {
        var userId = currentUserService.UserId;
        if (string.IsNullOrEmpty(userId) || userId.StartsWith("qr:", StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("Oturum bulunamadı.");
        }
        return await unitOfWork.Repository<User>().FirstOrDefaultAsync(u => u.Id == userId && u.IsActive, cancellationToken)
               ?? throw new UnauthorizedAccessException("Oturum bulunamadı.");
    }
}

// ---------------------------------------------------------------- Platform yöneticisi

/// <summary>SuperAdmin: kullanıcının iki adımlı doğrulamasını sıfırlar (telefon kaybı). Zorunlu rollerde sonraki girişte yeniden kurulur.</summary>
public sealed record ResetUserTwoFactorCommand(string UserId) : IRequest<Unit>;

public sealed class ResetUserTwoFactorCommandHandler(
    IUnitOfWork unitOfWork,
    ICurrentUserService currentUserService,
    IAuditLogService auditLogService) : IRequestHandler<ResetUserTwoFactorCommand, Unit>
{
    public async Task<Unit> Handle(ResetUserTwoFactorCommand request, CancellationToken cancellationToken)
    {
        if (!currentUserService.IsInRole(nameof(UserRole.SuperAdmin)))
        {
            throw new UnauthorizedAccessException("İki adımlı doğrulamayı yalnızca platform yöneticisi sıfırlayabilir.");
        }

        var repository = unitOfWork.Repository<User>();
        var user = await repository.FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken)
                   ?? throw new InvalidOperationException("Kullanıcı bulunamadı.");

        user.TwoFactorSecret = null;
        user.TwoFactorEnabled = false;
        user.TwoFactorLastStep = null;
        user.TwoFactorRecoveryCodes = null;
        await repository.ReplaceAsync(user, cancellationToken);

        await auditLogService.RecordAsync("TwoFactorReset", nameof(User), user.Id,
            $"İki adımlı doğrulama sıfırlandı: {user.Email}.", currentUserService.UserId, cancellationToken);
        return Unit.Value;
    }
}
