from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import MAX_UPLOAD_BYTES, app

SAMPLES = Path(__file__).resolve().parents[2] / "frontend" / "public" / "samples"


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def send(client, content: bytes):
    return client.post("/api/predict", files={"file": ("scan.jpg", content, "image/jpeg")})


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ready"


@pytest.mark.parametrize(
    ("sample", "label"),
    [
        ("glioma.jpg", "Glioma"),
        ("meningioma.jpg", "Meningioma"),
        ("pituitary.jpg", "Pituitary"),
        ("no-tumor.jpg", "No Tumor"),
    ],
)
def test_samples_get_the_right_label(client, sample, label):
    body = send(client, (SAMPLES / sample).read_bytes()).json()
    best = body["detections"][0]
    assert best["label"] == label
    x1, y1, x2, y2 = best["box"]
    assert 0 <= x1 < x2 <= body["width"]
    assert 0 <= y1 < y2 <= body["height"]


def test_image_without_detection_is_not_an_error(client):
    _, blank = cv2.imencode(".png", np.zeros((320, 320, 3), np.uint8))
    response = send(client, blank.tobytes())
    assert response.status_code == 200
    assert response.json()["detections"] == []


@pytest.mark.parametrize("content", [b"", b"not an image"])
def test_unreadable_file_is_rejected(client, content):
    assert send(client, content).status_code == 415


def test_oversized_file_is_rejected(client):
    assert send(client, b"0" * (MAX_UPLOAD_BYTES + 1)).status_code == 413
