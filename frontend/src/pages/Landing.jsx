import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Check, CheckCircle2, Cpu, Layers, LockKeyhole, Menu, Play, RefreshCw, ShieldCheck, Sparkles, Upload, WandSparkles, X, Activity } from "lucide-react";
import Logo from "@/components/Logo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { HeroViewer } from "@/components/ScanArt";
import { Button } from "@/components/ui";
import { useI18n } from "@/context/I18nContext";
import { useDocumentTitle } from "@/lib/hooks";

const FEATURES = [
  { icon: Upload, k: "f1", tone: "" },
  { icon: RefreshCw, k: "f2", tone: "chip-icon--aqua" },
  { icon: Sparkles, k: "f3", tone: "chip-icon--sunset" },
  { icon: WandSparkles, k: "f4", tone: "chip-icon--mint" },
];

export default function Landing() {
  const { t } = useI18n();
  const [menu, setMenu] = useState(false);
  useDocumentTitle();
  const links = [
    ["#home", "landing.nav.home"],
    ["#features", "landing.nav.features"],
    ["#workflow", "landing.nav.how"],
    ["#technology", "landing.nav.tech"],
    ["#about", "landing.nav.about"],
  ];

  return (
    <div className="landing">
      <header className="lnav">
        <Logo />
        <nav className={`lnav__links ${menu ? "open" : ""}`} aria-label="Sections">
          {links.map(([href, key]) => (
            <a key={href} href={href} onClick={() => setMenu(false)}>{t(key)}</a>
          ))}
        </nav>
        <div className="lnav__actions">
          <LanguageSwitcher />
          <ThemeToggle />
          <Link to="/login" className="lnav__login">{t("landing.login")}</Link>
          <Button to="/signup" variant="primary" size="sm" className="lnav__cta">
            {t("landing.getStarted")} <ArrowRight />
          </Button>
          <button className="icon-btn lnav__burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <main>
        {/* ---------------- hero ---------------- */}
        <section id="home" className="hero">
          <div className="hero__copy rise">
            <span className="pill"><Sparkles size={15} /> {t("landing.hero.badge")}</span>
            <h1>
              {t("landing.hero.l1")} <br />
              {t("landing.hero.l2")} <br />
              <span className="grad-text">{t("landing.hero.l3")}</span>
            </h1>
            <p>{t("landing.hero.text")}</p>
            <div className="hero__cta">
              <Button to="/signup" variant="primary" size="lg">{t("landing.hero.cta1")} <ArrowRight /></Button>
              <a
                href="#features"
                className="link-arrow"
                style={{ padding: "0 8px" }}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <Play size={15} /> {t("landing.hero.cta2")}
              </a>
            </div>
            <ul className="trust">
              <li><ShieldCheck /> {t("landing.trust1")}</li>
              <li><LockKeyhole /> {t("landing.trust2")}</li>
              <li><CheckCircle2 /> {t("landing.trust3")}</li>
            </ul>
          </div>

          <div className="hero__art rise" style={{ animationDelay: "0.12s" }}>
            <HeroViewer labels={{ title: t("landing.viewer"), ct: t("landing.ct"), mri: t("landing.mri"), fused: t("landing.fused") }} />
            <div className="float-chip float-chip--a">
              <span className="chip-icon chip-icon--sm chip-icon--mint"><Activity /></span>
              <div><small>{t("landing.chip1.k")}</small><strong>{t("landing.chip1.v")}</strong></div>
              <CheckCircle2 className="ok" />
            </div>
            <div className="float-chip float-chip--b">
              <span className="chip-icon chip-icon--sm"><ShieldCheck /></span>
              <div><strong>{t("landing.chip2.k")}</strong><small>{t("landing.chip2.v")}</small></div>
            </div>
          </div>
        </section>

        {/* ---------------- stats ---------------- */}
        <section className="stats" aria-label="Highlights">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card stat">
              <strong className="grad-text">{t(`landing.stat${n}.v`)}</strong>
              <span>{t(`landing.stat${n}.k`)}</span>
            </div>
          ))}
        </section>

        {/* ---------------- features ---------------- */}
        <section id="features" className="section">
          <div className="section__head">
            <span className="eyebrow">{t("landing.features.eyebrow")}</span>
            <h2>{t("landing.features.title")}</h2>
            <p>{t("landing.features.text")}</p>
          </div>
          <div className="grid grid--4">
            {FEATURES.map(({ icon: Icon, k, tone }, i) => (
              <article key={k} className="card card--hover feature">
                <span className="feature__no">0{i + 1}</span>
                <span className={`chip-icon ${tone}`}><Icon /></span>
                <h3>{t(`landing.${k}.t`)}</h3>
                <p>{t(`landing.${k}.d`)}</p>
                <a href="#workflow">{t("landing.learn")} <ArrowRight size={16} /></a>
              </article>
            ))}
          </div>
        </section>

        {/* ---------------- workflow ---------------- */}
        <section id="workflow" className="section">
          <div className="section__head">
            <span className="eyebrow">{t("landing.how.eyebrow")}</span>
            <h2>{t("landing.how.title")}</h2>
            <p>{t("landing.how.text")}</p>
          </div>
          <ol className="steps card">
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n}>
                <span className="steps__num">{n}</span>
                <strong>{t(`landing.step${n}`)}</strong>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------------- technology ---------------- */}
        <section id="technology" className="section tech">
          <div className="tech__copy">
            <span className="eyebrow">{t("landing.tech.eyebrow")}</span>
            <h2>{t("landing.tech.title")}</h2>
            <p>{t("landing.tech.text")}</p>
            <Button to="/signup" variant="aqua">{t("landing.tech.cta")} <ArrowRight /></Button>
          </div>
          <ul className="card tech__list">
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n}>
                <span className="tech__no">0{n}</span>
                <div><strong>{t(`landing.tech${n}.t`)}</strong><small>{t(`landing.tech${n}.d`)}</small></div>
                <span className="tech__check"><Check /></span>
              </li>
            ))}
          </ul>
          <article className="card tech-compare">
            <div className="tech-compare__head">
              <h3>{t("landing.tech.cmp.title")}</h3>
              <span className="pill">{t("landing.tech.cmp.badge")}</span>
            </div>
            <div className="tech-bars">
              <div className="tech-bar">
                <div className="tech-bar__row">
                  <strong>{t("landing.tech.cmp.resnet")}</strong>
                  <span>{t("landing.tech.cmp.resnetVal")}</span>
                </div>
                <div className="meter"><i style={{ width: "8%" }} /></div>
              </div>
              <div className="tech-bar">
                <div className="tech-bar__row">
                  <strong>{t("landing.tech.cmp.vgg")}</strong>
                  <span>{t("landing.tech.cmp.vggVal")}</span>
                </div>
                <div className="meter tech-bar__vgg"><i style={{ width: "100%" }} /></div>
              </div>
            </div>
            <p className="tech-compare__note">{t("landing.tech.cmp.p1")}</p>
            <p className="tech-compare__note">{t("landing.tech.cmp.p2")}</p>
            <small className="tech-compare__cite">{t("landing.tech.cmp.cite")}</small>
          </article>
        </section>

        {/* ---------------- CTA ---------------- */}
        <section id="about" className="cta">
          <div className="cta__orb" />
          <div className="cta__text">
            <span className="eyebrow eyebrow--light">{t("landing.cta.eyebrow")}</span>
            <h2>{t("landing.cta.title")}</h2>
            <p>{t("landing.cta.text")}</p>
          </div>
          <Link to="/signup" className="btn btn--lg cta__btn">{t("landing.cta.button")} <ArrowRight /></Link>
        </section>
      </main>

      <footer className="lfoot">
        <div className="lfoot__top">
          <div>
            <Logo />
            <p>{t("landing.footer.tag")}</p>
          </div>
          <div>
            <h4>{t("landing.footer.platform")}</h4>
            <a href="#features">{t("landing.nav.features")}</a>
            <a href="#workflow">{t("landing.nav.how")}</a>
            <a href="#technology">{t("landing.nav.tech")}</a>
          </div>
          <div>
            <h4>{t("landing.footer.legal")}</h4>
            <Link to="/privacy">{t("landing.footer.privacy")}</Link>
            <Link to="/terms">{t("landing.footer.terms")}</Link>
          </div>
        </div>
        <p className="lfoot__note">{t("landing.footer.note")}</p>
      </footer>
    </div>
  );
}
