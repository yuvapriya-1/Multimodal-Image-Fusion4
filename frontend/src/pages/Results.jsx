import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { Columns2, Download, FileDown, Gauge, GripVertical, Layers, LayoutGrid, Plus, RefreshCw, Timer } from "lucide-react";
import { Ring } from "@/components/Charts";
import { Alert, Badge, Button, Card, CardHead, EmptyState, Loading, PageHeader, Segmented } from "@/components/ui";
import { useI18n } from "@/context/I18nContext";
import { useToast } from "@/context/ToastContext";
import { api, downloadBlob } from "@/lib/api";
import { downloadDetailedReport } from "@/lib/report";
import { formatDate, formatDuration, num, shortId } from "@/lib/format";
import { useAuthedImage, useDocumentTitle, useErrorText } from "@/lib/hooks";

function Viewer({ name, src, failed, zoom, tag, tone }) {
  const { t } = useI18n();
  return (
    <figure className={`viewer viewer--${tone}`}>
      <figcaption><i />{name}{tag && <small>{tag}</small>}</figcaption>
      <div className="viewer__stage">
        {src ? <img src={src} alt={name} style={{ transform: `scale(${zoom / 100})` }} /> : failed ? <span className="viewer__err">{t("res.cantLoad")}</span> : <div className="spinner" />}
      </div>
    </figure>
  );
}

/** Before/after slider: the source image on the left, the fused output on the right. */
function Compare({ left, right, leftLabel, rightLabel, zoom }) {
  const [pos, setPos] = useState(50);
  const ref = useRef(null);
  const drag = (clientX) => {
    const r = ref.current.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <div
      className="compare"
      ref={ref}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag(e.clientX);
      }}
      onPointerMove={(e) => e.buttons && drag(e.clientX)}
    >
      {right && <img src={right} alt={rightLabel} style={{ transform: `scale(${zoom / 100})` }} draggable={false} />}
      {left && (
        <div className="compare__top" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <img src={left} alt={leftLabel} style={{ transform: `scale(${zoom / 100})` }} draggable={false} />
        </div>
      )}
      <span className="compare__tag compare__tag--l">{leftLabel}</span>
      <span className="compare__tag compare__tag--r">{rightLabel}</span>
      <div className="compare__handle" style={{ left: `${pos}%` }}>
        <span><GripVertical size={18} /></span>
      </div>
      <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(+e.target.value)} className="sr-only" aria-label={`${leftLabel} / ${rightLabel}`} />
    </div>
  );
}

const BANDS = [
  { key: "LL", descKey: "res.sub.ll", tone: "ct" },
  { key: "LH", descKey: "res.sub.lh", tone: "mri" },
  { key: "HL", descKey: "res.sub.hl", tone: "mri" },
  { key: "HH", descKey: "res.sub.hh", tone: "fused" },
];

function SubbandTile({ band, desc, src, failed, tag }) {
  const { t } = useI18n();
  return (
    <figure className={`viewer viewer--${tag}`}>
      <figcaption><i />{band}<small>{desc}</small></figcaption>
      <div className="viewer__stage">
        {src ? <img src={src} alt={`${band} — ${desc}`} /> : failed ? <span className="viewer__err">{t("res.cantLoad")}</span> : <div className="spinner" />}
      </div>
    </figure>
  );
}

