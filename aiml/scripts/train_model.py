import argparse
import random
import sys
from pathlib import Path

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader, random_split
from torchvision import datasets, transforms


PROJECT_ROOT = Path(__file__).resolve().parents[2]
AIML_ROOT = PROJECT_ROOT / "aiml"
if str(AIML_ROOT) not in sys.path:
    sys.path.insert(0, str(AIML_ROOT))

from models.waste_classifier.model import get_model
from utils.config_loader import load_config, resolve_from_base
from utils.logger import get_logger


logger = get_logger(__name__)


class SubsetWrapper(torch.utils.data.Dataset):
    def __init__(self, subset, transform):
        self.subset = subset
        self.transform = transform

    def __getitem__(self, index):
        real_index = self.subset.indices[index]
        path, label = self.subset.dataset.samples[real_index]
        image = self.subset.dataset.loader(path)
        if self.transform:
            image = self.transform(image)
        return image, label

    def __len__(self):
        return len(self.subset)


def evaluate(model, loader, criterion, device):
    model.eval()
    running_loss = 0.0
    running_correct = 0
    total = 0

    with torch.no_grad():
        for inputs, labels in loader:
            inputs = inputs.to(device)
            labels = labels.to(device)
            outputs = model(inputs)
            loss = criterion(outputs, labels)

            predictions = outputs.argmax(dim=1)
            batch_size = labels.size(0)
            running_loss += loss.item() * batch_size
            running_correct += (predictions == labels).sum().item()
            total += batch_size

    return running_loss / total, running_correct / total


def train(epochs: int) -> Path:
    config = load_config()
    classifier_config = config.get("classifier", {})
    processed_dir = Path(resolve_from_base(config.get("data_paths", {}).get("processed", "data/processed")))
    model_path = Path(resolve_from_base(config.get("model_paths", {}).get("waste_classifier", "models/waste_classifier/model.pth")))
    image_size = tuple(classifier_config.get("image_size", [224, 224]))
    expected_classes = classifier_config.get("classes", ["wet", "dry", "plastic", "hazardous"])

    if not processed_dir.exists():
        raise FileNotFoundError(
            f"Processed dataset not found at {processed_dir}. Run `python aiml/scripts/prepare_dataset.py` first."
        )

    # Initialize ImageFolder without default transforms since we wrap it in SubsetWrapper
    raw_dataset = datasets.ImageFolder(processed_dir)
    logger.info(f"ImageFolder classes: {raw_dataset.classes}")
    if set(raw_dataset.classes) != set(expected_classes):
        raise RuntimeError(f"Unexpected classes {raw_dataset.classes}. Expected {expected_classes}")

    if len(raw_dataset) < 2:
        raise RuntimeError("Processed dataset is too small to split into train and validation sets.")

    generator = torch.Generator().manual_seed(42)
    train_size = max(1, int(0.8 * len(raw_dataset)))
    val_size = len(raw_dataset) - train_size
    if val_size == 0:
        val_size = 1
        train_size = len(raw_dataset) - 1
    train_split, val_split = random_split(raw_dataset, [train_size, val_size], generator=generator)

    # Apply split-specific transforms
    normalize = transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    train_transforms = transforms.Compose([
        transforms.Resize(image_size),
        transforms.RandomHorizontalFlip(),
        transforms.RandomRotation(15),
        transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.15),
        transforms.ToTensor(),
        normalize,
    ])
    val_transforms = transforms.Compose([
        transforms.Resize(image_size),
        transforms.ToTensor(),
        normalize,
    ])

    train_dataset = SubsetWrapper(train_split, train_transforms)
    val_dataset = SubsetWrapper(val_split, val_transforms)

    train_loader = DataLoader(train_dataset, batch_size=32, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_dataset, batch_size=32, shuffle=False, num_workers=0)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = get_model(num_classes=len(raw_dataset.classes), pretrained=True)
    model.to(device)

    criterion = nn.CrossEntropyLoss()
    # Filter out parameters that do not require gradients (frozen layers)
    trainable_params = filter(lambda p: p.requires_grad, model.parameters())
    optimizer = optim.Adam(trainable_params, lr=0.0002)
    best_val_acc = 0.0

    model_path.parent.mkdir(parents=True, exist_ok=True)


    for epoch in range(epochs):
        model.train()
        running_loss = 0.0
        running_correct = 0
        total = 0

        for inputs, labels in train_loader:
            inputs = inputs.to(device)
            labels = labels.to(device)

            optimizer.zero_grad()
            outputs = model(inputs)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()

            predictions = outputs.argmax(dim=1)
            batch_size = labels.size(0)
            running_loss += loss.item() * batch_size
            running_correct += (predictions == labels).sum().item()
            total += batch_size

        train_loss = running_loss / total
        train_acc = running_correct / total
        val_loss, val_acc = evaluate(model, val_loader, criterion, device)

        logger.info(
            f"Epoch {epoch + 1}/{epochs} | "
            f"train_loss={train_loss:.4f} train_acc={train_acc:.4f} | "
            f"val_loss={val_loss:.4f} val_acc={val_acc:.4f}"
        )

        if val_acc >= best_val_acc:
            best_val_acc = val_acc
            checkpoint_data = {
                "state_dict": model.state_dict(),
                "classes": raw_dataset.classes,
                "image_size": list(image_size),
                "model_name": "mobilenet_v2",
                "model_version": "waste-classifier-v1",
                "best_val_acc": best_val_acc,
            }
            torch.save(checkpoint_data, model_path)
            torch.save(checkpoint_data, model_path.parent / "best_model.pth")
            logger.info(f"Saved model checkpoint to {model_path} and best_model.pth")

    logger.info(f"Training complete. Best validation accuracy: {best_val_acc:.4f}")
    return model_path


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--epochs", type=int, default=5, help="Number of training epochs.")
    args = parser.parse_args()

    random.seed(42)
    torch.manual_seed(42)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(42)

    train(epochs=args.epochs)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
