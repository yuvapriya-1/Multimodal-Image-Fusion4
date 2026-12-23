"""Safe decoding of uploaded images into grayscale float32 arrays in [0, 1]."""
import io

import cv2
import numpy as np
from PIL import Image

_ALLOWED_FORMATS = {"PNG", "JPEG", "BMP", "TIFF"}


class ImageDecodeError(ValueError):
    """The upload is not a usable image."""


def decode_image(data: bytes, max_side: int = 4096) -> np.ndarray:
    # Read only the header first, so a huge image is rejected before it is decoded.
    try:
        with Image.open(io.BytesIO(data)) as im:
            fmt, (w, h) = im.format, im.size
    except Exception as exc:
        raise ImageDecodeError("The file is not a readable image (use PNG, JPEG, BMP or TIFF).") from exc

    if fmt not in _ALLOWED_FORMATS:
        raise ImageDecodeError(f"Unsupported image format '{fmt}'. Use PNG, JPEG, BMP or TIFF.")
    if max(w, h) > max_side:
        raise ImageDecodeError(f"Image is too large ({w}x{h}); the longest side must be at most {max_side}px.")
    if min(w, h) < 32:
        raise ImageDecodeError("Image is too small; both sides must be at least 32px.")

    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
    if img is None:
        raise ImageDecodeError("The image could not be decoded.")

    if img.ndim == 3:
        channels = img.shape[2]
        if channels == 2:  # grayscale + alpha
            img = img[:, :, 0]
        else:
            img = cv2.cvtColor(img, cv2.COLOR_BGRA2GRAY if channels == 4 else cv2.COLOR_BGR2GRAY)

    if img.dtype == np.uint8:
        out = img.astype(np.float32) / 255.0
    elif img.dtype == np.uint16:
        out = img.astype(np.float32) / 65535.0
    else:
        out = img.astype(np.float32)
        lo, hi = float(out.min()), float(out.max())
        out = (out - lo) / (hi - lo) if hi > lo else np.zeros_like(out)
    return out
