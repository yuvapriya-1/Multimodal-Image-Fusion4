"""End-to-end CT + MRI fusion: resize -> register -> Haar DWT -> ResNet-18 weights -> inverse DWT."""
from __future__ import annotations

import time
from dataclasses import dataclass, field

import cv2
import numpy as np

from .metrics import compute_metrics
from .register import register
from .resnet_fusion import ResNetFuser
from .wavelet import BAND_ORDER, decompose, reconstruct


@dataclass
class FusionOutput:
    ct: np.ndarray
    mri: np.ndarray  # aligned to the CT
    fused: np.ndarray
    subbands: dict[str, dict[str, np.ndarray]]  # {"ct": {...}, "mri": {...}, "fused": {...}} raw coefficients
    metrics: dict[str, float]
    timings_ms: dict[str, float]
    registration: dict
    ct_weight_mean: dict[str, float] = field(default_factory=dict)


def to_png(img: np.ndarray) -> bytes:
    u8 = (np.clip(img, 0, 1) * 255).round().astype(np.uint8)
    ok, buf = cv2.imencode(".png", u8)
    if not ok:
        raise RuntimeError("PNG encoding failed")
    return buf.tobytes()


def subband_preview(name: str, band: np.ndarray) -> np.ndarray:
    """Scale a wavelet band to [0, 1] for display."""
    if name == "LL":
        lo, hi = float(band.min()), float(band.max())
        return (band - lo) / (hi - lo + 1e-8)
    mag = np.abs(band)
    return np.clip(mag / (float(np.percentile(mag, 99.5)) + 1e-8), 0, 1)


def _resize(img: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    w, h = size
    if (w, h) == (img.shape[1], img.shape[0]):
        return img
    interp = cv2.INTER_AREA if w * h < img.shape[0] * img.shape[1] else cv2.INTER_CUBIC
    return np.clip(cv2.resize(img, (w, h), interpolation=interp), 0, 1)


def _normalise_intensity(img: np.ndarray, name: str) -> np.ndarray:
    lo, hi = float(img.min()), float(np.percentile(img, 99.9))
    if hi - lo < 1e-6:
        raise ValueError(f"The {name} image looks blank (no intensity variation).")
    return np.clip((img - lo) / (hi - lo), 0, 1).astype(np.float32)


class FusionEngine:
    def __init__(self, feature_layer: str, weights: str, device: str, working_size: int, temperature: float):
        self.fuser = ResNetFuser(feature_layer, weights, device, temperature)
        self.working_size = working_size
        self._weights_name = weights

    def info(self) -> dict:
        info = self.fuser.info()
        info["weights"] = self._weights_name
        info["wavelet"] = "haar (1 level)"
        return info

    def fuse(self, ct: np.ndarray, mri: np.ndarray, registration: str = "auto",
             temperature: float | None = None) -> FusionOutput:
        t_all = time.perf_counter()
        timings: dict[str, float] = {}

        # 1. Bring both images to one working size (even sides, needed by the wavelet transform).
        t = time.perf_counter()
        h, w = ct.shape
        scale = min(1.0, self.working_size / max(h, w))
        nh, nw = int(round(h * scale)), int(round(w * scale))
        nh, nw = nh - nh % 2, nw - nw % 2
        ct_r = _normalise_intensity(_resize(ct, (nw, nh)), "CT")
        mri_r = _normalise_intensity(_resize(mri, (nw, nh)), "MRI")
        timings["preprocess_ms"] = (time.perf_counter() - t) * 1000

        # 2. Registration (MRI is aligned to the CT).
        t = time.perf_counter()
        reg = register(ct_r, mri_r, mode=registration)
        mri_a = reg.moving_aligned
        timings["registration_ms"] = (time.perf_counter() - t) * 1000

        # 3. Haar wavelet decomposition.
        t = time.perf_counter()
        ct_bands, mri_bands = decompose(ct_r), decompose(mri_a)
        timings["wavelet_ms"] = (time.perf_counter() - t) * 1000

        # 4. ResNet-18 features -> softmax weights -> fused sub-bands.
        t = time.perf_counter()
        fused_bands, ct_weight_mean = self.fuser.fuse(ct_bands, mri_bands, temperature)
        timings["feature_fusion_ms"] = (time.perf_counter() - t) * 1000

        # 5. Inverse wavelet transform.
        t = time.perf_counter()
        fused = np.clip(reconstruct(fused_bands), 0, 1).astype(np.float32)
        timings["reconstruction_ms"] = (time.perf_counter() - t) * 1000

        # 6. Metrics.
        t = time.perf_counter()
        metrics = compute_metrics(ct_r, mri_a, fused)
        timings["metrics_ms"] = (time.perf_counter() - t) * 1000
        timings["total_ms"] = (time.perf_counter() - t_all) * 1000
        timings = {k: round(v, 1) for k, v in timings.items()}

        return FusionOutput(
            ct=ct_r, mri=mri_a, fused=fused,
            subbands={"ct": ct_bands, "mri": mri_bands, "fused": fused_bands},
            metrics=metrics, timings_ms=timings, registration=reg.summary(),
            ct_weight_mean=ct_weight_mean,
        )


__all__ = ["FusionEngine", "FusionOutput", "to_png", "subband_preview", "BAND_ORDER"]
