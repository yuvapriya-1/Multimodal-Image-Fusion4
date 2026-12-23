"""FusionScan API.

Run:  uvicorn main:app --reload --port 8000
Docs: http://localhost:8000/docs
"""
from __future__ import annotations

import base64
import json
import logging
import threading
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Literal

import cv2
import numpy as np
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from pydantic import BaseModel, Field

import chat as chat_service
from auth import RateLimiter, User, get_current_user
from config import get_settings
from fusion import FusionEngine, ImageDecodeError, decode_image, to_png
from fusion.pipeline import BAND_ORDER, subband_preview
from store import NotFound

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("fusionscan")

DISCLAIMER = "For research and educational use only. Not for clinical diagnosis."
fuse_limit = RateLimiter("fusion", limit=10)
chat_limit = RateLimiter("chat", limit=20)


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    if s.auth_required or s.use_firebase:
        from firebase_service import init_firebase

        init_firebase(s)
    if s.use_firebase:
        from firebase_service import FirebaseStore

        app.state.store = FirebaseStore()
    else:
        from store import LocalStore

        app.state.store = LocalStore(s.data_dir)
    app.state.engine = FusionEngine(s.feature_layer, s.resnet_weights, s.device, s.working_size, s.softmax_temperature)
    app.state.slots = threading.BoundedSemaphore(s.max_concurrent_fusions)
    log.info("Ready: %s | auth_required=%s | store=%s", app.state.engine.info(), s.auth_required,
             type(app.state.store).__name__)
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title="FusionScan API", version="1.0.0", lifespan=lifespan)
    app.add_middleware(GZipMiddleware, minimum_size=1000)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=s.cors_origin_list,
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response
    app.include_router(router, prefix="/api")

    @app.get("/", include_in_schema=False)
    def root():
        return {"status": "ok", "docs": "/docs"}

    @app.get("/favicon.ico", include_in_schema=False)
    def favicon():
        return Response(status_code=204)

    return app


router = APIRouter()


def _data_url(png: bytes) -> str:
    return "data:image/png;base64," + base64.b64encode(png).decode()


def _read_upload(f: UploadFile, limit_bytes: int, label: str) -> bytes:
    data = f.file.read(limit_bytes + 1)
    if not data:
        raise HTTPException(400, f"The {label} file is empty.")
    if len(data) > limit_bytes:
        raise HTTPException(413, f"The {label} file is larger than {limit_bytes // (1024 * 1024)} MB.")
    return data


def _thumbnail(img: np.ndarray, side: int = 160) -> bytes:
    h, w = img.shape
    scale = side / max(h, w)
    small = cv2.resize(img, (max(1, round(w * scale)), max(1, round(h * scale))), interpolation=cv2.INTER_AREA)
    return to_png(small)


def _store_call(fn, *args):
    try:
        return fn(*args)
    except NotFound:
        raise HTTPException(404, "Not found.")


# ---------------------------------------------------------------- health / meta
@router.get("/health")
def health(request: Request):
    return {"status": "ok", "model": request.app.state.engine.info(), "disclaimer": DISCLAIMER}


@router.get("/languages")
def languages():
    return [{"code": c, "name": en, "native_name": native} for c, (en, native) in chat_service.LANGUAGES.items()]


