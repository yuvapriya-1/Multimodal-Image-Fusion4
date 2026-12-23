import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useI18n } from "@/context/I18nContext";

export default function ThemeToggle() {
  const { resolved, toggle } = useTheme();
  const { t } = useI18n();
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={t("shell.theme")} title={t("shell.theme")}>
      {resolved === "dark" ? <Sun /> : <Moon />}
    </button>
  );
}
