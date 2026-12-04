from pydantic import BaseModel


class Detection(BaseModel):
    label: str
    confidence: float
    # Corners in pixels of the uploaded image: x1, y1, x2, y2.
    box: tuple[float, float, float, float]


class Prediction(BaseModel):
    width: int
    height: int
    inference_ms: float
    # Sorted by confidence. Empty when the model finds nothing.
    detections: list[Detection]


class Health(BaseModel):
    status: str
    device: str
