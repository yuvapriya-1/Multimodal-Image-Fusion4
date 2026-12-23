import { useId } from "react";

const PALETTE = {
  ct: { skull: "#e6ebff", brainA: "#aab4e6", brainB: "#232a66", accent: "#8ea0ff" },
  mri: { skull: "#7b5aa8", brainA: "#ffd4ec", brainB: "#4b1d6e", accent: "#ff8fc8" },
  fused: { skull: "#cfe9ff", brainA: "#b6f3ff", brainB: "#3a1c78", accent: "#c084fc" },
};

/** A stylised axial brain slice. Purely decorative, drawn with SVG. */
export function ScanDisc({ kind = "ct", size = "100%" }) {
  const id = useId().replace(/:/g, "");
  const p = PALETTE[kind];
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}bg`} cx="50%" cy="45%" r="70%">
          <stop offset="0" stopColor="#1a1f55" />
          <stop offset="1" stopColor="#090b25" />
        </radialGradient>
        <radialGradient id={`${id}br`} cx="50%" cy="48%" r="55%">
          <stop offset="0" stopColor={p.brainA} />
          <stop offset="1" stopColor={p.brainB} />
        </radialGradient>
        <filter id={`${id}n`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency={kind === "ct" ? 0.06 : 0.09} numOctaves="3" seed={kind === "mri" ? 7 : kind === "fused" ? 11 : 3} />
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.4 -0.45" />
        </filter>
        <clipPath id={`${id}c`}>
          <ellipse cx="100" cy="102" rx="63" ry="76" />
        </clipPath>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22d3ee" />
          <stop offset=".5" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#f472b6" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="98" fill={`url(#${id}bg)`} />
      {/* skull */}
      <ellipse cx="100" cy="102" rx="76" ry="90" fill="none" stroke={p.skull} strokeWidth={kind === "ct" ? 7 : 4} opacity={kind === "mri" ? 0.55 : 0.95} />
      {/* brain */}
      <ellipse cx="100" cy="102" rx="63" ry="76" fill={`url(#${id}br)`} />
      <g clipPath={`url(#${id}c)`}>
        <rect width="200" height="200" filter={`url(#${id}n)`} opacity={kind === "ct" ? 0.28 : 0.5} />
        {/* gyri */}
        {[-46, -28, -10, 8, 26, 44, 60].map((dy, i) => (
          <path key={i} d={`M${40 + (i % 2) * 6} ${102 + dy} q14 -12 28 0 t28 0 t28 0 t26 0`} fill="none" stroke={p.accent} strokeOpacity={kind === "ct" ? 0.18 : 0.38} strokeWidth="2.2" strokeLinecap="round" />
        ))}
        {/* midline + ventricles */}
        <path d="M100 30 V176" stroke="#0a0b26" strokeOpacity=".55" strokeWidth="2.6" />
        <path d="M100 82 c-18 -4 -22 22 -10 30 c8 4 10 -8 10 -14 c0 6 2 18 10 14 c12 -8 8 -34 -10 -30z" fill="#070820" opacity=".72" />
        {kind === "fused" && <ellipse cx="100" cy="102" rx="63" ry="76" fill={`url(#${id}f)`} opacity=".4" style={{ mixBlendMode: "screen" }} />}
      </g>
      {kind === "fused" && <ellipse cx="100" cy="102" rx="76" ry="90" fill="none" stroke={`url(#${id}f)`} strokeWidth="4" opacity=".95" />}
    </svg>
  );
}

/** Large decorative fusion viewer used on the landing page. */
export function HeroViewer({ labels }) {
  return (
    <div className="hero-viewer" aria-hidden="true">
      <div className="hero-viewer__bar">
        <span className="dots"><i /><i /><i /></span>
        <b>{labels.title}</b>
        <span className="hero-viewer__zoom">100%</span>
      </div>
      <div className="hero-viewer__grid">
        <figure><ScanDisc kind="ct" /><figcaption>{labels.ct}</figcaption></figure>
        <figure><ScanDisc kind="mri" /><figcaption>{labels.mri}</figcaption></figure>
        <figure className="is-fused"><ScanDisc kind="fused" /><figcaption>{labels.fused}</figcaption></figure>
      </div>
      <div className="hero-viewer__bars">
        <i style={{ width: "86%" }} /><i style={{ width: "64%" }} /><i style={{ width: "92%" }} />
      </div>
    </div>
  );
}
