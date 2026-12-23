"""Where fusion results are kept: local disk by default, Firebase when USE_FIREBASE=true."""
from __future__ import annotations

import json
import os
import re
import shutil
import threading
from pathlib import Path

UID_RE = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
ID_RE = re.compile(r"^[0-9a-f]{32}$")
BANDS = ("LL", "LH", "HL", "HH")
IMAGE_NAMES = frozenset(
    {"ct", "mri", "fused", "thumb"} | {f"{m}_{b}" for m in ("ct", "mri", "fused") for b in BANDS}
)


class NotFound(Exception):
    pass


def check_ids(uid: str, record_id: str | None = None, image: str | None = None) -> None:
    """Reject anything that could escape the storage folder."""
    if not UID_RE.match(uid):
        raise NotFound("bad user id")
    if record_id is not None and not ID_RE.match(record_id):
        raise NotFound("bad record id")
    if image is not None and image not in IMAGE_NAMES:
        raise NotFound("unknown image")


class LocalStore:
    def __init__(self, data_dir: str):
        self.root = Path(data_dir).resolve() / "users"
        self._lock = threading.Lock()

    def _dir(self, uid: str, record_id: str) -> Path:
        return self.root / uid / "fusions" / record_id

    def save(self, uid: str, record: dict, images: dict[str, bytes]) -> None:
        check_ids(uid, record["id"])
        folder = self._dir(uid, record["id"])
        folder.mkdir(parents=True, exist_ok=True)
        for name, data in images.items():
            check_ids(uid, image=name)
            (folder / f"{name}.png").write_bytes(data)
        tmp = folder / "record.json.tmp"
        tmp.write_text(json.dumps(record))
        os.replace(tmp, folder / "record.json")

    def list(self, uid: str, limit: int = 50) -> list[dict]:
        check_ids(uid)
        base = self.root / uid / "fusions"
        if not base.exists():
            return []
        records = []
        for rec in base.glob("*/record.json"):
            try:
                records.append(json.loads(rec.read_text()))
            except (OSError, ValueError):
                continue
        records.sort(key=lambda r: r.get("created_at", ""), reverse=True)
        return records[:limit]

    def get(self, uid: str, record_id: str) -> dict:
        check_ids(uid, record_id)
        path = self._dir(uid, record_id) / "record.json"
        if not path.exists():
            raise NotFound("record not found")
        return json.loads(path.read_text())

    def get_image(self, uid: str, record_id: str, name: str) -> bytes:
        check_ids(uid, record_id, name)
        path = self._dir(uid, record_id) / f"{name}.png"
        if not path.exists():
            raise NotFound("image not found")
        return path.read_bytes()

    def delete(self, uid: str, record_id: str) -> None:
        check_ids(uid, record_id)
        folder = self._dir(uid, record_id)
        if not folder.exists():
            raise NotFound("record not found")
        with self._lock:
            shutil.rmtree(folder)
