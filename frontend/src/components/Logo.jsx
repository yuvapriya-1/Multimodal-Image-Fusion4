import { Link } from "react-router";
import { Activity } from "lucide-react";

export default function Logo({ to = "/", onClick, inverted = false }) {
  const body = (
    <>
      <span className="logo__mark">
        <Activity strokeWidth={2.6} />
      </span>
      <span style={inverted ? { color: "#fff" } : undefined}>
        Fusion<b style={inverted ? { background: "none", color: "#7ee7f7", WebkitTextFillColor: "#7ee7f7" } : undefined}>Scan</b>
      </span>
    </>
  );
  return to ? (
    <Link to={to} className="logo" onClick={onClick} aria-label="FusionScan">
      {body}
    </Link>
  ) : (
    <span className="logo">{body}</span>
  );
}
