import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, homePathForRole } from '../../context/AuthContext.jsx';
import { authApi } from '../../api/auth.js';
import { ApiError } from '../../api/client.js';
import { EMAIL_PATTERN, loginErrorMessage } from './loginErrors.js';
import HumanVerification from '../../components/HumanVerification.jsx';
import TwoFactorCard from '../../components/TwoFactorCard.jsx';
import { useSiteDesign } from '../../siteDesign/context.js';
import SmartLink from '../../siteDesign/SmartLink.jsx';
import './Login.css';
import { useTx } from '../../i18n/useTx.js';
import LanguageToggle from '../../i18n/LanguageToggle.jsx';

const SLOW_LOGIN_MS = 6000;

export default function Login({ recovery = false, resetPassword = false }) {
  const tx = useTx();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { design } = useSiteDesign();
  const content = design.auth?.login ?? {};
  const brandName = design.site?.name || 'Şükran App';
  const brandLogo = design.site?.logo || '/sukranapp.webp?v=3';
  const overlay = Math.max(40, Math.min(100, Number(content.overlayOpacity ?? 100))) / 100;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [isLoginSuccessful, setIsLoginSuccessful] = useState(false);

  const [isSlow, setIsSlow] = useState(false);
  // State güncellemesi bir sonraki çizime kadar gecikir; Enter'a ya da düğmeye çok hızlı
  // art arda basılırsa ikinci istek de giderdi. Ref anında değişir, çift gönderimi keser.
  const submittingRef = useRef(false);
  // Robot doğrulaması: { required, token }. Kapalıysa required=false.
  const [captcha, setCaptcha] = useState({ required: false, token: '' });
  const captchaRef = useRef(null);
  // Developer hesabı: şifre doğrulandıktan sonra Google Authenticator adımı { ticket, setupRequired }.
  const [twoFactor, setTwoFactor] = useState(null);
  const slowTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(slowTimerRef.current), []);

  const isBusy = isSubmitting || isLoginSuccessful;
  // Eski hesapların şifresi kısa olabilir; uzunluk kuralı yalnızca kayıtta uygulanır.
  const isFormValid = email.trim().length > 0 && password.length > 0;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current || isLoginSuccessful) return;

    const normalizedEmail = email.trim().toLowerCase();
    setFormError('');

    if (!normalizedEmail) {
      setFormError(tx("Lütfen e-posta adresinizi girin."));
      return;
    }

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setFormError(tx("Lütfen geçerli bir e-posta adresi girin (ör. isim@ornek.com)."));
      return;
    }

    if (!password) {
      setFormError(tx("Lütfen şifrenizi girin."));
      return;
    }

    if (captcha.required && !captcha.token) {
      setFormError(tx("Lütfen robot doğrulamasının tamamlanmasını bekleyin."));
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setIsSlow(false);
    clearTimeout(slowTimerRef.current);
    slowTimerRef.current = setTimeout(() => setIsSlow(true), SLOW_LOGIN_MS);

    try {
      const result = await login(normalizedEmail, password, captcha.token);
      if (result?.twoFactor) {
        submittingRef.current = false;
        setTwoFactor(result.twoFactor);
        return;
      }
      const profile = result;
      // Başarılıysa düğme kilitli kalır: yönlendirme bitene kadar tekrar basılamaz.
      setIsLoginSuccessful(true);
      const redirectTo = location.state?.from?.pathname ?? homePathForRole(profile.role);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      submittingRef.current = false;
      setFormError(loginErrorMessage(error));
      // Jeton tek kullanımlık: bir sonraki deneme için yenilenir.
      captchaRef.current?.reset();
    } finally {
      clearTimeout(slowTimerRef.current);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-showcase" data-design-id="auth:login" data-design-label="Giriş tanıtım alanı">
        <img
          className="login-showcase__background"
          src={content.showcaseImage || '/images/giris-restoran.jpg'}
          alt=""
          aria-hidden="true"
        />

        <div className="login-showcase__overlay" style={{ opacity: overlay }} />

        <div className="login-showcase__content">
          <div className="login-showcase__top">
            <Link className="login-brand" to="/" aria-label={`${brandName} ${tx('ana sayfa')}`}>
              <img src={brandLogo} alt={brandName} />
              <span>{brandName}</span>
            </Link>

            {content.badge && <span className="login-showcase__badge">{content.badge}</span>}
          </div>

          <div className="login-showcase__main">
            {content.eyebrow && <div className="login-showcase__eyebrow">{content.eyebrow}</div>}

            <h1>
              {content.title}
              {content.titleAccent && <span>{content.titleAccent}</span>}
            </h1>

            {content.description && <p className="login-showcase__description">{content.description}</p>}

            <div className="login-features">
              {(content.features ?? []).filter((feature) => feature?.text).map((feature, index) => (
                <div className="login-feature" key={`${index}-${feature.text}`}>
                  <span className="login-feature__icon">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      {feature.icon}
                    </span>
                  </span>

                  <span>{feature.text}</span>
                </div>
              ))}
            </div>

            {content.showStatus !== false && content.statusText && (
              <div className="login-system-status">
                <span className="login-system-status__indicator" />
                <span>{content.statusText}</span>
              </div>
            )}
          </div>

          <p className="login-showcase__footer">
            © {new Date().getFullYear()} {brandName}. {tx("Tüm hakları saklıdır.")}
          </p>
        </div>
      </section>

      <section className="login-form-section">
        <Link className="login-home-link" to="/">
          <span className="material-symbols-outlined" aria-hidden="true">
            arrow_back
          </span>
          <span>{content.homeLabel || tx("Ana sayfaya dön")}</span>
        </Link>
        <LanguageToggle className="language-toggle--corner" />

        <div className="login-form-wrapper">
          <div className="login-mobile-brand">
            <Link className="login-brand" to="/">
              <img src={brandLogo} alt={brandName} />
              <span>{brandName}</span>
            </Link>
          </div>

          {resetPassword ? (
  <ResetPasswordCard />
) : recovery ? (
  <PasswordRecoveryCard />
) : twoFactor ? (
  <TwoFactorCard
    challenge={twoFactor}
    onSuccess={(profile) => navigate(location.state?.from?.pathname ?? homePathForRole(profile.role), { replace: true })}
    onCancel={() => {
      setTwoFactor(null);
      setPassword('');
      captchaRef.current?.reset();
    }}
  />
) : (
  <div className="login-form-card">
            <header className="login-form-card__header" data-design-id="auth:login:form" data-design-label="Giriş formu başlığı">
              {content.formEyebrow && <span>{content.formEyebrow}</span>}

              <h2>{content.formTitle}</h2>

              {content.formSubtitle && <p>{content.formSubtitle}</p>}

              <div className="login-form-card__register">
                <span>{content.registerPrompt}</span>
                <Link to="/kayit-ol">{content.registerLabel || tx("Kayıt ol")}</Link>
              </div>
            </header>

            {formError && (
              <div
                className="login-alert login-alert--error"
                role="alert"
              >
                <span
                  className="material-symbols-outlined"
                  aria-hidden="true"
                >
                  error
                </span>
                <span>{formError}</span>
              </div>
            )}

            {isLoginSuccessful && (
              <div
                className="login-alert login-alert--success"
                role="status"
              >
                <span
                  className="material-symbols-outlined"
                  aria-hidden="true"
                >
                  check_circle
                </span>

                <span>{tx("Giriş doğrulandı. Yönlendiriliyorsunuz…")}</span>
              </div>
            )}

            <form
              className="login-form"
              onSubmit={handleSubmit}
              noValidate
              aria-busy={isBusy}
              autoComplete="off"
            >
              <div className="login-field">
                <label htmlFor="loginEmail">
                  {tx("E-posta adresi")}
                </label>

                <div className="login-input">
                  <span
                    className="login-input__icon material-symbols-outlined"
                    aria-hidden="true"
                  >
                    mail
                  </span>

                  <input
                    id="loginEmail"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setFormError('');
                      setIsLoginSuccessful(false);
                    }}
                    placeholder="isletme@sukran.app"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    inputMode="email"
                    readOnly={isBusy}
                    required
                  />
                </div>
              </div>

              <div className="login-field">
                <label htmlFor="loginPassword">
                  {tx("Şifre")}
                </label>

                <div className="login-input login-input--password">
                  <span
                    className="login-input__icon material-symbols-outlined"
                    aria-hidden="true"
                  >
                    lock
                  </span>

                  <input
                    id="loginPassword"
                    name="password"
                    type={isPasswordVisible ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setFormError('');
                      setIsLoginSuccessful(false);
                    }}
                    placeholder="••••••••"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    readOnly={isBusy}
                    required
                  />

                  <button
                    type="button"
                    className="login-password-toggle"
                    onClick={() =>
                      setIsPasswordVisible((current) => !current)
                    }
                    aria-label={
                      isPasswordVisible
                        ? tx("Şifreyi gizle")
                        : tx("Şifreyi göster")
                    }
                    aria-pressed={isPasswordVisible}
                  >
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      {isPasswordVisible
                        ? 'visibility_off'
                        : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="login-form__options">
                <label className="login-remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) =>
                      setRememberMe(event.target.checked)
                    }
                  />

                  <span>{tx("Beni hatırla")}</span>
                </label>

                <Link
                  className="login-forgot-password"
                  to="/sifremi-unuttum"
                >
                  {tx("Şifremi unuttum")}
                </Link>
              </div>

              <HumanVerification ref={captchaRef} onChange={setCaptcha} />

              <button
                className="login-submit"
                type="submit"
                disabled={!isFormValid || isBusy || (captcha.required && !captcha.token)}
                aria-live="polite"
              >
                {isLoginSuccessful ? (
                  <>
                    <span className="login-submit__spinner" />
                    <span>{tx("Giriş başarılı, yönlendiriliyor…")}</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <span className="login-submit__spinner" />
                    <span>{tx("Giriş yapılıyor…")}</span>
                  </>
                ) : (
                  <>
                    <span>{tx("Giriş yap")}</span>

                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </>
                )}
              </button>

              {isSlow && (
                <p className="login-slow-note" role="status">
                  {tx("Sunucu yanıtı biraz gecikiyor, lütfen bekleyin. Tekrar basmanıza gerek yok.")}
                </p>
              )}
            </form>

            <div className="login-role-info">
              <span
                className="material-symbols-outlined"
                aria-hidden="true"
              >
                shield
              </span>

              <p>{content.roleHint}</p>
            </div>

                        <p className="login-support">
              {content.supportText}
              <SmartLink link={content.supportLink || '/iletisim'}>{content.supportLabel}</SmartLink>
            </p>
          </div>
          )}

          <div className="login-secure-note">
            <span
              className="material-symbols-outlined"
              aria-hidden="true"
            >
              lock_person
            </span>

            <span>{content.secureNote}</span>
          </div>

          <p className="login-mobile-copyright">
            © {new Date().getFullYear()} {brandName}. {tx("Tüm hakları saklıdır.")}
          </p>
        </div>
      </section>
        </main>
  );
}

