"""Thin wrapper around the YOLOv8 weights."""

from functools import lru_cache
from pathlib import Path
from threading import Lock

import cv2
import numpy as np
from ultralytics import YOLO

from app.schemas import Detection, Prediction

WEIGHTS = Path(__file__).resolve().parents[1] / "weights" / "best.pt"

# Deliberately low: the site filters by confidence on its own slider, so it
# needs the weak detections too and never has to ask the model twice.
MIN_CONFIDENCE = 0.10

# An Ultralytics model keeps state between calls and is not thread safe.
_lock = Lock()


@lru_cache(maxsize=1)
def load() -> YOLO:
    model = YOLO(str(WEIGHTS))
    # The first call is much slower than the next ones, so spend it here.
    model.predict(np.zeros((640, 640, 3), np.uint8), verbose=False)
    return model


def device_name() -> str:
    return load().device.type


def decode(content: bytes) -> np.ndarray:
    """Turn uploaded bytes into a BGR image, or raise ValueError."""
    data = np.frombuffer(content, np.uint8)
    image = cv2.imdecode(data, cv2.IMREAD_COLOR) if data.size else None
    if image is None:
        raise ValueError("This file is not a readable image. Use JPG, PNG, BMP or WebP.")
    return image


def predict(image: np.ndarray) -> Prediction:
    model = load()
    with _lock:
        result = model.predict(image, conf=MIN_CONFIDENCE, verbose=False)[0]
    height, width = result.orig_shape
    detections = [
        Detection(
            label=result.names[int(class_id)],
            confidence=round(float(confidence), 4),
            box=tuple(round(value, 1) for value in box),
        )
        for box, confidence, class_id in zip(
            result.boxes.xyxy.tolist(), result.boxes.conf.tolist(), result.boxes.cls.tolist()
        )
    ]
    detections.sort(key=lambda d: d.confidence, reverse=True)
    return Prediction(
        width=width,
        height=height,
        inference_ms=round(sum(result.speed.values()), 1),
        detections=detections,
    )
