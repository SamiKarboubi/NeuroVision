"""NeuroVision API: one endpoint that finds tumours on a brain MRI slice."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

from app import detector
from app.schemas import Health, Prediction

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
FRONTEND_BUILD = Path(__file__).resolve().parents[2] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Load the weights once at startup so the first request is not slow.
    await run_in_threadpool(detector.load)
    yield


app = FastAPI(title="NeuroVision API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173").split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=Health)
def health() -> Health:
    return Health(status="ready", device=detector.device_name())


@app.post("/api/predict", response_model=Prediction)
async def predict(file: UploadFile = File(...)) -> Prediction:
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "This file is larger than 10 MB.")
    try:
        image = detector.decode(content)
    except ValueError as error:
        raise HTTPException(415, str(error)) from error
    return await run_in_threadpool(detector.predict, image)


# After `npm run build`, the API also serves the site, so one process is enough.
if FRONTEND_BUILD.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_BUILD, html=True), name="site")
