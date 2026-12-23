import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Bell, BarChart3, Bot, CircleUserRound, FileText, History, House, LogOut, Menu, Plus, Search, Settings, Sparkles, X } from "lucide-react";
import Logo from "@/components/Logo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { displayNameOf, initialsOf } from "@/lib/format";

const NAV = [
  { to: "/app", key: "nav.dashboard", icon: House, end: true },
  { to: "/app/new-fusion", key: "nav.newFusion", icon: Plus },
  { to: "/app/results", key: "nav.results", icon: FileText },
  { to: "/app/history", key: "nav.history", icon: History },
  { to: "/app/reports", key: "nav.reports", icon: BarChart3 },
  { to: "/app/profile", key: "nav.profile", icon: CircleUserRound },
  { to: "/app/settings", key: "nav.settings", icon: Settings },
  { to: "/app/bot", key: "nav.assistant", icon: Bot },
];

export default function AppLayout() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [bell, setBell] = useState(false);
  const bellRef = useRef(null);

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!bell) return;
    const on = (e) => !bellRef.current?.contains(e.target) && setBell(false);
    document.addEventListener("mousedown", on);
    return () => document.removeEventListener("mousedown", on);
  }, [bell]);

  const current =
    [...NAV].sort((a, b) => b.to.length - a.to.length).find((n) => location.pathname === n.to || location.pathname.startsWith(n.to + "/")) ?? NAV[0];

  const search = (e) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get("q")?.toString().trim();
    navigate(q ? `/app/history?q=${encodeURIComponent(q)}` : "/app/history");
  };

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Primary">
        <div className="sidebar__brand" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Logo to="/app" />
          <button className="icon-btn icon-btn--sm menu-btn" style={{ display: open ? "grid" : "none" }} onClick={() => setOpen(false)} aria-label={t("shell.closeMenu")}>
            <X />
          </button>
        </div>
        <div className="sidebar__label">{t("nav.workspace")}</div>
        <nav className="sidebar__nav">
          {NAV.map(({ to, key, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive || (to !== "/app" && location.pathname.startsWith(to + "/")) ? "active" : ""}`}>
              <span className="nav-ico"><Icon /></span>
              {t(key)}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__foot">
          <div className="assist-card">
            <strong>{t("shell.helpTitle")}</strong>
            <p>{t("shell.helpText")}</p>
            <NavLink to="/app/bot"><Sparkles size={14} /> {t("shell.helpCta")}</NavLink>
          </div>
          <div className="user-chip">
            <span className="avatar avatar--sm">{initialsOf(user)}</span>
            <div className="user-chip__meta">
              <strong>{displayNameOf(user)}</strong>
              <small>{user?.email ?? t("shell.localDev")}</small>
            </div>
            <button
              className="icon-btn icon-btn--sm icon-btn--danger"
              aria-label={t("shell.signOut")}
              title={t("shell.signOut")}
              onClick={async () => {
                await logout();
                navigate("/login", { replace: true });
              }}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </aside>
      <div className={`scrim ${open ? "open" : ""}`} onClick={() => setOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label={t("shell.openMenu")}>
            <Menu />
          </button>
          <div className="topbar__title">
            <small>{t("nav.workspace")}</small>
            <h1>{t(current.key)}</h1>
          </div>
          <form className="input input--sm topbar__search" role="search" onSubmit={search}>
            <Search />
            <input name="q" type="search" placeholder={t("shell.search")} aria-label={t("shell.search")} />
          </form>
          <div className="topbar__actions">
            <LanguageSwitcher />
            <ThemeToggle />
            <div className="lang" ref={bellRef}>
              <button className="icon-btn" aria-label={t("shell.notifications")} aria-expanded={bell} onClick={() => setBell((b) => !b)}>
                <Bell />
              </button>
              {bell && (
                <div className="lang__menu" style={{ minWidth: 250, padding: 18 }}>
                  <strong style={{ fontSize: "var(--fs-sm)" }}>{t("shell.notifications")}</strong>
                  <p style={{ color: "var(--muted)", fontSize: "var(--fs-sm)", marginTop: 6 }}>{t("shell.noNotifications")}</p>
                </div>
              )}
            </div>
            <NavLink to="/app/profile" className="avatar" aria-label={t("nav.profile")}>{initialsOf(user)}</NavLink>
          </div>
        </header>
        <main className="content" key={location.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
