import shutil
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
AIML_ROOT = PROJECT_ROOT / "aiml"
if str(AIML_ROOT) not in sys.path:
    sys.path.insert(0, str(AIML_ROOT))

from utils.logger import get_logger


logger = get_logger(__name__)
DATASET_SLUG = "alistairking/recyclable-and-household-waste-classification"
RAW_DIR = AIML_ROOT / "data" / "raw"
MARKER_FILE = RAW_DIR / ".download_complete"


def raw_dataset_exists() -> bool:
    if not RAW_DIR.exists():
        return False
    return any(path.is_file() for path in RAW_DIR.rglob("*") if path.name != MARKER_FILE.name)


def copy_dataset_contents(source_dir: Path, target_dir: Path) -> None:
    target_dir.mkdir(parents=True, exist_ok=True)
    for item in source_dir.iterdir():
        destination = target_dir / item.name
        if destination.exists():
            continue
        if item.is_dir():
            shutil.copytree(item, destination)
        else:
            shutil.copy2(item, destination)


def main() -> int:
    if raw_dataset_exists():
        logger.info("Dataset already present in raw directory. Skipping download.")
        return 0

    try:
        import kagglehub
    except ImportError as exc:
        raise RuntimeError(
            "kagglehub is not installed. Run `pip install -r aiml/requirements.txt` first."
        ) from exc

    try:
        download_path = Path(kagglehub.dataset_download(DATASET_SLUG))
    except Exception as exc:
        raise RuntimeError(f"Failed to download dataset `{DATASET_SLUG}`: {exc}") from exc

    if not download_path.exists():
        raise FileNotFoundError(f"Kaggle download path does not exist: {download_path}")

    copy_dataset_contents(download_path, RAW_DIR)
    MARKER_FILE.write_text(f"{DATASET_SLUG}\n", encoding="utf-8")
    logger.info(f"Dataset available at {RAW_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
