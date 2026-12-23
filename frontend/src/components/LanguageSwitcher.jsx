import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useI18n } from "@/context/I18nContext";

export default function LanguageSwitcher() {
  const { language, setLanguage, languages, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = languages.find((l) => l.code === language);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="lang" ref={ref}>
      <button
        type="button"
        className="lang__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("common.selectLanguage")}
        onClick={() => setOpen((o) => !o)}
      >
        <Languages />
        <span>{current?.native}</span>
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="lang__menu" role="menu">
          {languages.map((l) => (
            <button
              key={l.code}
              role="menuitemradio"
              aria-checked={l.code === language}
              onClick={() => {
                setLanguage(l.code);
                setOpen(false);
              }}
            >
              <span>
                {l.native} <small>{l.english !== l.native ? `· ${l.english}` : ""}</small>
              </span>
              {l.code === language && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
