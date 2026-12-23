import { Sparkline } from "./Charts";

export default function MetricCard({ icon: Icon, label, value, unit, tone = "brand", spark }) {
  const chip = { brand: "", aqua: "chip-icon--aqua", sunset: "chip-icon--sunset", mint: "chip-icon--mint" }[tone];
  const color = { brand: "#7c3aed", aqua: "#06b6d4", sunset: "#f43f5e", mint: "#10b981" }[tone];
  return (
    <article className="card metric card--hover">
      <div className="metric__top">
        <span className={`chip-icon chip-icon--sm ${chip}`}><Icon /></span>
        <span className="metric__label">{label}</span>
      </div>
      <div className="metric__value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {spark && <div className="metric__spark"><Sparkline values={spark} color={color} /></div>}
    </article>
  );
}
