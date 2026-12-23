import { Activity, BarChart3, Clock3, Download, FileDown, FileText, Gauge, Info, Layers } from "lucide-react";
import { BarChart, Ring } from "@/components/Charts";
import MetricCard from "@/components/MetricCard";
import { Alert, Button, Card, CardHead, EmptyState, Loading, PageHeader } from "@/components/ui";
import { useI18n } from "@/context/I18nContext";
import { useToast } from "@/context/ToastContext";
import { downloadBlob } from "@/lib/api";
import { downloadDetailedReport } from "@/lib/report";
import { avg, formatDate, formatDuration, num, shortId } from "@/lib/format";
import { useDocumentTitle, useHistory } from "@/lib/hooks";
import { Link } from "react-router";

export default function Reports() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { records, loading, error, reload } = useHistory(200);
  useDocumentTitle(t("nav.reports"));

  const total = records.length;
  const registered = records.filter((r) => r.registration?.applied).length;
  const avgMs = avg(records.map((r) => r.timings_ms?.total_ms ?? 0).filter(Boolean));
  const mAvg = (key) => avg(records.map((r) => r.metrics?.[key] ?? 0).filter(Boolean));
  const ssim = mAvg("ssim_avg");
  const psnr = mAvg("psnr_avg");
  const entropy = mAvg("entropy");
  const mi = mAvg("mutual_information");

  const months = Array.from({ length: 5 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (4 - i));
    return d;
  });
  const monthly = months.map(
    (m) => records.filter((r) => {
      const d = new Date(r.created_at);
      return d.getMonth() === m.getMonth() && d.getFullYear() === m.getFullYear();
    }).length,
  );

  function download(r) {
    const { images: _i, thumbnail: _t, ...report } = r;
    downloadBlob(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }), `fusionscan_${shortId(r.id)}_report.json`);
    toast.success(t("rep.json"));
  }

  async function downloadFull(r) {
    await downloadDetailedReport(r, { locale });
    toast.success("PDF report downloaded");
  }

  const averages = [
    { label: t("res.ssim"), text: num(ssim, 3), value: ssim, tone: "brand" },
    { label: t("res.psnr"), text: `${num(psnr, 1)} dB`, value: psnr / 50, tone: "aqua" },
    { label: t("res.entropy"), text: num(entropy, 2), value: entropy / 8, tone: "sunset" },
    { label: t("res.mi"), text: num(mi, 2), value: mi / 4, tone: "mint" },
  ];

  return (
    <>
      <PageHeader
        title={t("rep.title")}
        text={t("rep.sub")}
        actions={<Button variant="primary" icon={Download} onClick={() => window.print()}>{t("rep.print")}</Button>}
      />
      <Alert tone="info"><Info style={{ display: "none" }} />{t("rep.notice")}</Alert>
      {error && <Alert tone="err" onRetry={reload}>{error}</Alert>}

      {loading ? (
        <Loading />
      ) : total === 0 ? (
        <Card><EmptyState icon={BarChart3} text={t("rep.noData")} action={<Button to="/app/new-fusion" variant="primary">{t("dash.start")}</Button>} /></Card>
      ) : (
        <>
          <div className="grid grid--metrics">
            <MetricCard icon={FileText} tone="brand" label={t("dash.total")} value={total} />
            <MetricCard icon={Layers} tone="aqua" label={t("rep.registered")} value={registered} />
            <MetricCard icon={Clock3} tone="sunset" label={t("dash.time")} value={formatDuration(avgMs)} />
            <MetricCard icon={Gauge} tone="mint" label={t("dash.ssim")} value={ssim ? ssim.toFixed(3) : "—"} />
          </div>

          <div className="grid grid--main">
            <Card>
              <CardHead eyebrow={t("rep.monthly.eyebrow")} title={t("rep.monthly.title")} />
              <BarChart values={monthly} labels={months.map((m) => m.toLocaleDateString(locale, { month: "short" }))} />
            </Card>
            <Card>
              <CardHead eyebrow={t("rep.avg.eyebrow")} title={t("rep.avg.title")} />
              <div className="avg-grid">
                {averages.map((a) => (
                  <div key={a.label} className="gauge gauge--sm">
                    <Ring size={92} stroke={10} tone={a.tone} value={a.value}><strong style={{ fontSize: "0.95rem" }}>{a.text.split(" ")[0]}</strong></Ring>
                    <h4>{a.label}</h4>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card>
            <CardHead eyebrow={t("rep.recent.eyebrow")} title={t("rep.recent.title")} action={<Link className="link-arrow" to="/app/history">{t("common.viewAll")}</Link>} />
            <ul className="report-list">
              {records.slice(0, 6).map((r) => (
                <li key={r.id}>
                  <span className="chip-icon chip-icon--sm"><Activity /></span>
                  <div>
                    <strong>{shortId(r.id)}</strong>
                    <small>
                      {formatDate(r.created_at, locale)} · SSIM {num(r.metrics?.ssim_avg, 3)} · PSNR {num(r.metrics?.psnr_avg, 1)} dB · MI {num(r.metrics?.mutual_information, 2)} · {formatDuration(r.timings_ms?.total_ms)} · {r.registration?.applied ? t("res.reg.applied") : t("res.reg.notNeeded")}
                    </small>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Button size="sm" to={`/app/results/${r.id}`}>{t("hist.view")}</Button>
                    <Button size="sm" variant="primary" icon={FileText} onClick={() => downloadFull(r)}>PDF Report</Button>
                    <Button size="sm" icon={FileDown} onClick={() => download(r)}>{t("rep.json")}</Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </>
  );
}
