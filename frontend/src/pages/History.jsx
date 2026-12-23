import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Eye, ImageIcon, LayoutGrid, List, Plus, Search, Trash2 } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Alert, Badge, Button, Card, EmptyState, Loading, PageHeader, Segmented } from "@/components/ui";
import { useI18n } from "@/context/I18nContext";
import { useToast } from "@/context/ToastContext";
import { formatDate, num, shortId } from "@/lib/format";
import { useDocumentTitle, useErrorText, useHistory } from "@/lib/hooks";
import { SessionTable } from "./Dashboard";

export default function History() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const errorText = useErrorText();
  const [params] = useSearchParams();
  const { records, loading, error, reload, remove } = useHistory(200);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [sort, setSort] = useState("new");
  const [view, setView] = useState("grid");
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  useDocumentTitle(t("nav.history"));

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q
      ? records.filter((r) => shortId(r.id).toLowerCase().includes(q) || formatDate(r.created_at, locale).toLowerCase().includes(q))
      : [...records];
    list.sort((a, b) =>
      sort === "ssim"
        ? (b.metrics?.ssim_avg ?? 0) - (a.metrics?.ssim_avg ?? 0)
        : sort === "old"
          ? new Date(a.created_at) - new Date(b.created_at)
          : new Date(b.created_at) - new Date(a.created_at),
    );
    return list;
  }, [records, query, sort, locale]);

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
        title={t("hist.title")}
        text={t("hist.sub")}
        actions={<Button to="/app/new-fusion" variant="primary" icon={Plus}>{t("nav.newFusion")}</Button>}
      />
      {error && <Alert tone="err" onRetry={reload}>{error}</Alert>}

      <Card className="filters">
        <label className="input input--sm filters__search">
          <Search />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("hist.search")} aria-label={t("hist.search")} />
        </label>
        <label className="input input--sm filters__sort">
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="new">{t("hist.sort.new")}</option>
            <option value="old">{t("hist.sort.old")}</option>
            <option value="ssim">{t("hist.sort.ssim")}</option>
          </select>
        </label>
        <Segmented
          label="Layout"
          value={view}
          onChange={setView}
          options={[
            { value: "grid", label: t("hist.grid"), icon: LayoutGrid },
            { value: "list", label: t("hist.list"), icon: List },
          ]}
        />
        <Badge tone="info">{t("hist.count", { n: rows.length })}</Badge>
      </Card>

      {loading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={ImageIcon}
            text={records.length ? t("hist.noMatch") : t("hist.empty")}
            action={!records.length && <Button to="/app/new-fusion" variant="primary" icon={Plus}>{t("dash.start")}</Button>}
          />
        </Card>
      ) : view === "list" ? (
        <Card><SessionTable rows={rows} onDelete={setPending} /></Card>
      ) : (
        <div className="grid grid--3 sessions">
          {rows.map((r) => (
            <article key={r.id} className="card card--hover session">
              <Link to={`/app/results/${r.id}`} className="session__thumb" aria-label={shortId(r.id)}>
                {r.thumbnail ? <img src={r.thumbnail} alt="" /> : <ImageIcon />}
              </Link>
              <div className="session__body">
                <div className="session__row">
                  <strong>{shortId(r.id)}</strong>
                  <Badge tone="ok">{t("common.completed")}</Badge>
                </div>
                <small>{formatDate(r.created_at, locale)}</small>
                <div className="session__row">
                  <span className="session__ssim">SSIM <b>{num(r.metrics?.ssim_avg, 3)}</b></span>
                  <div className="actions">
                    <Link className="icon-btn icon-btn--sm" to={`/app/results/${r.id}`} aria-label={t("common.view")}><Eye /></Link>
                    <button className="icon-btn icon-btn--sm icon-btn--danger" onClick={() => setPending(r)} aria-label={t("common.delete")}><Trash2 /></button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {pending && (
        <ConfirmDialog title={t("hist.del.title")} text={t("hist.del.text", { id: shortId(pending.id) })} busy={busy} onConfirm={confirmDelete} onCancel={() => setPending(null)} />
      )}
    </>
  );
}
