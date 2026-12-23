import { useState } from "react";
import { Link } from "react-router";
import { Cookie } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { initAnalytics } from "@/lib/analytics";
import { Button } from "./ui";

const KEY = "fusionscan_cookie_consent";

export default function CookieBanner() {
  const { t } = useI18n();
  const [hidden, setHidden] = useState(() => {
    try {
      return Boolean(localStorage.getItem(KEY));
    } catch {
      return false;
    }
  });
  if (hidden) return null;
  const choose = (value) => {
    try {
      localStorage.setItem(KEY, value);
    } catch {
      /* ignore */
    }
    if (value === "all") initAnalytics();
    setHidden(true);
  };
  return (
    <div className="cookie" role="dialog" aria-label="Cookie consent">
      <span className="chip-icon chip-icon--sm chip-icon--sunset"><Cookie /></span>
      <p>
        {t("cookie.text")} <Link to="/privacy">{t("cookie.privacy")}</Link>
      </p>
      <div className="cookie__actions">
        <Button size="sm" onClick={() => choose("essential")}>{t("cookie.essential")}</Button>
        <Button size="sm" variant="primary" onClick={() => choose("all")}>{t("cookie.accept")}</Button>
      </div>
    </div>
  );
}
