import { useState } from "react";
import { BadgeCheck, CalendarClock, KeyRound, Mail, Pencil, ShieldAlert, ShieldCheck, UserRound } from "lucide-react";
import { Alert, Badge, Button, Card, CardHead, Field, PageHeader } from "@/components/ui";
import { useAuth, useAuthError } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useToast } from "@/context/ToastContext";
import { displayNameOf, initialsOf } from "@/lib/format";
import { useDocumentTitle } from "@/lib/hooks";

export default function Profile() {
  const { t, language, languages, locale } = useI18n();
  const { user, updateName, resetPassword, devMode } = useAuth();
  const authError = useAuthError();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.displayName ?? "");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  useDocumentTitle(t("nav.profile"));

  async function save() {
    setError(null);
    setBusy(true);
    try {
      await updateName(name);
      setEditing(false);
      toast.success(t("prof.saved"));
    } catch (err) {
      setError(authError(err));
    } finally {
      setBusy(false);
    }
  }

  async function sendReset() {
    try {
      await resetPassword(user.email);
      toast.success(t("auth.resetSent"));
    } catch (err) {
      toast.error(authError(err));
    }
  }

  const lastSignIn = user?.lastSignIn ? new Date(user.lastSignIn).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : "—";

  return (
    <>
      <PageHeader title={t("prof.title")} text={t("prof.sub")} />
      {devMode && <Alert tone="warn">{t("prof.dev")}</Alert>}
      {error && <Alert tone="err" onClose={() => setError(null)}>{error}</Alert>}

      <Card className="profile-hero">
        <span className="avatar avatar--lg">{initialsOf(user)}</span>
        <div>
          <h3>{displayNameOf(user)}</h3>
          <p>{user?.email ?? "—"}</p>
          <Badge tone={user?.emailVerified ? "ok" : "warn"} icon={user?.emailVerified ? BadgeCheck : ShieldAlert}>
            {user?.emailVerified ? t("prof.verified") : t("prof.unverified")}
          </Badge>
        </div>
      </Card>

      <div className="grid grid--2">
        <Card>
          <CardHead
            title={t("prof.personal")}
            sub={t("prof.personal.sub")}
            action={!editing && <Button size="sm" icon={Pencil} onClick={() => setEditing(true)}>{t("common.edit")}</Button>}
          />
          <div className="stack" style={{ gap: 18 }}>
            <Field label={t("prof.name")} htmlFor="pname">
              <div className="input"><UserRound /><input id="pname" value={name} disabled={!editing} onChange={(e) => setName(e.target.value)} /></div>
            </Field>
            <Field label={t("prof.email")} htmlFor="pemail">
              <div className="input"><Mail /><input id="pemail" value={user?.email ?? ""} disabled /></div>
            </Field>
            <Field label={t("prof.lastSignIn")}>
              <div className="input"><CalendarClock /><input value={lastSignIn} disabled aria-label={t("prof.lastSignIn")} /></div>
            </Field>
            <Field label={t("prof.lang")}>
              <div className="input"><input value={languages.find((l) => l.code === language)?.native} disabled aria-label={t("prof.lang")} /></div>
            </Field>
            {editing && (
              <div className="row-actions">
                <Button onClick={() => { setEditing(false); setName(user?.displayName ?? ""); }}>{t("common.cancel")}</Button>
                <Button variant="primary" loading={busy} onClick={save}>{t("common.save")}</Button>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHead title={t("prof.security")} sub={t("prof.security.sub")} />
          <div className="security">
            <span className="chip-icon chip-icon--aqua"><ShieldCheck /></span>
            <div>
              <strong>{t("prof.reset")}</strong>
              <p>{user?.email ? t("prof.reset.text") : t("prof.noEmail")}</p>
            </div>
          </div>
          <Button icon={KeyRound} block disabled={!user?.email} onClick={sendReset}>{t("prof.reset")}</Button>
        </Card>
      </div>
    </>
  );
}
