import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useI18n } from "./I18nContext";

const ToastContext = createContext(null);
let nextId = 1;
const ICONS = { ok: CheckCircle2, err: AlertCircle, info: Info };

export function ToastProvider({ children }) {
  const { t } = useI18n();
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((ts) => ts.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (message, kind = "ok") => {
      const id = nextId++;
      setToasts((ts) => [...ts, { id, message, kind }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss],
  );

  const value = useMemo(
    () => ({
      success: (m) => push(m, "ok"),
      error: (m) => push(m, "err"),
      info: (m) => push(m, "info"),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((x) => {
          const Icon = ICONS[x.kind];
          return (
            <div key={x.id} className={`toast toast--${x.kind}`}>
              <Icon />
              <span>{x.message}</span>
              <button className="alert__close" onClick={() => dismiss(x.id)} aria-label={t("common.close")}>
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const v = useContext(ToastContext);
  if (!v) throw new Error("useToast must be used inside ToastProvider");
  return v;
};
