# FusionScan backend

FastAPI service for CT + MRI image fusion: Procrustes/SVD registration, Haar wavelet decomposition,
pretrained ResNet-18 features with softmax weighting, inverse wavelet reconstruction, quality metrics,
result history (local disk or Firebase), and a multilingual help chatbot (FusionBot).

> For research and educational use only. Not for clinical diagnosis.

## Run it

```bash
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # defaults work for local development
uvicorn main:app --reload --port 8000
```

Interactive docs: http://localhost:8000/docs. The first start downloads the ImageNet ResNet-18
weights (about 45 MB) and caches them.

Try it without real scans:

```bash
python -m tests.phantom        # writes demo_ct.png and demo_mri.png (MRI deliberately misaligned)
curl -F ct=@demo_ct.png -F mri=@demo_mri.png http://localhost:8000/api/fuse | python -m json.tool | head -40
```

Tests: `pip install -r requirements-dev.txt && pytest -q`

## Endpoints (all under `/api`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Status and model info |
| GET | `/languages` | Language codes with English and native names (for the language switcher) |
| POST | `/fuse` | multipart: `ct`, `mri`; optional `registration` (`auto`/`none`), `include_subbands`, `softmax_temperature` |
| GET | `/history` | Your past fusions (metrics + small thumbnail) |
| GET | `/history/{id}` | One record |
| GET | `/history/{id}/image/{name}?download=true` | PNG: `ct`, `mri`, `fused`, `thumb`, `ct_LL`, `fused_HH`, ... |
| DELETE | `/history/{id}` | Delete a record and its images |
| POST | `/chat` | `{message, language, history[], context?}` -> `{reply, language, mode}` |

`POST /fuse` returns the metrics (SSIM for CT and MRI, PSNR, entropy, mutual information, Qabf,
spatial frequency), per-step timings, registration details, and the images as base64 PNG data URLs
(CT, aligned MRI, fused, and the 4x3 wavelet sub-band previews for the 2x2 LL/LH/HL/HH view).

`POST /chat`: send the language code from `/languages` (`en`, `hi`, `ta`, `te`, `mr`, `bn`, `kn`, `ml`, `gu`, `es`, `fr`).
Pass `context` (for example the `metrics` object of the result on screen) so the bot can explain the
user's own numbers. The "?" buttons in the UI can just prefill `message`. Without `ANTHROPIC_API_KEY`
it falls back to a small English-only FAQ (`mode: "offline-faq"`).

## Auth and Firebase

- **Local development (default):** `AUTH_REQUIRED=false`, `USE_FIREBASE=false`. No login; results are saved in `./data`.
- **Production:** set `AUTH_REQUIRED=true`. The React app signs in with Firebase Auth and sends
  `Authorization: Bearer <ID token>`; the backend verifies it with `firebase-admin`.
  Download a service account key (Firebase console -> Project settings -> Service accounts) and set
  `FIREBASE_CREDENTIALS_PATH`.
- **Firebase storage:** `USE_FIREBASE=true` plus `FIREBASE_STORAGE_BUCKET` saves metadata in
  Firestore (`users/{uid}/fusions/{id}`) and images in Cloud Storage (`users/{uid}/fusions/{id}/*.png`).
- The Admin SDK bypasses security rules, so deny all direct client access and let only this backend read or write:

  ```
  // Firestore rules
  rules_version = '2';
  service cloud.firestore { match /databases/{db}/documents { match /{document=**} { allow read, write: if false; } } }
  // Storage rules
  rules_version = '2';
  service firebase.storage { match /b/{bucket}/o { match /{allPaths=**} { allow read, write: if false; } } }
  ```
- History images are served by the API (not public URLs). In React, fetch them with the auth header and
  use `URL.createObjectURL(blob)`; a plain `<img src>` cannot send the token.

## How the pipeline maps to the paper

| Step | Code |
|---|---|
| Registration (Procrustes + SVD on head-outline landmarks) | `fusion/register.py` |
| 1-level 2D Haar DWT -> LL, LH, HL, HH | `fusion/wavelet.py` |
| ResNet-18 (ImageNet weights, up to `layer1`), channel energy -> softmax weights -> weighted sub-bands | `fusion/resnet_fusion.py` |
| Inverse DWT, metrics, timing | `fusion/pipeline.py`, `fusion/metrics.py` |

Choices the paper leaves open: the softmax runs across CT and MRI (per pixel, per sub-band) with a
temperature (`SOFTMAX_TEMPERATURE`, default 0.2, lower = more winner-takes-all), activity maps get a 3x3
smoothing, and the weight maps are upsampled bilinearly to the sub-band size. `FEATURE_LAYER` can be
`conv1`, `layer1` (default) or `layer2` for experiments.

## Things to know

- **Parameter count:** the full ResNet-18 has 11.69M parameters, but only the layers up to `layer1`
  run here (about 0.16M parameters). `/health` reports both. The same applies to VGG19 layers 1-4 in the
  baseline, so compare the layers actually used when you write up speed and memory results.
- **Registration is coarse** (similarity transform from the head outline). It is skipped automatically if
  the pair already looks aligned, and `registration=none` turns it off for pre-registered datasets.
  Slices from different anatomical levels cannot be fixed by it.
- Inputs: PNG, JPEG, BMP or TIFF (8 or 16 bit), up to `MAX_UPLOAD_MB`. DICOM is not supported yet
  (convert slices to PNG, or add `pydicom` in `fusion/io.py`).
- Rate limits (10 fusions and 20 chat messages per minute per user) are in memory, per process.
- Fusion runs on CPU by default and uses a CUDA GPU automatically if one is available.

## Frontend

The React app lives in `../frontend` (see `../README.md`). It proxies `/api` to this server during development.
`CORS_ORIGINS` already includes the Vite dev ports (5173 and 8443); add your production origin when you deploy.
