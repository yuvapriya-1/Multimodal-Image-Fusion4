"""Coarse CT/MRI registration with Procrustes analysis (SVD), as in the baseline paper.

The paper's formulas operate on point sets, so this module extracts landmark points from
the outline of the head in both images, then solves for scale, rotation and translation:

    X0 = X - mu_X, Y0 = Y - mu_Y            (centre)
    A  = X0^T Y0 = U S V^T                   (SVD)
    T  = V U^T,  b = trace(S) * |X0| / |Y0|, c = mu_X - b * mu_Y T

Head outlines are close to symmetric, so several rotations fit the outline about equally
well (for example the image upside down). Candidate alignments are therefore ranked by
mutual information between the two images, and "no transform" is always a candidate, so a
pair that is already registered is left untouched.
"""
from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

from .metrics import mutual_information

N_LANDMARKS = 256
TOP_K = 6
MI_MARGIN = 0.01  # a transform must beat "do nothing" by at least this much (bits)


@dataclass
class RegistrationResult:
    moving_aligned: np.ndarray
    applied: bool
    method: str
    scale: float = 1.0
    rotation_deg: float = 0.0
    translation_px: tuple[float, float] = (0.0, 0.0)
    overlap_before: float = 0.0
    overlap_after: float = 0.0
    mi_before: float = 0.0
    mi_after: float = 0.0
    note: str = ""

    def summary(self) -> dict:
        return {
            "applied": self.applied,
            "method": self.method,
            "scale": round(self.scale, 4),
            "rotation_deg": round(self.rotation_deg, 2),
            "translation_px": [round(self.translation_px[0], 2), round(self.translation_px[1], 2)],
            "overlap_before": round(self.overlap_before, 4),
            "overlap_after": round(self.overlap_after, 4),
            "mutual_information_before": round(self.mi_before, 4),
            "mutual_information_after": round(self.mi_after, 4),
            "note": self.note,
        }


def _foreground(img: np.ndarray):
    """Filled head mask and its outer contour (x, y points), or (None, None)."""
    u8 = (np.clip(img, 0, 1) * 255).astype(np.uint8)
    blur = cv2.GaussianBlur(u8, (5, 5), 0)
    thr = max(0.05, 0.12 * float(np.percentile(img, 99))) * 255
    mask = (blur > thr).astype(np.uint8)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel, iterations=2)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not contours:
        return None, None
    biggest = max(contours, key=cv2.contourArea)
    if len(biggest) < 20:
        return None, None
    filled = np.zeros_like(mask)
    cv2.drawContours(filled, [biggest], -1, 1, thickness=-1)
    return filled.astype(bool), biggest[:, 0, :].astype(np.float64)


def _resample(contour: np.ndarray, n: int) -> np.ndarray:
    closed = np.vstack([contour, contour[:1]])
    seg = np.linalg.norm(np.diff(closed, axis=0), axis=1)
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    targets = np.linspace(0.0, cum[-1], n, endpoint=False)
    return np.stack([np.interp(targets, cum, closed[:, 0]), np.interp(targets, cum, closed[:, 1])], axis=1)


