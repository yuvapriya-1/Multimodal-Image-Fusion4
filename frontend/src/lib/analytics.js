import { onCLS, onINP, onLCP } from "web-vitals";

const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID;
const CONSENT_KEY = "fusionscan_cookie_consent";
let initialized = false;

export function hasAnalyticsConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY) === "all";
  } catch {
    return false;
  }
}

export function initAnalytics() {
  if (initialized || !GA_ID || !hasAnalyticsConsent()) return;
  initialized = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID, { anonymize_ip: true, send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);

  const reportVital = ({ name, value, id }) => {
    window.gtag?.("event", name, {
      value: Math.round(name === "CLS" ? value * 1000 : value),
      event_label: id,
      non_interaction: true,
    });
  };
  onCLS(reportVital);
  onINP(reportVital);
  onLCP(reportVital);
}

export function trackPageView(path) {
  if (!GA_ID || !hasAnalyticsConsent()) return;
  initAnalytics();
  window.gtag?.("event", "page_view", { page_path: path });
}

export function trackEvent(name, params = {}) {
  if (!GA_ID || !hasAnalyticsConsent()) return;
  initAnalytics();
  window.gtag?.("event", name, params);
}
