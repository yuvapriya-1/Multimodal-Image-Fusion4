# FusionScan frontend (v2)

A from-scratch React 19 + Vite interface with a hand-written **neumorphic design system**
(no Tailwind, no UI kit). Languages: **English, हिन्दी (Hindi), తెలుగు (Telugu)**.

## Run

```bash
cd frontend
cp .env.example .env     # fill in the VITE_FIREBASE_* values (or set VITE_AUTH_DISABLED=true for local dev)
npm install
npm run dev              # http://localhost:8443 — /api is proxied to http://localhost:8000
npm run build
```

## Structure

```
src/
  main.jsx, App.jsx, routes.jsx
  styles/       tokens.css (colours, shadows, type) · base.css · neu.css (primitives)
                layout.css (app shell) · pages.css (page styles)
  i18n/         en.js · hi.js · te.js (355 keys each) · index.js
  context/      I18n, Theme (light/dark/system), Auth (Firebase), Toast
  lib/          api.js · firebase.js · hooks.js · format.js
  components/   ui.jsx (Button, Card, Alert, Badge…) · Charts · Dropzone · ScanArt · …
  layouts/      AppLayout (sidebar, topbar, mobile drawer)
  pages/        Landing · Auth · Dashboard · NewFusion · Results · History
                Reports · Profile · Settings · Assistant · Legal · NotFound
```

## Design system

* One surface colour; depth comes from paired light/dark shadows (`--raise`, `--inset`).
* Colour comes from gradients (`--g-brand`, `--g-aqua`, `--g-sunset`, `--g-mint`), glows and icon chips.
* Change the whole look from `src/styles/tokens.css`.
* Dark mode is a second token set (`:root[data-theme="dark"]`).

## Adding a language string

Add the key to `en.js`, `hi.js` and `te.js`, then use `t("your.key", { name })`. Missing keys fall back to English.

## Notes

* Fonts are bundled with `@fontsource` — no Google Fonts requests, works offline.
* Routes and API calls are unchanged from v1, so the backend needs no changes.
* The Selenium tests in `/testing` target the v1 markup and need updating for the new selectors.
