import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import Logo from "@/components/Logo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { ScanDisc } from "@/components/ScanArt";
import { Alert, Button, Field } from "@/components/ui";
import { useAuth, useAuthError } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useDocumentTitle } from "@/lib/hooks";
import { passwordStrength } from "@/lib/format";

const GoogleMark = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3A12 12 0 1 1 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7A20 20 0 1 0 44 24c0-1.2-.1-2.3-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8A12 12 0 0 1 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7A20 20 0 0 0 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0 1 12.7 28l-6.5 5A20 20 0 0 0 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
  </svg>
);

export default function Auth({ signup = false }) {
  const { t } = useI18n();
  const { signIn, signUp, signInWithGoogle, resetPassword, misconfigured } = useAuth();
  const authError = useAuthError();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const mountedAt = useRef(Date.now());
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  useDocumentTitle(signup ? t("auth.createAccount") : t("auth.signIn"));

  const strength = passwordStrength(password);

  async function run(fn) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await fn();
      navigate("/app", { replace: true });
    } catch (err) {
      setError(authError(err));
      setBusy(false);
    }
  }

  const submit = (e) => {
    e.preventDefault();
    // Bot protection: reject honeypot fills or instant automated submissions.
    if (honeypot.trim() || Date.now() - mountedAt.current < 600) return;

    const cleanEmail = email.trim();
    if (signup && name.trim().length < 2) {
      return setError(t("auth.namePh"));
    }
    if (!cleanEmail) {
      return setError(t("auth.enterEmail"));
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return setError(t("auth.err.email"));
    }
    if (signup ? password.length < 8 : !password) {
      return setError(signup ? t("auth.err.weak") : t("auth.err.invalid"));
    }
    run(() => (signup ? signUp(name.trim(), cleanEmail, password) : signIn(cleanEmail, password)));
  };

  async function forgot() {
    setError(null);
    setNotice(null);
    if (!email.trim()) return setError(t("auth.enterEmail"));
    try {
      await resetPassword(email);
      setNotice(t("auth.resetSent"));
    } catch (err) {
      setError(authError(err));
    }
  }

  return (
    <div className="auth">
      <aside className="auth__side">
        <Logo inverted />
        <div className="auth__art">
          <div className="auth__disc auth__disc--1"><ScanDisc kind="ct" /></div>
          <div className="auth__disc auth__disc--2"><ScanDisc kind="mri" /></div>
          <div className="auth__disc auth__disc--3"><ScanDisc kind="fused" /></div>
        </div>
        <div>
          <h2>{t("auth.side.title")}</h2>
          <p>{t("auth.side.text")}</p>
          <ul>
            {["b1", "b2", "b3"].map((b) => (
              <li key={b}><span><Check size={14} /></span>{t(`auth.side.${b}`)}</li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="auth__main">
        <div className="auth__tools"><LanguageSwitcher /><ThemeToggle /></div>
        <form className="card auth__card rise" onSubmit={submit} noValidate>
          <div className="auth__mobile-logo"><Logo /></div>
          <h1>{signup ? t("auth.signUpTitle") : t("auth.signInTitle")}</h1>
          <p className="auth__sub">{signup ? t("auth.signUpSub") : t("auth.signInSub")}</p>

          {misconfigured && <Alert tone="warn">{t("auth.misconfigured")}</Alert>}
          {error && <Alert tone="err" onClose={() => setError(null)}>{error}</Alert>}
          {notice && <Alert tone="ok" onClose={() => setNotice(null)}>{notice}</Alert>}

          <button type="button" className="btn btn--block" disabled={busy} onClick={() => run(signInWithGoogle)}>
            <GoogleMark /> {t("auth.google")}
          </button>
          <div className="divider"><span>{t("auth.or")}</span></div>

          {signup && (
            <Field label={t("auth.name")} htmlFor="name">
              <div className="input"><UserRound /><input id="name" autoComplete="name" required minLength={2} value={name} placeholder={t("auth.namePh")} onChange={(e) => setName(e.target.value)} /></div>
            </Field>
          )}
          <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", opacity: 0, pointerEvents: "none" }}>
            <label htmlFor="company-website">Website</label>
            <input id="company-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
          </div>
          <Field label={t("auth.email")} htmlFor="email">
            <div className="input"><Mail /><input id="email" type="email" autoComplete="email" required value={email} placeholder={t("auth.emailPh")} onChange={(e) => setEmail(e.target.value)} /></div>
          </Field>
          <Field label={t("auth.password")} htmlFor="password">
            <div className="input">
              <LockKeyhole />
              <input id="password" type={show ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} required minLength={signup ? 8 : undefined} value={password} placeholder={t("auth.passwordPh")} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? t("auth.hidePw") : t("auth.showPw")}>
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {signup && password && (
              <div className="strength" aria-live="polite">
                <div className="strength__bars">{[1, 2, 3].map((n) => <i key={n} className={n <= strength ? `on s${strength}` : ""} />)}</div>
                <span>{t(["", "auth.strength.weak", "auth.strength.fair", "auth.strength.strong"][strength])}</span>
              </div>
            )}
          </Field>
          {!signup && (
            <button type="button" className="auth__forgot" onClick={forgot}>{t("auth.forgot")}</button>
          )}

          <Button type="submit" variant="primary" size="lg" block loading={busy}>
            {signup ? t("auth.createAccount") : t("auth.signIn")} <ArrowRight />
          </Button>

          <p className="auth__switch">
            {signup ? t("auth.haveAccount") : t("auth.noAccount")}{" "}
            <Link to={signup ? "/login" : "/signup"}>{signup ? t("auth.signIn") : t("auth.createAccount")}</Link>
          </p>
        </form>
      </main>
    </div>
  );
}
