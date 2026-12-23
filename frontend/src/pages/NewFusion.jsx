import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Check, CircleDashed, Cpu, Info, Layers, ScanLine, Wand2, Zap } from "lucide-react";
import Dropzone from "@/components/Dropzone";
import { Alert, Button, Card, CardHead, PageHeader } from "@/components/ui";
import { ScanDisc } from "@/components/ScanArt";
import { useI18n } from "@/context/I18nContext";
import { api } from "@/lib/api";
import { useDocumentTitle, useErrorText } from "@/lib/hooks";

const ACCEPTED = /\.(png|jpe?g|bmp|tiff?)$/i;
const MAX_MB = 10;

function Processing() {
  const { t } = useI18n();
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStage((s) => Math.min(s + 1, 3)), 2200);
    return () => clearInterval(id);
  }, []);
  const stages = ["fuse.proc.s1", "fuse.proc.s2", "fuse.proc.s3", "fuse.proc.s4"];
  return (
    <div className="modal-back" role="alertdialog" aria-modal="true" aria-live="polite">
      <div className="modal processing">
        <div className="processing__orb"><ScanDisc kind="fused" /></div>
        <h3>{t("fuse.proc.title")}</h3>
        <p>{t("fuse.proc.text")}</p>
        <ol className="processing__steps">
          {stages.map((k, i) => (
            <li key={k} className={i < stage ? "done" : i === stage ? "active" : ""}>
              <span>{i < stage ? <Check size={14} /> : i === stage ? <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> : <CircleDashed size={14} />}</span>
              {t(k)}
            </li>
          ))}
        </ol>
        <div className="meter"><i style={{ width: `${(stage + 1) * 25}%` }} /></div>
      </div>
    </div>
  );
}

export default function NewFusion() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const errorText = useErrorText();
  const preset = location.state ?? {};
  const [ct, setCt] = useState(preset.ct ?? null);
  const [mri, setMri] = useState(preset.mri ?? null);
  const [registration, setRegistration] = useState("auto");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  useDocumentTitle(t("nav.newFusion"));

  function accept(file, label, set) {
    if (!file) return set(null);
    if (!ACCEPTED.test(file.name)) return setError(t("fuse.badType", { label }));
    if (file.size > MAX_MB * 1024 * 1024) return setError(t("fuse.tooLarge", { label, mb: MAX_MB }));
    setError(null);
    set(file);
  }

  async function begin() {
    if (!ct || !mri) return setError(t("fuse.bothRequired"));
    setError(null);
    setProcessing(true);
    try {
      const result = await api.fuse(ct, mri, registration);
      navigate(`/app/results/${result.id}`, { state: { result } });
    } catch (err) {
      setError(errorText(err));
      setProcessing(false);
    }
  }

  const ready = ct && mri;
  const regOptions = [
    { v: "auto", icon: Wand2, k: "fuse.reg.auto" },
    { v: "none", icon: Layers, k: "fuse.reg.none" },
  ];
  const pipeline = [
    ["fuse.p.feature", "fuse.p.feature.v", Cpu],
    ["fuse.p.wavelet", "fuse.p.wavelet.v", ScanLine],
    ["fuse.p.weight", "fuse.p.weight.v", Layers],
    ["fuse.p.output", "fuse.p.output.v", Check],
  ];

  return (
    <>
      <PageHeader eyebrow={t("fuse.eyebrow")} title={t("fuse.title")} text={t("fuse.text")} />
      {error && <Alert tone="err" onClose={() => setError(null)}>{error}</Alert>}

      <div className="fuse-layout">
        <div className="stack">
          <Card>
            <CardHead eyebrow="1 / 3" title={t("fuse.step1")} sub={t("fuse.step1.sub")} />
            <div className="grid grid--2">
              <Dropzone label={t("fuse.ct")} hint={t("fuse.hint", { mb: MAX_MB })} file={ct} onFile={(f) => accept(f, t("fuse.ct"), setCt)} />
              <Dropzone tone="pink" label={t("fuse.mri")} hint={t("fuse.hint", { mb: MAX_MB })} file={mri} onFile={(f) => accept(f, t("fuse.mri"), setMri)} />
            </div>
            <div className="tip"><Info size={18} /> {t("fuse.tip")}</div>
          </Card>

          <Card>
            <CardHead eyebrow="2 / 3" title={t("fuse.step2")} sub={t("fuse.step2.sub")} />
            <div className="grid grid--2" role="radiogroup" aria-label={t("fuse.step2")}>
              {regOptions.map(({ v, icon: Icon, k }) => (
                <button key={v} type="button" role="radio" aria-checked={registration === v} className="option" onClick={() => setRegistration(v)}>
                  <span className="chip-icon chip-icon--sm"><Icon /></span>
                  <span className="option__text"><strong>{t(k)}</strong><small>{t(`${k}.d`)}</small></span>
                  <span className="option__tick"><Check size={14} /></span>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <CardHead eyebrow="3 / 3" title={t("fuse.step3")} sub={t("fuse.step3.sub")} />
            <div className="pipe-chips" aria-label={t("fuse.step3")}>
              {["s1", "s2", "s3", "s4", "s5"].map((s, i) => (
                <span key={s} className="pipe-chips__item">
                  {i > 0 && <span className="pipe-chips__arrow" aria-hidden="true">→</span>}
                  <span className="pipe-chip">{t(`fuse.pipe.${s}`)}</span>
                </span>
              ))}
            </div>
            <ul className="pipeline">
              {pipeline.map(([k, v, Icon]) => (
                <li key={k}><Icon /><div><small>{t(k)}</small><strong>{t(v)}</strong></div></li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="summary card">
          <div className="card__eyebrow">{t("fuse.sum.eyebrow")}</div>
          <h3 className="card__title">{ready ? t("fuse.sum.ready") : t("fuse.sum.config")}</h3>
          <div className="summary__discs">
            <div className={ct ? "on" : ""}><ScanDisc kind="ct" /></div>
            <span>+</span>
            <div className={mri ? "on" : ""}><ScanDisc kind="mri" /></div>
          </div>
          <ul className="checklist">
            <li className={ct ? "done" : ""}><span>{ct ? <Check size={14} /> : null}</span>{t("fuse.ct")}<small>{ct?.name}</small></li>
            <li className={mri ? "done" : ""}><span>{mri ? <Check size={14} /> : null}</span>{t("fuse.mri")}<small>{mri?.name}</small></li>
          </ul>
          {!ready && <p className="summary__hint">{t("fuse.sum.empty")}</p>}
          <dl className="kv">
            <div><dt>{t("fuse.sum.reg")}</dt><dd>{registration === "auto" ? t("fuse.sum.auto") : t("fuse.sum.manual")}</dd></div>
            <div><dt>{t("fuse.sum.model")}</dt><dd>ResNet-18</dd></div>
          </dl>
          <Button variant="primary" size="lg" block icon={Zap} disabled={!ready} onClick={begin}>{t("fuse.begin")}</Button>
          <p className="summary__note">{t("fuse.note")}</p>
        </aside>
      </div>
      {processing && <Processing />}
    </>
  );
}
