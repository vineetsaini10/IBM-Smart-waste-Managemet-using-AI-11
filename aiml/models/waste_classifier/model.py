import torch
import torch.nn as nn
from torchvision import models
from utils.logger import get_logger

logger = get_logger(__name__)

class WasteClassifier(nn.Module):
    def __init__(self, num_classes=4, pretrained=True):
        """
        Initializes the WasteClassifier using MobileNetV2 transfer learning.
        """
        super(WasteClassifier, self).__init__()
        
        # Load pre-trained MobileNetV2 model
    def __init__(self, num_classes=4, pretrained=True):
        """
        Initializes the WasteClassifier using MobileNetV2 transfer learning.
        """
        super(WasteClassifier, self).__init__()
        
        # Load pre-trained MobileNetV2 model
        if pretrained:
            weights = models.MobileNet_V2_Weights.DEFAULT
            self.model = models.mobilenet_v2(weights=weights)
        else:
            self.model = models.mobilenet_v2(weights=None)
            
        # Freeze early feature layers, keep higher layers and classifier trainable
        if pretrained:
            for idx, layer in enumerate(self.model.features):
                if idx < 12:
                    for param in layer.parameters():
                        param.requires_grad = False
                else:
                    for param in layer.parameters():
                        param.requires_grad = True
            
        # Replace the final fully connected layer
        num_ftrs = self.model.classifier[1].in_features
        self.model.classifier[1] = nn.Sequential(
            nn.Dropout(p=0.5, inplace=False),
            nn.Linear(num_ftrs, num_classes)
        )
        for param in self.model.classifier.parameters():
            param.requires_grad = True
        logger.info(f"Initialized WasteClassifier with {num_classes} classes.")

    def forward(self, x):
        return self.model(x)


def get_model(num_classes=4, model_path=None, pretrained=False):
    """
    Returns an initialized model, optionally loading weights.
    """
    model = WasteClassifier(num_classes=num_classes, pretrained=pretrained)
    
    if model_path:
        checkpoint = torch.load(
            model_path,
            map_location=torch.device("cuda" if torch.cuda.is_available() else "cpu"),
        )
        state_dict = checkpoint.get("state_dict") if isinstance(checkpoint, dict) and "state_dict" in checkpoint else checkpoint
        model.load_state_dict(state_dict)
        logger.info(f"Loaded weights from {model_path}.")
        
    return model
