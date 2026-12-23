"""Wavelet sub-band fusion driven by early ResNet-18 features (no training involved).

For each sub-band (LL, LH, HL, HH) the CT and MRI coefficients go through the early part of a
pretrained ResNet-18. Channel responses are summed into an activity map, smoothed, normalised
and turned into per-pixel CT/MRI weights with a softmax. The weights are upsampled to the
sub-band size and used to blend the original coefficients.
"""
from __future__ import annotations

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision.models import ResNet18_Weights, resnet18

from .wavelet import BAND_ORDER

IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)
_LAYER_INFO = {"conv1": (2, 64), "layer1": (4, 64), "layer2": (8, 128)}  # (stride, channels)


class ResNetFeatureExtractor(nn.Module):
    def __init__(self, layer: str = "layer1", weights: str = "imagenet"):
        super().__init__()
        if layer not in _LAYER_INFO:
            raise ValueError(f"feature_layer must be one of {sorted(_LAYER_INFO)}")

        if weights == "imagenet":
            net = resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
        else:
            net = resnet18(weights=None)
            if weights != "random":  # a path to a saved state dict
                net.load_state_dict(torch.load(weights, map_location="cpu", weights_only=True))

        self.full_model_params = sum(p.numel() for p in net.parameters())
        modules: list[nn.Module] = [net.conv1, net.bn1, net.relu]
        if layer in ("layer1", "layer2"):
            modules += [net.maxpool, net.layer1]
        if layer == "layer2":
            modules.append(net.layer2)
        self.body = nn.Sequential(*modules)
        self.layer = layer
        self.stride, self.out_channels = _LAYER_INFO[layer]
        self.used_params = sum(p.numel() for p in self.body.parameters())

        self.register_buffer("mean", torch.tensor(IMAGENET_MEAN).view(1, 3, 1, 1))
        self.register_buffer("std", torch.tensor(IMAGENET_STD).view(1, 3, 1, 1))
        for p in self.parameters():
            p.requires_grad_(False)
        self.eval()

    def forward(self, x01: torch.Tensor) -> torch.Tensor:
        """x01: (N, 1, H, W) in [0, 1] -> (N, C, H/stride, W/stride)."""
        x = (x01.repeat(1, 3, 1, 1) - self.mean) / self.std
        return self.body(x)


def resolve_device(name: str) -> torch.device:
    if name == "auto":
        return torch.device("cuda" if torch.cuda.is_available() else "cpu")
    return torch.device(name)


class ResNetFuser:
    def __init__(self, layer: str, weights: str, device: str = "auto", temperature: float = 0.2):
        self.device = resolve_device(device)
        self.extractor = ResNetFeatureExtractor(layer, weights).to(self.device)
        self.temperature = temperature

    def info(self) -> dict:
        return {
            "backbone": "resnet18",
            "feature_layer": self.extractor.layer,
            "feature_channels": self.extractor.out_channels,
            "full_model_parameters": self.extractor.full_model_params,
            "parameters_used": self.extractor.used_params,
            "device": str(self.device),
        }

    @torch.inference_mode()
    def fuse(
        self,
        ct_bands: dict[str, np.ndarray],
        mri_bands: dict[str, np.ndarray],
        temperature: float | None = None,
    ) -> tuple[dict[str, np.ndarray], dict[str, float]]:
        """Returns (fused sub-bands, mean CT weight per sub-band)."""
        temp = temperature or self.temperature
        h, w = ct_bands["LL"].shape

        # Scale each CT/MRI band pair with one shared min/max so their relative strength is kept.
        stack = []
        for name in BAND_ORDER:
            a, b = ct_bands[name], mri_bands[name]
            lo, hi = min(a.min(), b.min()), max(a.max(), b.max())
            span = hi - lo
            if span < 1e-8:
                stack += [np.zeros_like(a), np.zeros_like(b)]
            else:
                stack += [(a - lo) / span, (b - lo) / span]
        x = torch.from_numpy(np.stack(stack)[:, None].astype(np.float32)).to(self.device)  # (8,1,h,w)

        feats = self.extractor(x)  # (8, C, h', w')
        activity = feats.abs().sum(dim=1, keepdim=True)  # channel energy
        activity = F.avg_pool2d(activity, kernel_size=3, stride=1, padding=1, count_include_pad=False)
        activity = activity.reshape(len(BAND_ORDER), 2, *activity.shape[-2:])  # (4, 2[ct,mri], h', w')

        peak = activity.amax(dim=(1, 2, 3), keepdim=True).clamp_min(1e-8)
        weights = torch.softmax((activity / peak) / temp, dim=1)
        weights = F.interpolate(weights, size=(h, w), mode="bilinear", align_corners=False)
        w_ct = weights[:, 0].cpu().numpy()
        w_mri = weights[:, 1].cpu().numpy()

        fused, ct_weight_mean = {}, {}
        for i, name in enumerate(BAND_ORDER):
            fused[name] = w_ct[i] * ct_bands[name] + w_mri[i] * mri_bands[name]
            ct_weight_mean[name] = round(float(w_ct[i].mean()), 4)
        return fused, ct_weight_mean
