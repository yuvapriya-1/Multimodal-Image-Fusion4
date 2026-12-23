import { useEffect, useState } from "react";
import { Activity, AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert, X } from "lucide-react";
import { Link } from "react-router";
import { useI18n } from "@/context/I18nContext";

export function Spinner({ size = 30 }) {
  return <div className="spinner" style={{ width: size, height: size }} role="status" aria-label="Loading" />;
}

export function AuroraLoader({ label, slowHint = "Slow connection — still loading…" }) {
  const { t } = useI18n();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="aurora-loader" role="status" aria-live="polite">
      <div className="aurora-loader__orb">
        <span className="aurora-loader__ring" aria-hidden="true" />
        <span className="aurora-loader__core" aria-hidden="true"><Activity /></span>
      </div>
      <div className="aurora-loader__bar" aria-hidden="true"><i /></div>
      <div className="aurora-loader__text">{label ?? t("common.loading")}</div>
      {slow && <div className="aurora-loader__slow">{slowHint}</div>}
    </div>
  );
}

export function Loading({ label }) {
  return <AuroraLoader label={label} />;
}

export function Card({ as: Tag = "section", className = "", children, ...rest }) {
  return (
    <Tag className={`card ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function CardHead({ eyebrow, title, sub, action }) {
  return (
    <div className="card__head">
      <div>
        {eyebrow && <div className="card__eyebrow">{eyebrow}</div>}
        <h3 className="card__title">{title}</h3>
        {sub && <p className="card__sub">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, text, actions }) {
  return (
    <header className="page-head rise">
      <div>
        {eyebrow && <div className="page-head__eyebrow">{eyebrow}</div>}
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  );
}

/** Button or router link with the neumorphic button styles. */
export function Button({ to, variant, size, block, loading, icon: Icon, children, className = "", ...rest }) {
  const cls = ["btn", variant && `btn--${variant}`, size && `btn--${size}`, block && "btn--block", className]
    .filter(Boolean)
    .join(" ");
  const content = (
    <>
      {loading ? <Loader2 className="spin-icon" style={{ animation: "spin .8s linear infinite" }} /> : Icon && <Icon />}
      {children}
    </>
  );
  if (to) return <Link to={to} className={cls} {...rest}>{content}</Link>;
  return (
    <button type="button" className={cls} disabled={loading || rest.disabled} {...rest}>
      {content}
    </button>
  );
}

export function Badge({ tone = "info", icon: Icon, children }) {
  return (
    <span className={`badge badge--${tone}`}>
      {Icon && <Icon />}
      {children}
    </span>
  );
}

const ALERT_ICONS = { info: Info, err: AlertCircle, ok: CheckCircle2, warn: TriangleAlert };

export function Alert({ tone = "info", children, onRetry, onClose }) {
  const { t } = useI18n();
  const Icon = ALERT_ICONS[tone];
  return (
    <div className={`alert ${tone !== "info" ? `alert--${tone}` : ""}`} role={tone === "err" ? "alert" : "status"}>
      <Icon />
      <div className="alert__body">{children}</div>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      )}
      {onClose && (
        <button className="alert__close" onClick={onClose} aria-label={t("common.close")}>
          <X size={18} />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="empty">
      <div className="empty__art">
        <Icon />
      </div>
      {title && <h3>{title}</h3>}
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Field({ label, hint, children, htmlFor }) {
  return (
    <div className="field">
      {label && (
        <label className="field__label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />
  );
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.icon && <o.icon />}
          {o.label}
        </button>
      ))}
    </div>
  );
}
