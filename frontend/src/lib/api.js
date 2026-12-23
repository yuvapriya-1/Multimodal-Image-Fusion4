import { auth } from "./firebase";

/** Dev: "/api" (proxied by Vite to the backend). Production: set VITE_API_URL. */
const BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code; // "network" | "http"
  }
}

async function authHeader(forceRefresh = false) {
  const user = auth?.currentUser;
  if (!user) return {};
  return { Authorization: `Bearer ${await user.getIdToken(forceRefresh)}` };
}

async function errorFrom(res) {
  let message = null;
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") message = body.detail;
    else if (Array.isArray(body?.detail) && body.detail[0]?.msg) message = body.detail[0].msg;
  } catch {
    /* body was not JSON */
  }
  return new ApiError(message, res.status, "http");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithTimeout(url, init, timeoutMs) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

async function request(path, init = {}, { timeoutMs = 25000, retries = 2 } = {}) {
  const method = (init.method || "GET").toUpperCase();
  const send = async (forceRefresh) => {
    try {
      return await fetchWithTimeout(
        `${BASE}${path}`,
        {
          ...init,
          headers: { ...(init.headers || {}), ...(await authHeader(forceRefresh)) },
        },
        timeoutMs,
      );
    } catch {
      throw new ApiError(null, 0, "network");
    }
  };

  for (let attempt = 0; attempt <= retries; attempt++) {
    let res;
    try {
      res = await send(false);
    } catch (err) {
      if (attempt < retries && method === "GET") {
        await sleep(500 * 2 ** attempt);
        continue;
      }
      throw err;
    }

    if (res.status === 401 && auth?.currentUser) res = await send(true); // token may have just expired
    if ((res.status === 503 || res.status === 429) && attempt < retries) {
      const retryAfter = Number(res.headers.get("Retry-After"));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 8000) : 700 * 2 ** attempt;
      await sleep(delay);
      continue;
    }
    if (!res.ok) throw await errorFrom(res);
    return res;
  }
}

const json = (res) => res.json();

export const api = {
  health: () => request("/health").then(json),

  fuse: (ct, mri, registration) => {
    const form = new FormData();
    form.append("ct", ct);
    form.append("mri", mri);
    form.append("registration", registration);
    form.append("include_subbands", "true");
    return request("/fuse", { method: "POST", body: form }, { timeoutMs: 90000, retries: 1 }).then(json);
  },

  history: (limit = 100) => request(`/history?limit=${limit}`).then(json),
  historyItem: (id) => request(`/history/${id}`).then(json),
  deleteRecord: async (id) => {
    await request(`/history/${id}`, { method: "DELETE" });
  },

  /** Stored images need the auth header, so they are fetched as blobs. */
  imageBlob: (id, name, download = false) =>
    request(`/history/${id}/image/${name}${download ? "?download=true" : ""}`).then((r) => r.blob()),

  chat: (message, language, history, context) =>
    request("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, language, history, context }),
    }).then(json),
};

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
