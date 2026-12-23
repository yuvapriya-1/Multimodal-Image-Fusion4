import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/Logo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useI18n } from "@/context/I18nContext";
import { useDocumentTitle } from "@/lib/hooks";

function LegalPage({ prefix }) {
  const { t } = useI18n();
  useDocumentTitle(t(`${prefix}.title`));
  return (
    <div className="legal">
      <header className="legal__bar"><Logo /><div style={{ display: "flex", gap: 12 }}><LanguageSwitcher /><ThemeToggle /></div></header>
      <main className="card legal__card rise">
        <Link to="/" className="link-arrow"><ArrowLeft size={16} /> {t("common.backHome")}</Link>
        <h1>{t(`${prefix}.title`)}</h1>
        <small>{t("legal.updated")}</small>
        {[1, 2, 3].map((n) => <p key={n}>{t(`${prefix}.p${n}`)}</p>)}
      </main>
    </div>
  );
}

export const Privacy = () => <LegalPage prefix="privacy" />;
export const Terms = () => <LegalPage prefix="terms" />;
