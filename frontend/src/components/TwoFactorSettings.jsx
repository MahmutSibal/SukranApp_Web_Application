import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { profileApi } from '../api/profile.js';
import { ApiError } from '../api/client.js';
import RecoveryCodesView from './RecoveryCodesView.jsx';

/**
 * Hesabım > İki adımlı doğrulama (Google Authenticator).
 * - Kapalıysa (isteğe bağlı rol): Etkinleştir → QR + ilk kod → kurtarma kodları.
 * - Açıksa: kalan kurtarma kodu sayısı, kodları yenile, (zorunlu değilse) kapat.
 * Rol için kullanılamıyorsa hiçbir şey göstermez.
 */
export default function TwoFactorSettings({ Card }) {
  const [status, setStatus] = useState(null);
  const [mode, setMode] = useState('idle'); // idle | setup | codes | regenerate | disable
  const [setup, setSetup] = useState(null);
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [codes, setCodes] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => profileApi.getTwoFactor().then(setStatus).catch(() => setStatus(null)), []);

  useEffect(() => {
    load();
  }, [load]);

  if (!status?.available) return null;

  const reset = () => {
    setMode('idle');
    setCode('');
    setPassword('');
    setError('');
    setSetup(null);
    setQr('');
  };

  const run = async (action) => {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'İşlem tamamlanamadı.');
    } finally {
      setBusy(false);
    }
  };

  const startSetup = () =>
    run(async () => {
      const result = await profileApi.startTwoFactorSetup();
      setSetup(result);
      setQr(await QRCode.toDataURL(result.otpAuthUri, { width: 200, margin: 1 }));
      setMode('setup');
    });

  const confirmSetup = (event) => {
    event.preventDefault();
    run(async () => {
      const result = await profileApi.enableTwoFactor(code.replace(/\s/g, ''));
      setCodes(result.recoveryCodes);
      setMode('codes');
      setCode('');
    });
  };

  const regenerate = (event) => {
    event.preventDefault();
    run(async () => {
      const result = await profileApi.regenerateRecoveryCodes(code.replace(/\s/g, ''));
      setCodes(result.recoveryCodes);
      setMode('codes');
      setCode('');
    });
  };

  const disable = (event) => {
    event.preventDefault();
    run(async () => {
      await profileApi.disableTwoFactor(password, code.trim());
      reset();
      await load();
    });
  };

  const input = 'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-emerald-700';
  const primary = 'px-4 py-2 rounded-lg bg-emerald-800 text-white text-sm font-semibold disabled:opacity-40';
  const secondary = 'px-4 py-2 rounded-lg border border-neutral-300 text-sm';

  return (
    <Card
      icon="phonelink_lock"
      title="İki adımlı doğrulama"
      subtitle={status.required
        ? 'Bu hesap türü için zorunludur: girişte şifreye ek olarak Google Authenticator kodu istenir.'
        : 'İsteğe bağlı: açarsanız girişte şifreye ek olarak Google Authenticator kodu istenir.'}
    >
      {error && <p className="mb-3 text-sm text-red-700">{error}</p>}

      {mode === 'codes' && codes ? (
        <RecoveryCodesView codes={codes} doneLabel="Tamam" onDone={() => { setCodes(null); reset(); load(); }} />
      ) : mode === 'setup' && setup ? (
        <form onSubmit={confirmSetup} className="flex flex-col gap-3">
          <p className="text-sm text-neutral-600">Google Authenticator (veya Microsoft Authenticator) ile QR kodunu okutun, ardından uygulamadaki 6 haneli kodu girin.</p>
          {qr && <img src={qr} alt="Google Authenticator QR kodu" width={200} height={200} className="self-center rounded-lg" />}
          <p className="text-xs text-neutral-500 text-center">
            QR okutamıyorsanız anahtar: <code className="select-all tracking-wider">{setup.secret.replace(/(.{4})/g, '$1 ').trim()}</code>
          </p>
          <input className={input} inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="6 haneli kod"
            value={code} onChange={(event) => setCode(event.target.value.replace(/[^\d\s]/g, ''))} />
          <div className="flex gap-2">
            <button type="submit" className={primary} disabled={busy || code.replace(/\s/g, '').length !== 6}>Etkinleştir</button>
            <button type="button" className={secondary} onClick={reset}>Vazgeç</button>
          </div>
        </form>
      ) : mode === 'regenerate' ? (
        <form onSubmit={regenerate} className="flex flex-col gap-3">
          <p className="text-sm text-neutral-600">Yeni kodlar üretilince eski kurtarma kodlarınızın hepsi geçersiz olur. Onaylamak için uygulamadaki güncel kodu girin.</p>
          <input className={input} inputMode="numeric" maxLength={7} placeholder="6 haneli kod"
            value={code} onChange={(event) => setCode(event.target.value.replace(/[^\d\s]/g, ''))} />
          <div className="flex gap-2">
            <button type="submit" className={primary} disabled={busy || code.replace(/\s/g, '').length !== 6}>Yeni kodlar üret</button>
            <button type="button" className={secondary} onClick={reset}>Vazgeç</button>
          </div>
        </form>
      ) : mode === 'disable' ? (
        <form onSubmit={disable} className="flex flex-col gap-3">
          <p className="text-sm text-neutral-600">Kapatırsanız girişte yalnızca şifreniz istenir. Onaylamak için şifrenizi ve uygulamadaki kodu (ya da bir kurtarma kodunu) girin.</p>
          <input className={input} type="password" autoComplete="current-password" placeholder="Şifreniz" value={password} onChange={(event) => setPassword(event.target.value)} />
          <input className={input} placeholder="6 haneli kod ya da kurtarma kodu" value={code} onChange={(event) => setCode(event.target.value)} />
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-lg bg-red-700 text-white text-sm font-semibold disabled:opacity-40" disabled={busy || !password || !code.trim()}>Kapat</button>
            <button type="button" className={secondary} onClick={reset}>Vazgeç</button>
          </div>
        </form>
      ) : status.enabled ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-emerald-800 flex items-center gap-1">
            <span className="material-symbols-outlined text-[18px]">verified_user</span>
            Açık. Kalan kurtarma kodu: <strong>{status.recoveryCodesLeft}</strong>
          </p>
          {status.recoveryCodesLeft <= 3 && (
            <p className="text-sm text-amber-800">Kurtarma kodlarınız azaldı; yenilerini üretmeniz önerilir.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} onClick={() => setMode('regenerate')}>Kurtarma kodlarını yenile</button>
            {!status.required && (
              <button type="button" className="px-4 py-2 rounded-lg border border-red-300 text-red-700 text-sm" onClick={() => setMode('disable')}>Kapat</button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-neutral-600">
            Şifreniz ele geçirilse bile telefonunuz olmadan hesabınıza girilemez. Kurulum bir dakika sürer;
            telefonunuza ücretsiz Google Authenticator uygulamasını yüklemeniz yeterli.
          </p>
          <button type="button" className={`${primary} self-start`} onClick={startSetup} disabled={busy}>Etkinleştir</button>
        </div>
      )}
    </Card>
  );
}