# ---------------------------------------------------------------- fusion
@router.post("/fuse")
def fuse(
    request: Request,
    ct: UploadFile = File(..., description="CT slice (PNG, JPEG, BMP or TIFF)"),
    mri: UploadFile = File(..., description="MRI slice (PNG, JPEG, BMP or TIFF)"),
    registration: Literal["auto", "none"] = Form("auto"),
    include_subbands: bool = Form(True),
    softmax_temperature: float | None = Form(None, ge=0.01, le=5.0),
    user: User = Depends(fuse_limit),
):
    s = get_settings()
    limit = s.max_upload_mb * 1024 * 1024
    ct_bytes, mri_bytes = _read_upload(ct, limit, "CT"), _read_upload(mri, limit, "MRI")
    try:
        ct_img = decode_image(ct_bytes, s.max_image_side)
        mri_img = decode_image(mri_bytes, s.max_image_side)
    except ImageDecodeError as exc:
        raise HTTPException(422, str(exc))

    engine: FusionEngine = request.app.state.engine
    slots: threading.BoundedSemaphore = request.app.state.slots
    if not slots.acquire(timeout=3):
        raise HTTPException(
            503,
            "The server is busy right now. Please try again in a few seconds.",
            headers={"Retry-After": "5"},
        )
    try:
        out = engine.fuse(ct_img, mri_img, registration=registration, temperature=softmax_temperature)
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    finally:
        slots.release()

    pngs = {"ct": to_png(out.ct), "mri": to_png(out.mri), "fused": to_png(out.fused)}
    if include_subbands:
        for source, bands in out.subbands.items():
            for band in BAND_ORDER:
                pngs[f"{source}_{band}"] = to_png(subband_preview(band, bands[band]))
    thumb = _thumbnail(out.fused)

    record_id = uuid.uuid4().hex
    record = {
        "id": record_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "metrics": out.metrics,
        "timings_ms": out.timings_ms,
        "registration": out.registration,
        "ct_weight_mean": out.ct_weight_mean,
        "params": {
            "registration": registration,
            "softmax_temperature": softmax_temperature or s.softmax_temperature,
            "image_size": list(out.fused.shape[::-1]),
        },
        "model": engine.info(),
        "images": sorted(list(pngs) + ["thumb"]),
        "thumbnail": _data_url(thumb),
        "disclaimer": DISCLAIMER,
    }
    try:
        request.app.state.store.save(user.uid, record, {**pngs, "thumb": thumb})
    except Exception:
        log.exception("Saving the result failed")
        record["saved"] = False  # still return the result the user just waited for
    else:
        record["saved"] = True

    images = {k: _data_url(v) for k, v in pngs.items() if k in ("ct", "mri", "fused")}
    if include_subbands:
        images["subbands"] = {
            source: {band: _data_url(pngs[f"{source}_{band}"]) for band in BAND_ORDER}
            for source in ("ct", "mri", "fused")
        }
    return {**record, "images": images}


# ---------------------------------------------------------------- history
@router.get("/history")
def history(request: Request, limit: int = 50, user: User = Depends(get_current_user)):
    return request.app.state.store.list(user.uid, max(1, min(limit, 200)))


@router.get("/history/{record_id}")
def history_item(record_id: str, request: Request, user: User = Depends(get_current_user)):
    return _store_call(request.app.state.store.get, user.uid, record_id)


@router.get("/history/{record_id}/image/{name}")
def history_image(record_id: str, name: str, request: Request, download: bool = False,
                  user: User = Depends(get_current_user)):
    data = _store_call(request.app.state.store.get_image, user.uid, record_id, name)
    disposition = "attachment" if download else "inline"
    return Response(
        data, media_type="image/png",
        headers={"Content-Disposition": f'{disposition}; filename="fusionscan_{name}.png"',
                 "Cache-Control": "private, max-age=3600"},
    )


@router.delete("/history/{record_id}", status_code=204)
def history_delete(record_id: str, request: Request, user: User = Depends(get_current_user)):
    _store_call(request.app.state.store.delete, user.uid, record_id)
    return Response(status_code=204)


# ---------------------------------------------------------------- chatbot
class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    language: str = Field(default="en", max_length=8)
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)
    context: dict | None = Field(default=None, description="Optional: the metrics of the result being viewed")


@router.post("/chat")
async def chat(req: ChatRequest, user: User = Depends(chat_limit)):
    if req.context is not None and len(json.dumps(req.context)) > 4000:
        raise HTTPException(422, "context is too large.")
    try:
        return await chat_service.answer(
            get_settings(), req.message, req.language, [t.model_dump() for t in req.history], req.context,
        )
    except Exception:
        log.exception("Chat failed")
        raise HTTPException(502, "The assistant is unavailable right now. Please try again.")


app = create_app()
