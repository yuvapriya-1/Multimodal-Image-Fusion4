"""Synthetic CT/MRI head slices for testing and demos. No real patient data.

    python -m tests.phantom          # writes demo_ct.png and demo_mri.png (MRI is misaligned on purpose)
"""
import cv2
import numpy as np

# label: 0 air, 1 skull, 2 scalp, 3 brain, 4 ventricle, 5 lesion
_CT = {0: 0.0, 1: 0.95, 2: 0.35, 3: 0.42, 4: 0.20, 5: 0.50}
_MRI = {0: 0.0, 1: 0.08, 2: 0.70, 3: 0.50, 4: 0.12, 5: 0.85}


def _labels(size: int) -> np.ndarray:
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    cx = cy = size / 2

    def ellipse(a, b, x0, y0):
        return ((xx - x0) / a) ** 2 + ((yy - y0) / b) ** 2 <= 1

    lab = np.zeros((size, size), np.uint8)
    lab[ellipse(0.40 * size, 0.44 * size, cx, cy)] = 2
    lab[ellipse(0.05 * size, 0.07 * size, cx, cy - 0.45 * size)] = 2  # "nose": breaks symmetry
    lab[ellipse(0.37 * size, 0.41 * size, cx, cy)] = 1
    lab[ellipse(0.33 * size, 0.37 * size, cx, cy)] = 3
    lab[ellipse(0.05 * size, 0.11 * size, cx - 0.06 * size, cy - 0.02 * size)] = 4
    lab[ellipse(0.05 * size, 0.11 * size, cx + 0.06 * size, cy - 0.02 * size)] = 4
    lab[ellipse(0.07 * size, 0.07 * size, cx + 0.17 * size, cy + 0.12 * size)] = 5
    return lab


def make_pair(size: int = 256, seed: int = 0):
    """Returns (ct, mri) as aligned float32 images in [0, 1]."""
    rng = np.random.default_rng(seed)
    lab = _labels(size)
    out = []
    for lut, noise in ((_CT, 0.01), (_MRI, 0.015)):
        img = np.zeros(lab.shape, np.float32)
        for k, v in lut.items():
            img[lab == k] = v
        img = cv2.GaussianBlur(img, (0, 0), 1.0)
        img = img + rng.normal(0, noise, img.shape).astype(np.float32) * (img > 0.02)
        out.append(np.clip(img, 0, 1))
    return out[0], out[1]


def misalign(img: np.ndarray, angle: float = 12.0, scale: float = 0.92, shift=(14, -9)) -> np.ndarray:
    h, w = img.shape
    M = cv2.getRotationMatrix2D((w / 2, h / 2), angle, scale)
    M[:, 2] += shift
    return cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LINEAR)


if __name__ == "__main__":
    ct, mri = make_pair()
    cv2.imwrite("demo_ct.png", (ct * 255).astype(np.uint8))
    cv2.imwrite("demo_mri.png", (misalign(mri) * 255).astype(np.uint8))
    print("wrote demo_ct.png and demo_mri.png")