function PasswordRecoveryCard() {
  const tx = useTx();
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSending(true);
    try {
      await authApi.forgotPassword(email.trim());
      // Hesap olsun olmasın aynı mesaj: kayıtlı e-postalar bu ekrandan öğrenilemesin.
      setNotice(
        tx("Bu e-posta adresiyle kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderdik.") + ' ' +
          tx("Bağlantı 30 dakika geçerlidir; gelen kutunuzda yoksa spam klasörüne bakın."),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tx("İstek gönderilemedi. Lütfen tekrar deneyin."));
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="login-form-card">
      <header className="login-form-card__header">
        <h1>{tx("Şifremi Unuttum")}</h1>
        <p>{tx("Hesabınıza kayıtlı e-posta adresini girin; size şifre sıfırlama bağlantısı gönderelim.")}</p>
      </header>

      {error && (
        <div className="login-alert login-alert--error" role="alert">
          <span className="material-symbols-outlined" aria-hidden="true">error</span>
          <span>{error}</span>
        </div>
      )}

      <form className="login-form" onSubmit={handleSubmit} autoComplete="off">
        <div className="login-field">
          <label htmlFor="businessRecoveryEmail">{tx("E-posta adresi")}</label>
          <div className="login-input">
            <span className="login-input__icon material-symbols-outlined" aria-hidden="true">mail</span>
            <input
              id="businessRecoveryEmail"
              name="email"
              type="email"
              autoComplete="off"
              placeholder="ornek@isletme.com"
              required
              value={email}
              onChange={(e) => { setEmail(e.target.value); setNotice(''); setError(''); }}
            />
          </div>
        </div>

        <button type="submit" className="login-submit" disabled={isSending || !email.trim()}>
          {isSending ? tx("Gönderiliyor...") : tx("Sıfırlama Bağlantısı Gönder")}
        </button>
      </form>

      {notice && (
        <div className="login-alert login-alert--success" role="status">
          <span className="material-symbols-outlined" aria-hidden="true">mark_email_read</span>
          <span>{notice}</span>
        </div>
      )}

      <p className="login-support">
        <Link to="/giris-yap">{tx("← Giriş ekranına dön")}</Link>
      </p>
    </div>
  );
}

