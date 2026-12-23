import { Compass } from "lucide-react";
import { Button } from "@/components/ui";
import { useI18n } from "@/context/I18nContext";
import { useDocumentTitle } from "@/lib/hooks";

export default function NotFound() {
  const { t } = useI18n();
  useDocumentTitle(t("nf.title"));
  return (
    <div className="notfound">
      <div className="card rise">
        <span className="notfound__code grad-text">404</span>
        <span className="chip-icon"><Compass /></span>
        <h1>{t("nf.title")}</h1>
        <p>{t("nf.text")}</p>
        <Button to="/" variant="primary">{t("nf.home")}</Button>
      </div>
    </div>
  );
}
