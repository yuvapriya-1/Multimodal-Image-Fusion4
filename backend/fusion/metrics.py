"""Image quality metrics. All images are float arrays in [0, 1] with identical shape."""
import cv2
import numpy as np
from skimage.metrics import structural_similarity


def entropy(img: np.ndarray, bins: int = 256) -> float:
    hist, _ = np.histogram(img, bins=bins, range=(0.0, 1.0))
    p = hist / max(hist.sum(), 1)
    p = p[p > 0]
    return float(-(p * np.log2(p)).sum())


def mutual_information(a: np.ndarray, b: np.ndarray, bins: int = 64) -> float:
    joint, _, _ = np.histogram2d(a.ravel(), b.ravel(), bins=bins, range=[[0, 1], [0, 1]])
    total = joint.sum()
    if total == 0:
        return 0.0
    p = joint / total
    px = p.sum(axis=1, keepdims=True)
    py = p.sum(axis=0, keepdims=True)
    nz = p > 0
    return float((p[nz] * np.log2(p[nz] / (px @ py)[nz])).sum())


def psnr(a: np.ndarray, b: np.ndarray) -> float:
    mse = float(np.mean((a.astype(np.float64) - b.astype(np.float64)) ** 2))
    return 99.0 if mse < 1e-12 else float(10 * np.log10(1.0 / mse))


def spatial_frequency(img: np.ndarray) -> float:
    rf = np.sqrt(np.mean(np.diff(img, axis=1) ** 2))
    cf = np.sqrt(np.mean(np.diff(img, axis=0) ** 2))
    return float(np.sqrt(rf**2 + cf**2))


# --- Qabf (Xydeas & Petrovic edge-preservation metric) ---
_TG, _KG, _DG = 0.9994, -15.0, 0.5
_TA, _KA, _DA = 0.9879, -22.0, 0.8


def _gradient(img: np.ndarray):
    img = img.astype(np.float64)
    gx = cv2.Sobel(img, cv2.CV_64F, 1, 0, ksize=3)
    gy = cv2.Sobel(img, cv2.CV_64F, 0, 1, ksize=3)
    mag = np.hypot(gx, gy)
    ang = np.arctan(gy / np.where(gx == 0, 1e-10, gx))
    return mag, ang


def _edge_preservation(src: np.ndarray, fused: np.ndarray):
    gs, as_ = _gradient(src)
    gf, af = _gradient(fused)
    eps = 1e-12
    rel = np.where(gs > gf, gf / (gs + eps), np.where(gs < gf, gs / (gf + eps), 1.0))
    ang = 1.0 - np.abs(as_ - af) / (np.pi / 2)
    q_g = _TG / (1.0 + np.exp(_KG * (rel - _DG)))
    q_a = _TA / (1.0 + np.exp(_KA * (ang - _DA)))
    return q_g * q_a, gs


def qabf(a: np.ndarray, b: np.ndarray, fused: np.ndarray) -> float:
    qa, wa = _edge_preservation(a, fused)
    qb, wb = _edge_preservation(b, fused)
    denom = wa.sum() + wb.sum()
    return float((qa * wa + qb * wb).sum() / denom) if denom > 0 else 0.0


def compute_metrics(ct: np.ndarray, mri: np.ndarray, fused: np.ndarray) -> dict[str, float]:
    ssim_ct = structural_similarity(ct, fused, data_range=1.0)
    ssim_mri = structural_similarity(mri, fused, data_range=1.0)
    psnr_ct, psnr_mri = psnr(ct, fused), psnr(mri, fused)
    out = {
        "ssim_ct": ssim_ct,
        "ssim_mri": ssim_mri,
        "ssim_avg": (ssim_ct + ssim_mri) / 2,
        "psnr_ct": psnr_ct,
        "psnr_mri": psnr_mri,
        "psnr_avg": (psnr_ct + psnr_mri) / 2,
        "entropy": entropy(fused),
        "mutual_information": mutual_information(fused, ct) + mutual_information(fused, mri),
        "qabf": qabf(ct, mri, fused),
        "spatial_frequency": spatial_frequency(fused),
    }
    return {k: round(float(v), 4) for k, v in out.items()}
