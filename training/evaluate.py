"""Score the released weights on the test split, with and without leaked images.

The public dataset contains byte-identical copies of some scans, and the random
Train/Test split scattered them across folders. Scoring on those copies rewards
memorisation, so this script also reports a "clean" test set: unique images whose
bytes appear in neither Train nor Val.

This only runs inference. It never trains or changes the weights.

    python training/evaluate.py
"""

import hashlib
import json
import tempfile
from pathlib import Path

import yaml
from ultralytics import YOLO

ROOT = Path(__file__).resolve().parent
DATASET = ROOT / "Dataset"
WEIGHTS = ROOT.parent / "backend" / "weights" / "best.pt"
# The web app imports this file, so the site always shows the measured numbers.
OUTPUT = ROOT.parent / "frontend" / "src" / "metrics.json"
CLASSES = ["Glioma", "Meningioma", "No Tumor", "Pituitary"]


def images(split: str) -> list[Path]:
    return sorted(p for p in (DATASET / split).glob("*/images/*") if p.is_file())


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def clean_test_images() -> list[Path]:
    """Test images never seen in Train or Val, keeping one copy of each."""
    seen = {digest(p) for split in ("Train", "Val") for p in images(split)}
    kept = []
    for path in images("Test"):
        key = digest(path)
        if key not in seen:
            seen.add(key)
            kept.append(path)
    return kept


def score(model: YOLO, paths: list[Path], workdir: Path) -> dict:
    """Run Ultralytics validation on an explicit list of images."""
    listing = workdir / "images.txt"
    listing.write_text("\n".join(p.as_posix() for p in paths), encoding="utf-8")
    config = workdir / "data.yaml"
    config.write_text(
        yaml.safe_dump(
            {
                "path": workdir.as_posix(),
                "train": listing.name,
                "val": listing.name,
                "names": CLASSES,
            }
        ),
        encoding="utf-8",
    )
    result = model.val(
        data=str(config), split="val", plots=False, workers=0,
        project=str(workdir), name="val", exist_ok=True, verbose=True,
    )
    box = result.box
    per_class = {}
    for row, class_id in enumerate(box.ap_class_index):
        precision, recall, map50, map50_95 = box.class_result(row)
        per_class[CLASSES[class_id]] = {
            "images": int(result.nt_per_image[class_id]),
            "precision": round(float(precision), 3),
            "recall": round(float(recall), 3),
            "map50": round(float(map50), 3),
            "map50_95": round(float(map50_95), 3),
        }
    return {
        "images": len(paths),
        "precision": round(float(box.mp), 3),
        "recall": round(float(box.mr), 3),
        "map50": round(float(box.map50), 3),
        "map50_95": round(float(box.map), 3),
        "classes": per_class,
    }


def main() -> None:
    model = YOLO(str(WEIGHTS))
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        report = {
            "full_test": score(model, images("Test"), Path(tmp)),
            "clean_test": score(model, clean_test_images(), Path(tmp)),
        }
    OUTPUT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"Saved {OUTPUT}")


if __name__ == "__main__":
    main()
