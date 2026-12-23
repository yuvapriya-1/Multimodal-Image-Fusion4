import { useEffect, useId, useRef, useState } from "react";

/** Measures a container so SVG text keeps its real pixel size on narrow screens. */
function useWidth(fallback) {
  const ref = useRef(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function smooth(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export function Sparkline({ values, color = "#7c3aed", height = 44 }) {
  const id = useId();
  const W = 120;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * W, height - 6 - (v / max) * (height - 12)]);
  const line = smooth(pts);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {line && <path d={`${line} L${W},${height} L0,${height} Z`} fill={`url(#${id})`} />}
      {line && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

export function AreaChart({ values, labels, unit = "", height = 240 }) {
  const id = useId();
  const [hover, setHover] = useState(null);
  const [boxRef, W] = useWidth(640);
  const H = height;
  const pad = { l: 34, r: 14, t: 18, b: 30 };
  const max = Math.max(2, ...values);
  const niceMax = Math.ceil(max / 2) * 2;
  const x = (i) => pad.l + (i / Math.max(1, values.length - 1)) * (W - pad.l - pad.r);
  const y = (v) => pad.t + (1 - v / niceMax) * (H - pad.t - pad.b);
  const pts = values.map((v, i) => [x(i), y(v)]);
  const line = smooth(pts);
  const ticks = [0, niceMax / 2, niceMax];
  const labelIdx = labels.length > 5 ? [0, Math.floor(labels.length * 0.25), Math.floor(labels.length * 0.5), Math.floor(labels.length * 0.75), labels.length - 1] : labels.map((_, i) => i);

  return (
    <div className="chart" ref={boxRef} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Activity chart" style={{ display: "block" }}>
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7c3aed" stopOpacity=".38" />
            <stop offset="1" stopColor="#06b6d4" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#06b6d4" />
            <stop offset=".5" stopColor="#4f46e5" />
            <stop offset="1" stopColor="#c026d3" />
          </linearGradient>
        </defs>
        {ticks.map((tk) => (
          <g key={tk}>
            <line x1={pad.l} x2={W - pad.r} y1={y(tk)} y2={y(tk)} stroke="var(--sh-dark)" strokeOpacity=".7" strokeDasharray="4 6" />
            <text x={pad.l - 10} y={y(tk) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{tk}</text>
          </g>
        ))}
        {line && <path d={`${line} L${x(values.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#${id}f)`} />}
        {line && <path d={line} fill="none" stroke={`url(#${id}s)`} strokeWidth="4" strokeLinecap="round" />}
        {labelIdx.map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle"} fontSize="12" fill="var(--muted)">
            {labels[i]}
          </text>
        ))}
        {pts.map(([px, py], i) => (
          <g key={i}>
            <rect x={px - (W / values.length) / 2} y={pad.t} width={W / values.length} height={H - pad.t - pad.b} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} />
            {(hover === i || i === values.length - 1) && <circle cx={px} cy={py} r="6" fill="var(--bg)" stroke="#7c3aed" strokeWidth="3.5" />}
          </g>
        ))}
        {hover !== null && (
          <g pointerEvents="none">
            <rect x={Math.min(Math.max(pts[hover][0] - 48, 4), W - 100)} y={Math.max(pts[hover][1] - 46, 2)} width="96" height="32" rx="10" fill="#1c1f3e" />
            <text x={Math.min(Math.max(pts[hover][0], 52), W - 52)} y={Math.max(pts[hover][1] - 25, 22)} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
              {values[hover]} {unit}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function BarChart({ values, labels, height = 220 }) {
  const id = useId();
  const [hover, setHover] = useState(null);
  const [boxRef, W] = useWidth(560);
  const H = height;
  const pad = { l: 30, r: 10, t: 22, b: 30 };
  const max = Math.max(2, ...values);
  const niceMax = Math.ceil(max / 2) * 2;
  const slot = (W - pad.l - pad.r) / values.length;
  const bw = Math.min(54, slot * 0.58);
  const y = (v) => pad.t + (1 - v / niceMax) * (H - pad.t - pad.b);
  return (
    <div ref={boxRef}><svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Monthly sessions" style={{ display: "block" }} onMouseLeave={() => setHover(null)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#4f46e5" />
        </linearGradient>
      </defs>
      {[0, niceMax / 2, niceMax].map((tk) => (
        <g key={tk}>
          <line x1={pad.l} x2={W - pad.r} y1={y(tk)} y2={y(tk)} stroke="var(--sh-dark)" strokeOpacity=".7" strokeDasharray="4 6" />
          <text x={pad.l - 8} y={y(tk) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{tk}</text>
        </g>
      ))}
      {values.map((v, i) => {
        const cx = pad.l + slot * i + slot / 2;
        const h = Math.max(v ? 8 : 4, y(0) - y(v));
        return (
          <g key={i} onMouseEnter={() => setHover(i)}>
            <rect x={cx - bw / 2} y={y(0) - h} width={bw} height={h} rx="10" fill={v ? `url(#${id})` : "var(--sh-dark)"} opacity={hover === null || hover === i ? 1 : 0.55} />
            {v > 0 && <text x={cx} y={y(0) - h - 8} textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text-2)">{v}</text>}
            <text x={cx} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--muted)">{labels[i]}</text>
          </g>
        );
      })}
    </svg></div>
  );
}

/** Circular gauge, value 0..1. */
export function Ring({ value = 0, size = 112, stroke = 12, tone = "brand", children }) {
  const id = useId();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  const stops = {
    brand: ["#4f46e5", "#c026d3"],
    aqua: ["#06b6d4", "#4f46e5"],
    sunset: ["#f43f5e", "#f59e0b"],
    mint: ["#10b981", "#06b6d4"],
  }[tone];
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={stops[0]} />
            <stop offset="1" stopColor={stops[1]} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sh-dark)" strokeOpacity=".55" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 1s var(--ease)" }}
        />
      </svg>
      <div className="ring__label">{children}</div>
    </div>
  );
}
