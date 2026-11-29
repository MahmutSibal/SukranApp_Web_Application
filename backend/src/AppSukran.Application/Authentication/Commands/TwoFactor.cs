using AppSukran.Application.Abstractions.Logging;
using AppSukran.Application.Abstractions.Persistence;
using AppSukran.Application.Abstractions.Security;
using AppSukran.Application.Common.Models;
using AppSukran.Application.Common.Security;
using AppSukran.Domain.Entities;
using AppSukran.Domain.Enums;
using MediatR;

namespace AppSukran.Application.Authentication.Commands;

// İki adımlı doğrulama (TOTP / Google Authenticator) — Developer rolü için ZORUNLU.
//
// Akış:
// 1. /auth/login şifreyi doğrular ama Developer'a oturum vermez; kısa ömürlü bir "bilet" döner
//    (TwoFactorRequiredException → controller 200 { twoFactorRequired, setupRequired, ticket }).
// 2a. Kurulum yoksa: /auth/2fa/setup bileti alır, anahtar üretir, QR adresi döner.
// 2b. /auth/2fa/verify bilet + 6 haneli kod: doğruysa (kurulumdaysa onaylayıp) oturum verilir.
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
    public static bool IsRequiredFor(UserRole role) => role == UserRole.Developer;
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

public sealed record TwoFactorSetupResponse(string Secret, string OtpAuthUri, string AccountName);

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

        // Etkin bir kurulumun anahtarı bilet ile değiştirilemez: yalnızca SuperAdmin sıfırlayabilir.
        if (user.TwoFactorEnabled)
        {
            throw new InvalidOperationException("İki adımlı doğrulama zaten kurulu. Telefonunuzu kaybettiyseniz yöneticiden sıfırlamasını isteyin.");
        }

        user.TwoFactorSecret = Totp.GenerateSecret();
        user.TwoFactorLastStep = null;
        await repository.ReplaceAsync(user, cancellationToken);

        return new TwoFactorSetupResponse(user.TwoFactorSecret, Totp.BuildOtpAuthUri(user.TwoFactorSecret, user.Email), user.Email);
    }
}

/// <summary>Bilet + 6 haneli kod: doğruysa oturum açar (kurulum aşamasındaysa kurulumu onaylar).</summary>
public sealed record VerifyTwoFactorCommand(string Ticket, string Code) : IRequest<TokenResponse>;

public sealed class VerifyTwoFactorCommandHandler(
    IUnitOfWork unitOfWork,
    ISecretProtectionService protector,
    ITokenService tokenService,
    IRefreshTokenService refreshTokenService,
    ILoginAttemptGuard loginAttemptGuard,
    ICurrentUserService currentUserService,
    IAuditLogService auditLogService) : IRequestHandler<VerifyTwoFactorCommand, TokenResponse>
{
    public async Task<TokenResponse> Handle(VerifyTwoFactorCommand request, CancellationToken cancellationToken)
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

        var step = Totp.Verify(user.TwoFactorSecret, request.Code, DateTimeOffset.UtcNow, user.TwoFactorLastStep);
        if (step is null)
        {
            loginAttemptGuard.RegisterFailure(guardKey, ip);
            throw new InvalidOperationException("Kod hatalı ya da süresi geçmiş. Uygulamadaki güncel kodu girin.");
        }

        loginAttemptGuard.Reset(guardKey, ip);
        var firstActivation = !user.TwoFactorEnabled;
        user.TwoFactorEnabled = true;
        user.TwoFactorLastStep = step;
        await repository.ReplaceAsync(user, cancellationToken);

        if (firstActivation)
        {
            await auditLogService.RecordAsync("TwoFactorEnabled", nameof(User), user.Id,
                "İki adımlı doğrulama kuruldu.", user.Id, cancellationToken);
        }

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
        return new TokenResponse(accessToken, refreshToken, stored.ExpiresAt);
    }
}

/// <summary>SuperAdmin: kullanıcının iki adımlı doğrulamasını sıfırlar (telefon kaybı). Bir sonraki girişte yeniden kurulur.</summary>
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
        await repository.ReplaceAsync(user, cancellationToken);

        await auditLogService.RecordAsync("TwoFactorReset", nameof(User), user.Id,
            $"İki adımlı doğrulama sıfırlandı: {user.Email}.", currentUserService.UserId, cancellationToken);
        return Unit.Value;
    }
}
