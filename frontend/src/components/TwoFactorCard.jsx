import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { authApi } from '../api/auth.js';
import { ApiError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import RecoveryCodesView from './RecoveryCodesView.jsx';

/**
 * İki adımlı doğrulama (Google Authenticator) adımı. Şifre doğrulandıktan sonra gösterilir.
 * - Kurulum gerekiyorsa: QR kodu ve elle girilebilecek anahtar gösterilir, ilk kodla kurulum onaylanır.
 * - Kuruluysa: uygulamadaki 6 haneli kod istenir; telefon kaybında kurtarma kodu da girilebilir.
 * - İlk kurulumdan sonra kurtarma kodları bir kez gösterilir; kullanıcı kaydettiğini onaylayınca girilir.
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
  const [useRecovery, setUseRecovery] = useState(false);
  const [recovery, setRecovery] = useState(null); // { codes, finish }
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

  const normalizedCode = useRecovery ? code.toUpperCase().replace(/[^A-Z0-9]/g, '') : code.replace(/\s/g, '');
  const isCodeComplete = useRecovery ? normalizedCode.length === 10 : /^\d{6}$/.test(normalizedCode);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isCodeComplete) {
      setError(useRecovery ? 'Kurtarma kodunu eksiksiz girin (ör. ABCDE-12345).' : 'Uygulamadaki 6 haneli kodu girin.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const submitted = useRecovery ? `${normalizedCode.slice(0, 5)}-${normalizedCode.slice(5)}` : normalizedCode;
      const result = await completeTwoFactor(challenge.ticket, submitted);
      if (result.recoveryCodes?.length) {
        setRecovery({ codes: result.recoveryCodes, finish: result.finish });
        return;
      }
      onSuccess(await result.finish());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Kod doğrulanamadı. Lütfen tekrar deneyin.');
      setCode('');
      setIsSubmitting(false);
      inputRef.current?.focus();
    }
  };

  if (recovery) {
    return (
      <div className="login-form-card">
        <header className="login-form-card__header">
          <span>İki adımlı doğrulama kuruldu</span>
          <h2>Kurtarma kodlarınız</h2>
        </header>
        <RecoveryCodesView
          codes={recovery.codes}
          doneLabel="Kaydettim, panele geç"
          onDone={async () => onSuccess(await recovery.finish())}
        />
      </div>
    );
  }

  return (
    <div className="login-form-card">
      <header className="login-form-card__header">
        <span>İki adımlı doğrulama</span>
        <h2>{challenge.setupRequired ? 'Google Authenticator kurulumu' : 'Doğrulama kodu'}</h2>
        <p>
          {challenge.setupRequired
            ? 'Bu hesap için iki adımlı doğrulama zorunludur. Telefonunuzdaki Google Authenticator (veya Microsoft Authenticator) uygulamasıyla aşağıdaki QR kodunu okutun, ardından uygulamanın gösterdiği 6 haneli kodu girin.'
            : useRecovery
              ? 'Telefonunuza ulaşamıyorsanız kurulumda kaydettiğiniz kurtarma kodlarından birini girin. Her kod yalnızca bir kez kullanılır.'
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
          <label htmlFor="twoFactorCode">{useRecovery ? 'Kurtarma kodu' : '6 haneli kod'}</label>
          <input
            ref={inputRef}
            id="twoFactorCode"
            type="text"
            inputMode={useRecovery ? 'text' : 'numeric'}
            autoComplete="one-time-code"
            maxLength={useRecovery ? 11 : 7}
            placeholder={useRecovery ? 'ABCDE-12345' : '123 456'}
            value={code}
            onChange={(event) => setCode(useRecovery ? event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') : event.target.value.replace(/[^\d\s]/g, ''))}
            disabled={isSubmitting || (challenge.setupRequired && !setup)}
            style={{ letterSpacing: 4, fontSize: 20, textAlign: 'center' }}
          />
        </div>

        <button className="login-submit" type="submit" disabled={isSubmitting || !isCodeComplete}>
          {isSubmitting ? (
            <>
              <span className="login-submit__spinner" />
              <span>Doğrulanıyor…</span>
            </>
          ) : (
            <span>{challenge.setupRequired ? 'Kurulumu tamamla ve giriş yap' : 'Doğrula ve giriş yap'}</span>
          )}
        </button>

        {!challenge.setupRequired && (
          <button
            type="button"
            className="login-forgot-password"
            onClick={() => {
              setUseRecovery((value) => !value);
              setCode('');
              setError('');
              setTimeout(() => inputRef.current?.focus(), 0);
            }}
            style={{ marginTop: 12, background: 'none', border: 0, cursor: 'pointer' }}
          >
            {useRecovery ? 'Authenticator kodu gir' : 'Telefonum yanımda değil: kurtarma kodu kullan'}
          </button>
        )}
        <button type="button" className="login-forgot-password" onClick={onCancel} style={{ marginTop: 8, background: 'none', border: 0, cursor: 'pointer' }}>
          Geri dön
        </button>
      </form>

      <p className="login-support">
        Telefonunuzu ve kurtarma kodlarınızı kaybettiyseniz platform yöneticisinden iki adımlı doğrulamanızı sıfırlamasını isteyin.
      </p>
    </div>
  );
}
