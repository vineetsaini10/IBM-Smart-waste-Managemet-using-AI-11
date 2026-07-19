import hashlib
import shutil
import sys
import time
from collections import Counter
from pathlib import Path

from PIL import Image, UnidentifiedImageError


PROJECT_ROOT = Path(__file__).resolve().parents[2]
AIML_ROOT = PROJECT_ROOT / "aiml"
if str(AIML_ROOT) not in sys.path:
    sys.path.insert(0, str(AIML_ROOT))

from utils.logger import get_logger


logger = get_logger(__name__)
RAW_DIR = AIML_ROOT / "data" / "raw"
PROCESSED_DIR = AIML_ROOT / "data" / "processed"
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
CLASS_MAPPING = {
    "aerosol_cans": "hazardous",
    "aluminum_food_cans": "hazardous",
    "aluminum_soda_cans": "hazardous",
    "cardboard_boxes": "dry",
    "cardboard_packaging": "dry",
    "clothing": "dry",
    "coffee_grounds": "wet",
    "disposable_plastic_cutlery": "plastic",
    "eggshells": "wet",
    "food_waste": "wet",
    "glass_beverage_bottles": "hazardous",
    "glass_cosmetic_containers": "hazardous",
    "glass_food_jars": "hazardous",
    "magazines": "dry",
    "newspaper": "dry",
    "office_paper": "dry",
    "paper_cups": "dry",
    "plastic_cup_lids": "plastic",
    "plastic_detergent_bottles": "plastic",
    "plastic_food_containers": "plastic",
    "plastic_shopping_bags": "plastic",
    "plastic_soda_bottles": "plastic",
    "plastic_straws": "plastic",
    "plastic_trash_bags": "plastic",
    "plastic_water_bottles": "plastic",
    "shoes": "dry",
    "steel_food_cans": "hazardous",
    "styrofoam_cups": "plastic",
    "styrofoam_food_containers": "plastic",
    "tea_bags": "wet",
}
TARGET_CLASSES = ["wet", "dry", "plastic", "hazardous"]


def ensure_raw_dataset() -> None:
    if not RAW_DIR.exists() or not any(RAW_DIR.rglob("*")):
        raise FileNotFoundError(
            "Raw dataset not found. Run `python aiml/scripts/download_dataset.py` first."
        )


def reset_processed_dir() -> None:
    for class_name in TARGET_CLASSES:
        class_dir = PROCESSED_DIR / class_name
        class_dir.mkdir(parents=True, exist_ok=True)
        for existing_file in class_dir.rglob("*"):
            if existing_file.is_file():
                existing_file.unlink()
        for existing_dir in sorted((path for path in class_dir.rglob("*") if path.is_dir()), reverse=True):
            try:
                existing_dir.rmdir()
            except OSError:
                logger.warning(f"Skipped non-empty directory during cleanup: {existing_dir}")


def detect_source_class(path: Path) -> str | None:
    for part in reversed(path.parts):
        normalized = part.strip().lower()
        if normalized in CLASS_MAPPING:
            return normalized
    return None


def is_valid_image(path: Path) -> bool:
    try:
        with Image.open(path) as image:
            image.verify()
        with Image.open(path) as image:
            image.convert("RGB")
        return True
    except (UnidentifiedImageError, OSError, ValueError):
        logger.warning(f"Skipping invalid image: {path}")
        return False


def destination_name(source_path: Path) -> str:
    digest = hashlib.md5(str(source_path.relative_to(RAW_DIR)).encode("utf-8")).hexdigest()[:10]
    return f"{source_path.stem}_{digest}{source_path.suffix.lower()}"


def safe_copy(source: Path, destination: Path, retries: int = 5, delay_seconds: float = 0.5) -> None:
    last_error = None
    for _ in range(retries):
        try:
            with source.open("rb") as src_file:
                data = src_file.read()
            with destination.open("wb") as dest_file:
                dest_file.write(data)
            shutil.copystat(source, destination)
            return
        except PermissionError as exc:
            last_error = exc
            time.sleep(delay_seconds)
    raise last_error


def prepare_dataset() -> Counter:
    ensure_raw_dataset()
    reset_processed_dir()

    copied = Counter()
    skipped = Counter()

    for path in RAW_DIR.rglob("*"):
        if not path.is_file():
            continue
        if path.suffix.lower() not in IMAGE_EXTENSIONS:
            skipped["non_image"] += 1
            continue

        source_class = detect_source_class(path)
        if not source_class:
            skipped["unmapped"] += 1
            continue
        if not is_valid_image(path):
            skipped["invalid"] += 1
            continue

        target_class = CLASS_MAPPING[source_class]
        destination = PROCESSED_DIR / target_class / destination_name(path)
        safe_copy(path, destination)
        copied[target_class] += 1

    missing_classes = [class_name for class_name in TARGET_CLASSES if copied[class_name] == 0]
    if missing_classes:
        raise RuntimeError(f"Processed dataset missing classes: {missing_classes}")

    logger.info(f"Processed dataset created at {PROCESSED_DIR}")
    logger.info(f"Class distribution: {dict(copied)}")
    logger.info(f"Skipped files: {dict(skipped)}")
    return copied


def main() -> int:
    prepare_dataset()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
