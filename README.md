# NeuroVision

Clip a brain MRI slice to a light box, and a YOLOv8 model circles the tumours it finds, the way a radiologist would with a grease pencil.

![A glioma circled in yellow on the light box, with the report next to it](docs/screenshots/light-box.png)

The project covers the whole path: preparing the dataset, training the detector, measuring it, and using it through a FastAPI service and a React site. It recognises four classes: **glioma**, **meningioma**, **pituitary tumour** and **no tumour**.

> Student project. It is not a medical device and must not be used for diagnosis.

## What the site does

- **Reads any JPG, PNG, BMP or WebP slice.** Use the button, drop files anywhere, or paste an image. Four sample scans are included.
- **Marks every finding**, not only the strongest one, as a hand-drawn loop or as the exact box of the model.
- **Filters by confidence live.** The API returns weak detections too, so moving the slider never calls the model again.
- **Adjusts brightness and contrast**, as on a real viewer.
- **Says how far to trust the answer**, with the score of the model on that tumour type.
- **Saves the annotated film** as a PNG.

![Two meningiomas found on the same slice](docs/screenshots/two-marks.png)

## Results

YOLOv8m, 50 epochs, 640 px images, batch size 16.

| Test set | Images | Precision | Recall | mAP50 | mAP50-95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full split | 897 | 0.945 | 0.928 | 0.962 | 0.798 |
| **Unseen images only** | **481** | **0.939** | **0.918** | **0.950** | **0.777** |

The source dataset contains byte-identical copies of some scans, and the random split placed copies of the same scan in both the training and test folders. The second row removes every test image that also exists in the training or validation data, so it is the one to trust, and the one shown on the site. Near-duplicates, such as neighbouring slices of the same patient, are not detected by this check.

Per class, on the unseen images:

| Class | Precision | Recall | mAP50 |
| --- | ---: | ---: | ---: |
| Glioma | 0.886 | 0.882 | 0.933 |
| Meningioma | 1.000 | 0.951 | 0.980 |
| Pituitary | 0.893 | 0.850 | 0.895 |
| No Tumor | 0.976 | 0.988 | 0.994 |

![One lamp per case, dark when the model missed it](docs/screenshots/track-record.png)

## Run it

You need Python 3.10 or newer and Node.js 20.19 or newer. The trained weights are included in `backend/weights/`. A GPU is optional.

Build the site once:

```bash
cd frontend
npm install
npm run build
```

Then start the API, which also serves the site:

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app
```

Open http://localhost:8000.

To work on the site with hot reload, keep the API running, run `npm run dev` in `frontend/`, and open http://localhost:5173.

### Tests

```bash
cd backend
pytest
```

## API

`POST /api/predict` takes an image in the `file` field, up to 10 MB.

```json
{
  "width": 512,
  "height": 512,
  "inference_ms": 147.5,
  "detections": [
    { "label": "Glioma", "confidence": 0.9504, "box": [254.5, 161.2, 376.8, 346.2] },
    { "label": "Glioma", "confidence": 0.2581, "box": [291.0, 295.2, 338.3, 345.9] }
  ]
}
```

Boxes are `x1, y1, x2, y2` in pixels of the uploaded image. `detections` is empty when nothing is found. `GET /api/health` tells whether the model is loaded and on which device. Interactive documentation is available at `/docs`.

## Training

Everything is in [`training/brain_tumor_yolov8.ipynb`](training/brain_tumor_yolov8.ipynb): cleaning, splitting, training, metrics and prediction previews, with saved outputs. You do not need to run it to use the site.

The images are not in this repository. They come from the Kaggle dataset *MRI for Brain Tumor with Bounding Boxes* (5,249 images). To use the notebook or the evaluation script, arrange them like this:

```
training/Dataset/
├── Train/
│   ├── Glioma/
│   │   ├── images/
│   │   └── labels/
│   ├── Meningioma/
│   ├── No Tumor/
│   └── Pituitary/
├── Val/
└── Test/
```

To measure the released weights again, without any training:

```bash
python training/evaluate.py
```

It writes `frontend/src/metrics.json`, which the site reads, so the numbers on the page always match the last evaluation. The exact scores depend on your `Test` split, because it is drawn at random.

## Project structure

```
backend/     FastAPI service, trained weights, tests
frontend/    React site (Vite), sample scans
training/    Notebook, evaluation script, curves and logs of the training run
docs/        Screenshots
```

## Authors

Ikram Chahine, Sami Karboubi and Alae Bouzekraoui.
