import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, RefreshCw, UploadCloud, X } from "lucide-react";
import { useI18n } from "@/context/I18nContext";

/** Drag-and-drop / click-to-browse image picker with a live preview. */
export default function Dropzone({ label, hint, file, onFile, compact = false, tone = "violet" }) {
  const { t } = useI18n();
  const inputId = useId();
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (list) => {
    const f = list?.[0];
    if (f) onFile(f);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div
      className={`dropzone ${over ? "is-over" : ""} ${file ? "has-file" : ""} ${compact ? "dropzone--compact" : ""} dropzone--${tone}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files);
      }}
    >
      <input ref={inputRef} id={inputId} type="file" accept="image/png,image/jpeg,image/bmp,image/tiff,.png,.jpg,.jpeg,.bmp,.tif,.tiff" className="sr-only" onChange={(e) => pick(e.target.files)} />
      {file && preview ? (
        <div className="dropzone__preview">
          <img src={preview} alt={label} />
          <div className="dropzone__meta">
            <strong title={file.name}>{file.name}</strong>
            <small>{label} · {(file.size / 1024 / 1024).toFixed(2)} MB</small>
          </div>
          <div className="dropzone__actions">
            <label htmlFor={inputId} className="icon-btn icon-btn--sm" title={t("fuse.replace")} aria-label={t("fuse.replace")} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}>
              <RefreshCw />
            </label>
            <button type="button" className="icon-btn icon-btn--sm icon-btn--danger" title={t("fuse.remove")} aria-label={t("fuse.remove")} onClick={() => onFile(null)}>
              <X />
            </button>
          </div>
        </div>
      ) : (
        <label htmlFor={inputId} className="dropzone__empty" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}>
          <span className="dropzone__icon">{compact ? <ImagePlus /> : <UploadCloud />}</span>
          <strong>{label}</strong>
          <small>{compact ? hint : t("fuse.drop")}</small>
          {!compact && <small className="dropzone__hint">{hint}</small>}
        </label>
      )}
    </div>
  );
}