def _signed_area(pts: np.ndarray) -> float:
    x, y = pts[:, 0], pts[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def procrustes(X: np.ndarray, Y: np.ndarray):
    """Similarity transform mapping Y onto X. Returns (b, T, c, disparity); Y' = b * Y @ T + c."""
    mu_x, mu_y = X.mean(axis=0), Y.mean(axis=0)
    X0, Y0 = X - mu_x, Y - mu_y
    norm_x, norm_y = np.linalg.norm(X0), np.linalg.norm(Y0)
    A = (X0 / norm_x).T @ (Y0 / norm_y)
    U, S, Vt = np.linalg.svd(A)
    V = Vt.T
    T = V @ U.T
    if np.linalg.det(T) < 0:  # forbid mirror images
        V[:, -1] *= -1
        S = S.copy()
        S[-1] *= -1
        T = V @ U.T
    b = float(S.sum() * norm_x / norm_y)
    c = mu_x - b * (mu_y @ T)
    disparity = float(1.0 - S.sum() ** 2)
    return b, T, c, disparity


def _affine(b: float, T: np.ndarray, c: np.ndarray) -> np.ndarray:
    return np.hstack([b * T.T, c.reshape(2, 1)]).astype(np.float64)


def _iou(a: np.ndarray, b: np.ndarray) -> float:
    union = np.logical_or(a, b).sum()
    return float(np.logical_and(a, b).sum() / union) if union else 0.0


def _region_mi(ref: np.ndarray, mov: np.ndarray, region: np.ndarray) -> float:
    if region.sum() < 100:
        return 0.0
    return mutual_information(ref[region], mov[region], bins=32)


def register(reference: np.ndarray, moving: np.ndarray, mode: str = "auto") -> RegistrationResult:
    """Align `moving` to `reference` (same shape, floats in [0, 1])."""
    h, w = reference.shape
    ref_mask, ref_contour = _foreground(reference)
    mov_mask, mov_contour = _foreground(moving)

    if ref_mask is None or mov_mask is None:
        return RegistrationResult(moving, False, mode, note="Could not find the head outline in one of the images.")

    region0 = ref_mask | mov_mask
    iou_before = _iou(ref_mask, mov_mask)
    mi_before = _region_mi(reference, moving, region0)

    if mode == "none":
        return RegistrationResult(
            moving, False, "none", overlap_before=iou_before, overlap_after=iou_before,
            mi_before=mi_before, mi_after=mi_before, note="Registration skipped by request.",
        )

    X = _resample(ref_contour, N_LANDMARKS)
    Y = _resample(mov_contour, N_LANDMARKS)
    if _signed_area(X) * _signed_area(Y) < 0:
        Y = Y[::-1]

    # Try every starting point of the contour; keep a handful of distinct best fits.
    fits = sorted((procrustes(X, np.roll(Y, s, axis=0))[3], s) for s in range(N_LANDMARKS))
    chosen: list[int] = []
    for _, shift in fits:
        gap = N_LANDMARKS // 16
        if all(min(abs(shift - o), N_LANDMARKS - abs(shift - o)) > gap for o in chosen):
            chosen.append(shift)
        if len(chosen) == TOP_K:
            break

    best = None
    for shift in chosen:
        b, T, c, _ = procrustes(X, np.roll(Y, shift, axis=0))
        if not 0.4 < b < 2.5:
            continue
        M = _affine(b, T, c)
        warped = cv2.warpAffine(moving, M, (w, h), flags=cv2.INTER_LINEAR)
        warped_mask = cv2.warpAffine(mov_mask.astype(np.uint8), M, (w, h), flags=cv2.INTER_NEAREST).astype(bool)
        region = ref_mask | warped_mask
        mi = _region_mi(reference, warped, region)
        if best is None or mi > best["mi"]:
            best = {"mi": mi, "M": M, "b": b, "warped": warped, "iou": _iou(ref_mask, warped_mask)}

    if best is None or best["mi"] <= mi_before + MI_MARGIN:
        return RegistrationResult(
            moving, False, "procrustes", overlap_before=iou_before, overlap_after=iou_before,
            mi_before=mi_before, mi_after=mi_before,
            note="Images already look aligned; no transform applied.",
        )

    M = best["M"]
    return RegistrationResult(
        moving_aligned=np.clip(best["warped"], 0, 1).astype(np.float32),
        applied=True,
        method="procrustes",
        scale=best["b"],
        rotation_deg=float(np.degrees(np.arctan2(M[1, 0], M[0, 0]))),  # image coords, y points down
        translation_px=(float(M[0, 2]), float(M[1, 2])),
        overlap_before=iou_before,
        overlap_after=best["iou"],
        mi_before=mi_before,
        mi_after=best["mi"],
        note="Scale, rotation and translation were corrected.",
    )
