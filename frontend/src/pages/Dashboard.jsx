import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Activity, ArrowRight, CalendarDays, Clock3, Eye, Gauge, ImageIcon, Plus, Trash2 } from "lucide-react";
import { AreaChart } from "@/components/Charts";
import ConfirmDialog from "@/components/ConfirmDialog";
import Dropzone from "@/components/Dropzone";
import MetricCard from "@/components/MetricCard";
import { Alert, Badge, Button, Card, CardHead, EmptyState, Loading, PageHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useToast } from "@/context/ToastContext";
import { activityBuckets, avg, displayNameOf, formatDate, formatDuration, num, shortId } from "@/lib/format";
import { useDocumentTitle, useErrorText, useHistory } from "@/lib/hooks";

export function SessionTable({ rows, onDelete }) {
  const { t, locale } = useI18n();
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>{t("table.session")}</th>
            <th>{t("table.preview")}</th>
            <th>{t("table.date")}</th>
            <th>{t("table.ssim")}</th>
            <th>{t("table.status")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><strong>{shortId(r.id)}</strong></td>
              <td>
                <span className="thumb">{r.thumbnail ? <img src={r.thumbnail} alt="" /> : <ImageIcon />}</span>
              </td>
              <td>{formatDate(r.created_at, locale)}</td>
              <td>{num(r.metrics?.ssim_avg, 3)}</td>
              <td><Badge tone="ok">{t("common.completed")}</Badge></td>
              <td>
                <div className="actions">
                  <Link className="icon-btn icon-btn--sm" to={`/app/results/${r.id}`} aria-label={t("common.view")} title={t("common.view")}><Eye /></Link>
                  {onDelete && (
                    <button className="icon-btn icon-btn--sm icon-btn--danger" onClick={() => onDelete(r)} aria-label={t("common.delete")} title={t("common.delete")}><Trash2 /></button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const errorText = useErrorText();
  const { records, loading, error, reload, remove } = useHistory(100);
  const [ct, setCt] = useState(null);
  const [mri, setMri] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  useDocumentTitle(t("nav.dashboard"));

  const now = new Date();
  const thisMonth = records.filter((r) => {
    const d = new Date(r.created_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const avgMs = avg(records.map((r) => r.timings_ms?.total_ms ?? 0).filter(Boolean));
  const avgSsim = avg(records.map((r) => r.metrics?.ssim_avg ?? 0).filter(Boolean));
  const buckets = activityBuckets(records, 30, 10);
  const last30 = buckets.reduce((a, b) => a + b, 0);
  const labels = buckets.map((_, i) =>
    new Date(Date.now() - (9 - i) * 3 * 86400000).toLocaleDateString(locale, { month: "short", day: "numeric" }),
  );
  const spark = (fn) => [...records].reverse().slice(-10).map(fn);

  async function confirmDelete() {
    setBusy(true);
    try {
      await remove(pending.id);
      toast.success(t("hist.deleted"));
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  return (
    <>
      <PageHeader
        title={t("dash.welcome", { name: displayNameOf(user) })}
        text={t("dash.subtitle")}
        actions={<Button to="/app/new-fusion" variant="primary" icon={Plus}>{t("dash.start")}</Button>}
      />
      {error && <Alert tone="err" onRetry={reload}>{error}</Alert>}

      <div className="grid grid--metrics">
        <MetricCard icon={Activity} tone="brand" label={t("dash.total")} value={records.length} spark={buckets.map((_, i) => buckets.slice(0, i + 1).reduce((a, b) => a + b, 0))} />
        <MetricCard icon={CalendarDays} tone="aqua" label={t("dash.month")} value={thisMonth} spark={buckets} />
        <MetricCard icon={Clock3} tone="sunset" label={t("dash.time")} value={formatDuration(avgMs)} spark={spark((r) => r.timings_ms?.total_ms ?? 0)} />
        <MetricCard icon={Gauge} tone="mint" label={t("dash.ssim")} value={avgSsim ? avgSsim.toFixed(3) : "—"} spark={spark((r) => r.metrics?.ssim_avg ?? 0)} />
      </div>

      <div className="grid grid--main">
        <Card>
          <CardHead eyebrow={t("dash.activity.eyebrow")} title={t("dash.activity.title")} action={<Badge tone="info">{t("dash.activity.range")}</Badge>} />
          <div className="chart-stat"><strong>{last30}</strong><span>{t("dash.activity.sessions")}</span></div>
          <AreaChart values={buckets} labels={labels} />
        </Card>

        <Card>
          <CardHead eyebrow={t("dash.quick.eyebrow")} title={t("dash.quick.title")} />
          <div className="stack" style={{ gap: 14 }}>
            <Dropzone compact label={t("fuse.ct")} hint={t("fuse.hint", { mb: 10 })} file={ct} onFile={setCt} />
            <Dropzone compact tone="pink" label={t("fuse.mri")} hint={t("fuse.hint", { mb: 10 })} file={mri} onFile={setMri} />
            <Button variant="primary" block onClick={() => navigate("/app/new-fusion", { state: { ct, mri } })}>
              {t("dash.quick.cta")} <ArrowRight />
            </Button>
          </div>
        </Card>
      </div>

      <Card>
        <CardHead
          eyebrow={t("dash.recent.eyebrow")}
          title={t("dash.recent.title")}
          action={<Link className="link-arrow" to="/app/history">{t("common.viewAll")} <ArrowRight size={16} /></Link>}
        />
        {loading ? (
          <Loading />
        ) : records.length === 0 ? (
          <EmptyState icon={ImageIcon} title={t("dash.empty.title")} text={t("dash.empty.text")} action={<Button to="/app/new-fusion" variant="primary" icon={Plus}>{t("dash.start")}</Button>} />
        ) : (
          <SessionTable rows={records.slice(0, 5)} onDelete={setPending} />
        )}
      </Card>

      {pending && (
        <ConfirmDialog
          title={t("hist.del.title")}
          text={t("hist.del.text", { id: shortId(pending.id) })}
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setPending(null)}
        />
      )}
    </>
  );
}
