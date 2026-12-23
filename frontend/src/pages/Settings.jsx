import { Check, Monitor, Moon, Sun } from "lucide-react";
import { Card, CardHead, PageHeader, Segmented, Switch } from "@/components/ui";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { useDocumentTitle, useStored } from "@/lib/hooks";

export default function Settings() {
  const { t, language, setLanguage, languages } = useI18n();
  const { mode, setMode } = useTheme();
  const [email, setEmail] = useStored("fusionscan.notif.email", true);
  const [proc, setProc] = useStored("fusionscan.notif.processing", true);
  useDocumentTitle(t("nav.settings"));

  return (
    <>
      <PageHeader title={t("set.title")} text={t("set.sub")} />
      <div className="grid grid--2">
        <Card>
          <CardHead title={t("set.appearance")} sub={t("set.appearance.sub")} />
          <Segmented
            label={t("set.appearance")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "light", label: t("set.theme.light"), icon: Sun },
              { value: "dark", label: t("set.theme.dark"), icon: Moon },
              { value: "system", label: t("set.theme.system"), icon: Monitor },
            ]}
          />
        </Card>

        <Card>
          <CardHead title={t("set.language")} sub={t("set.language.sub")} />
          <div className="lang-cards" role="radiogroup" aria-label={t("set.language")}>
            {languages.map((l) => (
              <button key={l.code} type="button" role="radio" aria-checked={language === l.code} className="option option--lang" onClick={() => setLanguage(l.code)}>
                <span className="option__text"><strong>{l.native}</strong><small>{l.english}</small></span>
                <span className="option__tick"><Check size={14} /></span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <CardHead title={t("set.notif")} sub={t("set.notif.sub")} />
        <ul className="toggle-list">
          <li><div><strong>{t("set.notif.email")}</strong><small>{t("set.notif.email.d")}</small></div><Switch checked={email} onChange={setEmail} label={t("set.notif.email")} /></li>
          <li><div><strong>{t("set.notif.proc")}</strong><small>{t("set.notif.proc.d")}</small></div><Switch checked={proc} onChange={setProc} label={t("set.notif.proc")} /></li>
        </ul>
      </Card>

      <Card className="about">
        <strong>{t("set.about")}</strong>
        <p>{t("set.about.text")}</p>
      </Card>
    </>
  );
}
