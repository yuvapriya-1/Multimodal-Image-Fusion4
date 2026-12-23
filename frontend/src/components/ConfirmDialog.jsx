import { useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { Button } from "./ui";

export default function ConfirmDialog({ title, text, confirmLabel, busy, onConfirm, onCancel }) {
  const { t } = useI18n();
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title">
        <span className="chip-icon chip-icon--sunset">
          <Trash2 />
        </span>
        <h3 id="dlg-title">{title}</h3>
        <p>{text}</p>
        <div className="modal__actions">
          <button ref={cancelRef} type="button" className="btn" onClick={onCancel}>
            {t("common.cancel")}
          </button>
          <Button variant="primary" loading={busy} onClick={onConfirm} style={{ background: "var(--g-sunset)" }}>
            {confirmLabel ?? t("common.delete")}
          </Button>
        </div>
      </div>
    </div>
  );
}