export default function Results() {
  const { t, locale } = useI18n();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const errorText = useErrorText();
  const fresh = location.state?.result;
  const freshForThis = fresh && fresh.id === id ? fresh : undefined;
  const [record, setRecord] = useState(freshForThis ?? null);
  const [loading, setLoading] = useState(!freshForThis);
  const [error, setError] = useState(null);
  const [empty, setEmpty] = useState(false);
  const [mode, setMode] = useState("grid");
  const [zoom, setZoom] = useState(100);
  const [against, setAgainst] = useState("ct");
  const [subSource, setSubSource] = useState("fused");
  useDocumentTitle(t("res.title"));

  useEffect(() => {
    if (freshForThis) return;
    let alive = true;
    setLoading(true);
    setError(null);
    setEmpty(false);
    (async () => {
      try {
        if (id) {
          const r = await api.historyItem(id);
          if (alive) setRecord(r);
        } else {
          const list = await api.history(1);
          if (!alive) return;
          if (list.length) navigate(`/app/results/${list[0].id}`, { replace: true });
          else setEmpty(true);
        }
      } catch (err) {
        if (alive) setError(errorText(err));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, freshForThis, navigate]);

  const inline = freshForThis?.images;
  const recId = record?.id;
  const ctImg = useAuthedImage(recId, "ct", !inline && !!record);
  const mriImg = useAuthedImage(recId, "mri", !inline && !!record);
  const fusedImg = useAuthedImage(recId, "fused", !inline && !!record);
  const hasSubbands = Boolean(
    inline?.subbands || (Array.isArray(record?.images) && record.images.includes(`${subSource}_LL`)),
  );
  const fetchSubbands = !inline?.subbands && hasSubbands;
  const sbLL = useAuthedImage(recId, `${subSource}_LL`, fetchSubbands);
  const sbLH = useAuthedImage(recId, `${subSource}_LH`, fetchSubbands);
  const sbHL = useAuthedImage(recId, `${subSource}_HL`, fetchSubbands);
  const sbHH = useAuthedImage(recId, `${subSource}_HH`, fetchSubbands);
  const authedBands = { LL: sbLL, LH: sbLH, HL: sbHL, HH: sbHH };

  if (loading) return <Loading />;
  if (error) return <Alert tone="err">{error}</Alert>;
  if (empty || !record) {
    return (
      <>
        <PageHeader title={t("res.title")} />
        <Card><EmptyState icon={Layers} title={t("res.empty")} action={<Button to="/app/new-fusion" variant="primary" icon={Plus}>{t("dash.start")}</Button>} /></Card>
      </>
    );
  }

  const m = record.metrics ?? {};
  const reg = record.registration;
  const size = record.params?.image_size?.join(" × ");
  const imgs = {
    ct: { src: inline?.ct ?? ctImg.url, failed: ctImg.failed },
    mri: { src: inline?.mri ?? mriImg.url, failed: mriImg.failed },
    fused: { src: inline?.fused ?? fusedImg.url, failed: fusedImg.failed },
  };

  async function downloadOutput() {
    try {
      downloadBlob(await api.imageBlob(record.id, "fused", true), `fusionscan_${shortId(record.id)}_fused.png`);
    } catch (err) {
      toast.error(errorText(err));
    }
  }
  function exportReport() {
    const { images: _i, thumbnail: _t, ...report } = record;
    downloadBlob(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }), `fusionscan_${shortId(record.id)}_report.json`);
    toast.success(t("rep.json"));
  }
  async function downloadFullReport() {
    await downloadDetailedReport(record, {
      images: { ct: imgs.ct.src, mri: imgs.mri.src, fused: imgs.fused.src },
      locale,
    });
    toast.success("PDF report downloaded");
  }

  const metrics = [
    m.ssim_avg != null && { k: "ssim", value: m.ssim_avg, ring: m.ssim_avg, text: num(m.ssim_avg, 3), sub: `CT ${num(m.ssim_ct, 3)} · MRI ${num(m.ssim_mri, 3)}`, tone: "brand" },
    m.psnr_avg != null && { k: "psnr", value: m.psnr_avg, ring: (m.psnr_avg ?? 0) / 50, text: num(m.psnr_avg, 1), unit: "dB", sub: `CT ${num(m.psnr_ct, 1)} · MRI ${num(m.psnr_mri, 1)}`, tone: "aqua" },
    m.entropy != null && { k: "entropy", value: m.entropy, ring: (m.entropy ?? 0) / 8, text: num(m.entropy, 2), sub: t("res.entropy.d"), tone: "sunset" },
    m.mutual_information != null && { k: "mi", value: m.mutual_information, ring: (m.mutual_information ?? 0) / 4, text: num(m.mutual_information, 2), sub: t("res.mi.d"), tone: "mint" },
    m.qabf != null && { k: "qabf", value: m.qabf, ring: m.qabf, text: num(m.qabf, 3), sub: t("res.qabf.d"), tone: "brand" },
    m.spatial_frequency != null && { k: "sf", value: m.spatial_frequency, ring: Math.min(1, m.spatial_frequency / 30), text: num(m.spatial_frequency, 2), sub: t("res.sf.d"), tone: "aqua" },
  ].filter(Boolean);

  const weightMap = record.ct_weight_mean && typeof record.ct_weight_mean === "object" ? record.ct_weight_mean : null;
  const weightMeanValue = typeof record.ct_weight_mean === "number"
    ? record.ct_weight_mean
    : weightMap
      ? Object.values(weightMap).reduce((a, b) => a + Number(b || 0), 0) / Math.max(Object.keys(weightMap).length, 1)
      : null;
  const modelInfo = record.model ?? {};

  return (
    <>
      <PageHeader
        eyebrow={`${shortId(record.id)} · ${t("common.completed").toUpperCase()}`}
        title={t("res.title")}
        text={formatDate(record.created_at, locale)}
        actions={
          <>
            <Button icon={FileDown} onClick={exportReport}>{t("res.export")}</Button>
            <Button icon={FileDown} onClick={downloadFullReport}>PDF Report</Button>
            <Button variant="primary" icon={Download} onClick={downloadOutput}>{t("res.download")}</Button>
          </>
        }
      />
      {record.saved === false && <Alert tone="warn">{t("res.saveFailed")}</Alert>}

      <Card className="toolbar">
        <Segmented
          label="View"
          value={mode}
          onChange={setMode}
          options={[
            { value: "grid", label: t("res.view.grid"), icon: LayoutGrid },
            { value: "compare", label: t("res.view.compare"), icon: Columns2 },
          ]}
        />
        {mode === "compare" && (
          <Segmented
            label={t("res.compareWith")}
            value={against}
            onChange={setAgainst}
            options={[{ value: "ct", label: t("landing.ct") }, { value: "mri", label: t("landing.mri") }]}
          />
        )}
        <label className="toolbar__zoom">
          <span>{t("res.zoom")} {zoom}%</span>
          <input type="range" min={100} max={300} step={10} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
        <Button size="sm" icon={RefreshCw} onClick={() => setZoom(100)}>{t("res.reset")}</Button>
      </Card>

      {mode === "grid" ? (
        <div className="grid grid--3">
          <Viewer tone="ct" name={t("res.ct")} tag={size} zoom={zoom} {...imgs.ct} />
          <Viewer tone="mri" name={t("res.mri")} tag={size} zoom={zoom} {...imgs.mri} />
          <Viewer tone="fused" name={t("res.fused")} tag={size} zoom={zoom} {...imgs.fused} />
        </div>
      ) : (
        <Card>
          <Compare
            left={imgs[against].src}
            right={imgs.fused.src}
            leftLabel={against === "ct" ? t("res.ct") : t("res.mri")}
            rightLabel={t("res.fused")}
            zoom={zoom}
          />
          <p className="compare__hint">{t("res.drag")}</p>
        </Card>
      )}

      <Card>
        <CardHead eyebrow={t("res.metrics.eyebrow")} title={t("res.metrics.title")} sub={t("res.metrics.note")} />
        <div className="grid grid--3 gauges-grid">
          {metrics.map((x) => (
            <div key={x.k} className="gauge">
              <Ring value={x.ring} tone={x.tone}>
                <strong>{x.text}</strong>
                {x.unit && <small>{x.unit}</small>}
              </Ring>
              <h4>{t(`res.${x.k}`)}</h4>
              <span>{x.sub}</span>
            </div>
          ))}
        </div>
      </Card>

      {hasSubbands ? (
        <Card>
          <CardHead
            eyebrow={t("res.sub.eyebrow")}
            title={t("res.sub.title")}
            sub={t("res.sub.sub")}
            action={
              <Segmented
                label={t("res.sub.source")}
                value={subSource}
                onChange={setSubSource}
                options={[
                  { value: "ct", label: t("landing.ct") },
                  { value: "mri", label: t("landing.mri") },
                  { value: "fused", label: t("landing.fused") },
                ]}
              />
            }
          />
          <div className="grid grid--2">
            {BANDS.map(({ key: band, descKey, tone }) => {
              const inlineSrc = inline?.subbands?.[subSource]?.[band];
              const authed = authedBands[band];
              return (
                <SubbandTile
                  key={band}
                  band={band}
                  desc={t(descKey)}
                  tag={tone}
                  src={inlineSrc ?? authed?.url}
                  failed={!inlineSrc && authed?.failed}
                />
              );
            })}
          </div>
          {weightMap && (
            <div className="subbands-weights">
              <h4 className="subbands-weights__title">{t("res.sub.weights")}</h4>
              <div className="grid grid--2">
                {BANDS.map(({ key: band }) => {
                  const val = weightMap[band];
                  if (typeof val !== "number") return null;
                  const ctPct = Math.round(val * 100);
                  const mriPct = 100 - ctPct;
                  return (
                    <div key={band} className="subband-weight">
                      <div className="subband-weight__head">
                        <strong>{band}</strong>
                        <span>{t("res.sub.ctLabel")} {ctPct}% · {t("res.sub.mriLabel")} {mriPct}%</span>
                      </div>
                      <div className="meter" aria-label={`${band}: ${t("res.sub.ctLabel")} ${ctPct}%, ${t("res.sub.mriLabel")} ${mriPct}%`}>
                        <i style={{ width: `${ctPct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      ) : (
        <p className="subbands-note">{t("res.sub.missing")}</p>
      )}

      <div className="grid grid--2">
        <Card>
          <CardHead title={t("res.details")} />
          <dl className="kv kv--lg">
            <div>
              <dt>{t("res.reg")}</dt>
              <dd>
                <Badge tone={reg?.applied ? "ok" : "info"}>{reg?.applied ? t("res.reg.applied") : t("res.reg.notNeeded")}</Badge>{" "}
                <small>{reg?.applied ? t("res.reg.rot", { rot: reg.rotation_deg, scale: reg.scale }) : reg?.note || t("res.reg.aligned")}</small>
              </dd>
            </div>
            <div><dt>{t("res.size")}</dt><dd>{size ?? "—"}</dd></div>
            <div><dt>{t("res.time")}</dt><dd><Timer size={15} /> {formatDuration(record.timings_ms?.total_ms)}</dd></div>
            {weightMeanValue != null && <div><dt>{t("res.weight")}</dt><dd>{num(weightMeanValue, 3)}</dd></div>}
            {modelInfo.backbone && <div><dt>{t("res.backbone")}</dt><dd>{modelInfo.backbone}</dd></div>}
            {modelInfo.feature_layer && <div><dt>{t("res.layer")}</dt><dd>{modelInfo.feature_layer}</dd></div>}
            {modelInfo.weights && <div><dt>{t("res.weights")}</dt><dd>{modelInfo.weights}</dd></div>}
            {modelInfo.wavelet && <div><dt>{t("res.wavelet")}</dt><dd>{modelInfo.wavelet}</dd></div>}
            {record.params?.softmax_temperature != null && <div><dt>{t("res.temp")}</dt><dd>{record.params.softmax_temperature}</dd></div>}
          </dl>
        </Card>
        <Card className="disclaimer">
          <span className="chip-icon chip-icon--sm chip-icon--sunset"><Gauge /></span>
          <p>{record.disclaimer || t("res.disclaimer")}</p>
        </Card>
      </div>
    </>
  );
}