function ResetPasswordCard() {
  const tx = useTx();
  const navigate = useNavigate();
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '');
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (password.length < 8) {
      setError(tx("Yeni şifre en az 8 karakter olmalı."));
      return;
    }
    if (password !== passwordAgain) {
      setError(tx("Şifreler aynı değil."));
      return;
    }
    setIsSaving(true);
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
      window.setTimeout(() => navigate('/giris-yap', { replace: true }), 2500);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tx("Şifre değiştirilemedi. Lütfen tekrar deneyin."));
    } finally {
      setIsSaving(false);
    }
  }

  if (!token) {
    return (
      <div className="login-form-card">
        <header className="login-form-card__header">
          <h1>{tx("Bağlantı geçersiz")}</h1>
          <p>{tx("Şifre sıfırlama bağlantısı eksik. E-postadaki bağlantıyı yeniden açın ya da yeni bağlantı isteyin.")}</p>
        </header>
        <p className="login-support"><Link to="/sifremi-unuttum">{tx("Yeni bağlantı iste")}</Link></p>
      </div>
    );
  }

  return (
    <div className="login-form-card">
      <header className="login-form-card__header">
        <h1>{tx("Yeni Şifre Belirleyin")}</h1>
        <p>{tx("Yeni şifreniz en az 8 karakter olmalı. Şifre değişince diğer cihazlardaki oturumlar kapanır.")}</p>
      </header>

      {error && (
        <div className="login-alert login-alert--error" role="alert">
          <span className="material-symbols-outlined" aria-hidden="true">error</span>
          <span>{error}</span>
        </div>
      )}

      {done ? (
        <div className="login-alert login-alert--success" role="status">
          <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
          <span>{tx("Şifreniz değiştirildi. Giriş ekranına yönlendiriliyorsunuz…")}</span>
        </div>
      ) : (
        <form className="login-form" onSubmit={handleSubmit} autoComplete="off">
          <div className="login-field">
            <label htmlFor="newPassword">{tx("Yeni şifre")}</label>
            <div className="login-input">
              <span className="login-input__icon material-symbols-outlined" aria-hidden="true">lock</span>
              <input id="newPassword" type="password" autoComplete="off" required minLength={8}
                value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          </div>
          <div className="login-field">
            <label htmlFor="newPasswordAgain">Yeni şifre (tekrar)</label>
            <div className="login-input">
              <span className="login-input__icon material-symbols-outlined" aria-hidden="true">lock</span>
              <input id="newPasswordAgain" type="password" autoComplete="off" required minLength={8}
                value={passwordAgain} onChange={(e) => setPasswordAgain(e.target.value)} />
            </div>
          </div>
          <button type="submit" className="login-submit" disabled={isSaving}>
            {isSaving ? 'Kaydediliyor...' : tx("Şifremi Değiştir")}
          </button>
        </form>
      )}

      <p className="login-support">
        <Link to="/giris-yap">{tx("← Giriş ekranına dön")}</Link>
      </p>
    </div>
  );
}
