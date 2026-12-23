/** Short, readable session id from the 32-char record id. */
export const shortId = (id = "") => `FS-${id.slice(0, 6).toUpperCase()}`;

export function formatDate(iso, locale, withTime = true) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function formatDuration(ms) {
  if (!ms) return "—";
  const s = ms / 1000;
  return s < 60 ? `${s.toFixed(1)} s` : `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

export const num = (v, digits = 2) => (typeof v === "number" && Number.isFinite(v) ? v.toFixed(digits) : "—");

export function initialsOf(user) {
  const source = user?.displayName || user?.email || "U";
  const parts = source.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return letters.toUpperCase();
}

export const displayNameOf = (user) => user?.displayName || user?.email?.split("@")[0] || "User";

/** Counts of sessions per bucket over the last `days` days (oldest first). */
export function activityBuckets(records, days = 30, buckets = 10) {
  const end = Date.now();
  const total = days * 24 * 3600 * 1000;
  const span = total / buckets;
  const counts = new Array(buckets).fill(0);
  for (const r of records) {
    const age = end - new Date(r.created_at).getTime();
    if (age < 0 || age >= total) continue;
    counts[buckets - 1 - Math.floor(age / span)]++;
  }
  return counts;
}

export function passwordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return pw ? Math.min(3, Math.max(1, Math.ceil(score / 1.6))) : 0; // 0..3
}
