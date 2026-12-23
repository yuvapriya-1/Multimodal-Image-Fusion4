import os

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from fusion import FusionEngine
from fusion.register import register
from tests.phantom import make_pair, misalign


@pytest.fixture(scope="module")
def pair():
    ct, mri = make_pair(256)
    return ct, mri, misalign(mri)


def _png(img):
    return cv2.imencode(".png", (np.clip(img, 0, 1) * 255).astype(np.uint8))[1].tobytes()


def test_registration_recovers_misalignment(pair):
    ct, _, mri_bad = pair
    res = register(ct, mri_bad)
    assert res.applied
    assert res.overlap_after > 0.95 > res.overlap_before
    assert res.mi_after > res.mi_before


def test_registration_leaves_aligned_pair_alone(pair):
    ct, mri, _ = pair
    res = register(ct, mri)
    assert not res.applied


def test_engine_outputs(pair):
    ct, _, mri_bad = pair
    engine = FusionEngine("layer1", os.environ["RESNET_WEIGHTS"], "cpu", 512, 0.2)
    out = engine.fuse(ct, mri_bad)
    assert out.fused.shape == ct.shape and out.fused.dtype == np.float32
    assert 0.0 <= out.fused.min() and out.fused.max() <= 1.0
    for key in ("ssim_ct", "ssim_mri", "qabf"):
        assert 0.0 <= out.metrics[key] <= 1.0
    assert out.metrics["mutual_information"] > 0
    assert all(0.0 <= v <= 1.0 for v in out.ct_weight_mean.values())
    assert not np.allclose(out.fused, out.ct) and not np.allclose(out.fused, out.mri)
    assert engine.info()["parameters_used"] < engine.info()["full_model_parameters"]


@pytest.fixture(scope="module")
def client():
    from main import app

    with TestClient(app) as c:
        yield c


def test_api_flow(client, pair):
    ct, _, mri_bad = pair
    assert client.get("/api/health").json()["status"] == "ok"
    assert any(l["code"] == "te" for l in client.get("/api/languages").json())

    r = client.post("/api/fuse", files={"ct": ("ct.png", _png(ct), "image/png"),
                                        "mri": ("mri.png", _png(mri_bad), "image/png")})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["saved"] and body["registration"]["applied"]
    assert set(body["images"]) >= {"ct", "mri", "fused", "subbands"}
    assert body["images"]["fused"].startswith("data:image/png;base64,")
    rid = body["id"]

    assert [h["id"] for h in client.get("/api/history").json()] == [rid]
    assert client.get(f"/api/history/{rid}").json()["metrics"] == body["metrics"]
    img = client.get(f"/api/history/{rid}/image/fused")
    assert img.status_code == 200 and img.content[:4] == b"\x89PNG"
    assert client.get(f"/api/history/{rid}/image/../../etc").status_code in (404, 422)
    assert client.get(f"/api/history/{rid}/image/secret").status_code == 404

    assert client.delete(f"/api/history/{rid}").status_code == 204
    assert client.get(f"/api/history/{rid}").status_code == 404


def test_rejects_bad_uploads(client, pair):
    ct, *_ = pair
    r = client.post("/api/fuse", files={"ct": ("ct.png", _png(ct), "image/png"),
                                        "mri": ("x.png", b"not an image", "image/png")})
    assert r.status_code == 422
    blank = np.zeros((128, 128), np.float32)
    r = client.post("/api/fuse", files={"ct": ("ct.png", _png(ct), "image/png"),
                                        "mri": ("b.png", _png(blank), "image/png")})
    assert r.status_code == 422


def test_chat_offline_faq(client):
    r = client.post("/api/chat", json={"message": "What does SSIM mean?", "language": "en"})
    assert r.status_code == 200 and "similarity" in r.json()["reply"].lower()
    r = client.post("/api/chat", json={"message": "Is this tumor cancer?", "language": "en"})
    assert "can't diagnose" in r.json()["reply"]
    assert client.post("/api/chat", json={"message": "", "language": "en"}).status_code == 422
