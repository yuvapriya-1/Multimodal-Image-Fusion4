import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { useI18n } from "@/context/I18nContext";

/** Turns any thrown error into a message in the current language. */
export function useErrorText() {
  const { t } = useI18n();
  return useCallback(
    (err) => {
      if (err?.code === "network") return t("common.cannotReach");
      if (err?.code === "http" && !err.message) return t("common.requestFailed", { status: err.status });
      return err?.message || t("common.somethingWrong");
    },
    [t],
  );
}

/** The signed-in user's fusion history, from GET /api/history. */
export function useHistory(limit = 100) {
  const errorText = useErrorText();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecords(await api.history(limit));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [limit, errorText]);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit]);

  const remove = useCallback(async (id) => {
    await api.deleteRecord(id);
    setRecords((rs) => rs.filter((r) => r.id !== id));
  }, []);

  return { records, loading, error, reload, remove };
}

/** Fetches a stored image with the auth header and returns an object URL for <img src>. */
export function useAuthedImage(id, name, enabled = true) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!id || !enabled) return;
    let alive = true;
    let objectUrl = null;
    setUrl(null);
    setFailed(false);
    api
      .imageBlob(id, name)
      .then((blob) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, name, enabled]);

  return { url, failed };
}

/** useState that persists to localStorage (safely). */
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : JSON.parse(raw);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
  }, [key, value]);
  return [value, setValue];
}

export function useDocumentTitle(title) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} · FusionScan` : "FusionScan — CT–MRI Image Fusion Platform";
    return () => {
      document.title = prev;
    };
  }, [title]);
}
