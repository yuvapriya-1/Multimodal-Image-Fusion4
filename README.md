# FusionScan — Real-Time CT–MRI Image Fusion Platform

**Full-stack medical imaging platform for CT–MRI scan fusion, quality metrics & PDF reports, user history, and multilingual AI assistance (English, Hindi, Telugu).**

[![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)](LICENSE)
[![Python 3.11](https://img.shields.io/badge/Python-3.11-blue.svg)](backend/requirements.txt)
[![React + Vite](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61dafb.svg)](frontend/package.json)

---

## Live Architecture

```mermaid
flowchart LR
    User["User Browser\n(React + Vite)"] -->|HTTPS| Hosting["Frontend Hosting\n(Firebase Hosting / Vercel / Cloudflare)"]
    User -->|Firebase Auth| FBAuth["Firebase Authentication"]
    User -->|Read / Write User Data| Firestore["Cloud Firestore\n(users/{uid}/...)"]
    User -->|Upload / Download Scans| Storage["Firebase Storage\n(users/{uid}/...)"]
    User -->|/api/* + Bearer Token| API["FastAPI Backend on Render\n(Uvicorn + PyTorch + OpenCV)"]
    API -->|Verify ID Token| FBAuth
    API -->|Chat Completions| Groq["Groq API\n(llama-3.3-70b-versatile)"]
```

---

## Key Features

- **CT–MRI Fusion Pipeline**: Automatic image registration (rotation & scale alignment) paired with **Wavelet + ResNet-18** deep feature fusion (early pretrained ResNet-18 layers extract per-subband activity maps across `LL`, `LH`, `HL`, and `HH` with no training required).
- **Interactive Results & Quality Metrics**: Side-by-side viewer, before/after swipe comparison, zoom controls, and SSIM, PSNR, Entropy, and Mutual Information gauges.
- **Rich PDF & JSON Reports**: One-click downloadable A4 PDF reports (`jspdf`) containing CT/MRI/Fused images, metric breakdowns, registration parameters, and disclaimers, plus raw JSON export.
- **Multilingual UI & AI Assistant**: Full English, Hindi, and Telugu support (`i18n/`) with a Groq-powered FusionBot assistant.
- **Production-Ready UX & Resilience**: Code-split routes, Aurora loading animation for slow networks, automatic retry/backoff on transient `503`/`429` responses, GZip compression, SEO (`sitemap.xml`, `robots.txt`, `og-image.png`), cookie consent + optional GA4/Web Vitals analytics, and `/privacy`, `/terms`, and `404` pages.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite, React Router, Aurora Neumorphic CSS, `jspdf` | SPA UI, lazy-loaded routes, PDF reports, i18n (EN/HI/TE), SEO |
| **Backend** | FastAPI, Uvicorn, PyTorch (CPU), OpenCV, PyWavelets | CT–MRI fusion pipeline, GZip, rate limiting, security headers |
| **AI Chat** | Groq API (`llama-3.3-70b-versatile`) | Multilingual imaging workflow assistant |
| **Auth & Storage** | Firebase Auth, Cloud Firestore, Firebase Storage | User authentication, scan history, image storage |
| **Deployment** | Render (`render.yaml` + `backend/Dockerfile`), Firebase Hosting | Dockerized backend (Singapore region) + global CDN frontend |
| **Testing & QA** | Pytest, Selenium, OpenPyXL | Backend unit/API tests & Selenium reports |
| **CI / CD** | GitHub Actions | Automated test runs & Excel artifact uploads |

---

## Project Structure

| Path | Description |
| :--- | :--- |
| `frontend/` | React + Vite app (`src/pages/`, `src/components/`, `src/lib/`, `src/i18n/`, `public/`) |
| `backend/` | FastAPI server (`main.py`, `config.py`, `chat.py`, `auth.py`, `firebase_service.py`, `fusion/`, `Dockerfile`) |
| `render.yaml` | Render Blueprint configuration for deploying `backend/` |
| `testing/` | `test_frontend_selenium.py`, `test_backend_api.py`, and Excel test reports |
| `firestore.rules` | Firestore security rules restricting `users/{uid}/...` to the authenticated owner |
| `storage.rules` | Firebase Storage rules restricting `users/{uid}/...` to the authenticated owner |
| `.github/workflows/ci.yml` | GitHub Actions workflow running test suites and uploading `.xlsx` reports |

---

## Local Development Setup

### 1. Backend (`backend/`)
```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
.\.venv\Scripts\uvicorn.exe main:app --reload --port 8000
```
Backend runs at `http://127.0.0.1:8000` (API docs at `/docs`).

### 2. Frontend (`frontend/`)
```powershell
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:8443` and proxies `/api/*` to `http://localhost:8000`.

---

## Environment Variables

| File | Key Variables | Notes |
| :--- | :--- | :--- |
| `backend/.env` | `GROQ_API_KEY`, `CHAT_MODEL`, `AUTH_REQUIRED`, `USE_FIREBASE`, `FIREBASE_STORAGE_BUCKET`, `CORS_ORIGINS` | Keep `GROQ_API_KEY` secret; set `AUTH_REQUIRED=true` & `USE_FIREBASE=true` in production |
| `frontend/.env` | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_API_URL`, `VITE_GA_MEASUREMENT_ID` | Public Firebase Web SDK config, production `/api` URL, and optional GA4 ID |

---

## Security & Firebase Rules

- **User-Scoped Data**: `firestore.rules` and `storage.rules` allow read/write only when `request.auth != null && request.auth.uid == uid`.
- **HTTP Security Headers**: Backend middleware sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` (over HTTPS).
- **CORS & Rate Limiting**: Restricted to explicit origins in `CORS_ORIGINS`, with per-user rate limits and semaphore load-shedding on `/api/fuse` and `/api/chat`.

---

## Production Deployment (Render + Frontend CDN)

### 1. Backend on Render (`render.yaml` + `backend/Dockerfile`)
1. In **Render Dashboard → New → Blueprint** (or **Web Service → Docker** with Root Directory `backend`), connect this repository.
2. Add your Firebase Admin service account JSON under **Secret Files** as `firebase-service-account.json` (mounted at `/etc/secrets/firebase-service-account.json`).
3. Set environment variables:
   - `CORS_ORIGINS`: your production frontend URL (e.g. `https://your-domain.com`)
   - `FIREBASE_STORAGE_BUCKET`: your Firebase Storage bucket
   - `GROQ_API_KEY`: your Groq API key

### 2. Frontend & Firebase Rules
1. Set `VITE_API_URL=https://<your-render-service>.onrender.com/api` and `VITE_AUTH_DISABLED=false` in `frontend/.env`.
2. Build and deploy `frontend/dist` to Firebase Hosting (or Vercel / Cloudflare Pages):
   ```powershell
   cd frontend
   npm run build
   firebase deploy --only hosting,firestore:rules,storage
   ```

---

## Automated Testing

| Suite | Command | Scope |
| :--- | :--- | :--- |
| **Backend Unit Tests** | `cd backend; pytest -q` | FastAPI endpoints, fusion pipeline, auth & store |
| **Backend Load Suite** | `cd testing; pytest test_backend_api.py -v` | API suite → `testing/backend_report.xlsx` |
| **Frontend Selenium** | `cd testing; pytest test_frontend_selenium.py -v` | E2E UI suite → `testing/selenium_report.xlsx` |

---

## License

Licensed under the [MIT License](LICENSE).
