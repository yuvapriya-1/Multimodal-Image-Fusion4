"""Single-level 2D Haar wavelet decomposition and reconstruction.

PyWavelets returns (cA, (cH, cV, cD)). Naming used in the UI and the paper:
LL = cA (approximation), LH = cH, HL = cV, HH = cD.
"""
import numpy as np
import pywt

BAND_ORDER = ("LL", "LH", "HL", "HH")


def decompose(img: np.ndarray) -> dict[str, np.ndarray]:
    ll, (lh, hl, hh) = pywt.dwt2(img, "haar")
    return {"LL": ll, "LH": lh, "HL": hl, "HH": hh}


def reconstruct(bands: dict[str, np.ndarray]) -> np.ndarray:
    return pywt.idwt2((bands["LL"], (bands["LH"], bands["HL"], bands["HH"])), "haar")
