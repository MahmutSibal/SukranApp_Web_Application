import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { authApi } from '../api/auth.js';
import { ApiError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * İki adımlı doğrulama (Google Authenticator) adımı. Şifre doğrulandıktan sonra gösterilir.
 * - Kurulum gerekiyorsa: QR kodu ve elle girilebilecek anahtar gösterilir, ilk kodla kurulum onaylanır.
 * - Kuruluysa: yalnızca uygulamadaki 6 haneli kod istenir.
 * Bilet 5 dakika geçerlidir; süre dolarsa kullanıcı yeniden giriş yapar.
 */
export default function TwoFactorCard({ challenge, onSuccess, onCancel }) {
  const { completeTwoFactor } = useAuth();
  const [setup, setSetup] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(challenge.setupRequired);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!challenge.setupRequired) {
      inputRef.current?.focus();
      return undefined;
    }

    let cancelled = false;
    authApi
      .setupTwoFactor(challenge.ticket)
      .then(async (result) => {
        if (cancelled) return;
        setSetup(result);
        setQrDataUrl(await QRCode.toDataURL(result.otpAuthUri, { width: 220, margin: 1 }));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Kurulum başlatılamadı. Lütfen yeniden giriş yapın.');
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
          setTimeout(() => inputRef.current?.focus(), 0);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [challenge]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const normalized = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(normalized)) {
      setError('Uygulamadaki 6 haneli kodu girin.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const profile = await completeTwoFactor(challenge.ticket, normalized);
      onSuccess(profile);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Kod doğrulanamadı. Lütfen tekrar deneyin.');
      setCode('');
      setIsSubmitting(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="login-form-card">
      <header className="login-form-card__header">
        <span>İki adımlı doğrulama</span>
        <h2>{challenge.setupRequired ? 'Google Authenticator kurulumu' : 'Doğrulama kodu'}</h2>
        <p>
          {challenge.setupRequired
            ? 'Bu hesap için iki adımlı doğrulama zorunludur. Telefonunuzdaki Google Authenticator (veya Microsoft Authenticator) uygulamasıyla aşağıdaki QR kodunu okutun, ardından uygulamanın gösterdiği 6 haneli kodu girin.'
            : 'Telefonunuzdaki Google Authenticator uygulamasında “Şükran App” için gösterilen 6 haneli kodu girin.'}
        </p>
      </header>

      {error && (
        <div className="login-alert login-alert--error" role="alert">
          <span className="material-symbols-outlined" aria-hidden="true">error</span>
          <span>{error}</span>
        </div>
      )}

      {challenge.setupRequired && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, margin: '8px 0 16px' }}>
          {isLoading && <p>QR kodu hazırlanıyor…</p>}
          {qrDataUrl && (
            <img src={qrDataUrl} alt="Google Authenticator QR kodu" width={220} height={220} style={{ borderRadius: 8, background: '#fff' }} />
          )}
          {setup && (
            <div style={{ textAlign: 'center', fontSize: 13, lineHeight: 1.5 }}>
              <div>QR okutamıyorsanız uygulamada “Kurulum anahtarı gir” seçip şunu yazın:</div>
              <code style={{ display: 'inline-block', marginTop: 4, padding: '4px 8px', borderRadius: 6, background: 'rgba(0,0,0,0.06)', letterSpacing: 1, wordBreak: 'break-all', userSelect: 'all' }}>
                {setup.secret.replace(/(.{4})/g, '$1 ').trim()}
              </code>
              <div style={{ marginTop: 4, opacity: 0.75 }}>Hesap: {setup.accountName} · Zaman tabanlı</div>
            </div>
          )}
        </div>
      )}

      <form className="login-form" onSubmit={handleSubmit} noValidate autoComplete="off">
        <div className="login-field">
          <label htmlFor="twoFactorCode">6 haneli kod</label>
          <input
            ref={inputRef}
            id="twoFactorCode"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={7}
            placeholder="123 456"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/[^\d\s]/g, ''))}
            disabled={isSubmitting || (challenge.setupRequired && !setup)}
            style={{ letterSpacing: 4, fontSize: 20, textAlign: 'center' }}
          />
        </div>

        <button className="login-submit" type="submit" disabled={isSubmitting || code.replace(/\s/g, '').length !== 6}>
          {isSubmitting ? (
            <>
              <span className="login-submit__spinner" />
              <span>Doğrulanıyor…</span>
            </>
          ) : (
            <span>{challenge.setupRequired ? 'Kurulumu tamamla ve giriş yap' : 'Doğrula ve giriş yap'}</span>
          )}
        </button>

        <button type="button" className="login-forgot-password" onClick={onCancel} style={{ marginTop: 12, background: 'none', border: 0, cursor: 'pointer' }}>
          Geri dön
        </button>
      </form>

      <p className="login-support">
        Telefonunuzu kaybettiyseniz platform yöneticisinden iki adımlı doğrulamanızı sıfırlamasını isteyin.
      </p>
    </div>
  );
}
