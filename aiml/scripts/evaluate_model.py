import sys
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, random_split
from torchvision import datasets, transforms
from pathlib import Path
from collections import defaultdict

PROJECT_ROOT = Path(__file__).resolve().parents[2]
AIML_ROOT = PROJECT_ROOT / "aiml"
if str(AIML_ROOT) not in sys.path:
    sys.path.insert(0, str(AIML_ROOT))

from models.waste_classifier.model import get_model
from utils.config_loader import load_config, resolve_from_base
from utils.logger import get_logger

logger = get_logger(__name__)

def evaluate_metrics(model, loader, device, classes):
    model.eval()
    
    # Class-wise metrics counters
    true_positives = defaultdict(int)
    false_positives = defaultdict(int)
    false_negatives = defaultdict(int)
    correct = 0
    total = 0

    with torch.no_grad():
        for inputs, labels in loader:
            inputs = inputs.to(device)
            labels = labels.to(device)
            outputs = model(inputs)
            preds = outputs.argmax(dim=1)

            for p, l in zip(preds.tolist(), labels.tolist()):
                total += 1
                if p == l:
                    correct += 1
                    true_positives[l] += 1
                else:
                    false_positives[p] += 1
                    false_negatives[l] += 1

    accuracy = correct / total if total > 0 else 0
    
    print("\n" + "="*60)
    print("           WASTE CLASSIFIER MODEL EVALUATION REPORT           ")
    print("="*60)
    print(f"Overall Validation Accuracy: {accuracy*100:.2f}%\n")
    print(f"{'Class Name':<15} | {'Precision':<10} | {'Recall':<10} | {'F1-Score':<10}")
    print("-"*60)

    for idx, class_name in enumerate(classes):
        tp = true_positives[idx]
        fp = false_positives[idx]
        fn = false_negatives[idx]

        precision = tp / (tp + fp) if (tp + fp) > 0 else 0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0
        f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0

        print(f"{class_name:<15} | {precision*100:<9.2f}% | {recall*100:<9.2f}% | {f1*100:<9.2f}%")

    print("="*60 + "\n")
    return accuracy

def main():
    config = load_config()
    classifier_config = config.get("classifier", {})
    processed_dir = Path(resolve_from_base(config.get("data_paths", {}).get("processed", "data/processed")))
    model_path = Path(resolve_from_base(config.get("model_paths", {}).get("waste_classifier", "models/waste_classifier/model.pth")))
    image_size = tuple(classifier_config.get("image_size", [224, 224]))
    expected_classes = classifier_config.get("classes", ["wet", "dry", "plastic", "hazardous"])

    if not processed_dir.exists():
        print(f"Error: Processed dataset not found at {processed_dir}. Run prepare_dataset.py first.")
        return 1

    normalize = transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    transform = transforms.Compose([
        transforms.Resize(image_size),
        transforms.ToTensor(),
        normalize,
    ])

    dataset = datasets.ImageFolder(processed_dir, transform=transform)
    
    # Split using same seed as training script
    generator = torch.Generator().manual_seed(42)
    train_size = max(1, int(0.8 * len(dataset)))
    val_size = len(dataset) - train_size
    if val_size == 0:
        val_size = 1
        train_size = len(dataset) - 1
    _, val_dataset = random_split(dataset, [train_size, val_size], generator=generator)

    val_loader = DataLoader(val_dataset, batch_size=32, shuffle=False, num_workers=0)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    print(f"Loading model checkpoint from {model_path}...")
    model = get_model(num_classes=len(dataset.classes), model_path=str(model_path))
    model.to(device)

    evaluate_metrics(model, val_loader, device, dataset.classes)
    return 0

if __name__ == "__main__":
    sys.exit(main())
