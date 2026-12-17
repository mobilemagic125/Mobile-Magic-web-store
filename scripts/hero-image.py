#!/usr/bin/env python3
"""
Brighten the hero photo and the lockup that is painted into it.

The studio render carries the shop's shield and the "Mobile Magic" wordmark.
They stay exactly where they are; this only lifts them off the background: the
photo is brightened, the lockup gets more light and contrast plus a soft glow
behind it, so the name reads instead of sinking into the navy.

Run from the repo root:  python3 scripts/hero-image.py
Input:  src/assets/hero-bg.png          (the raw 1920x1071 render)
Output: src/assets/hero-bg.webp         (1920x1071, desktop)
        src/assets/hero-bg-mobile.webp  (960x535, phones)
        src/assets/hero-bg-tablet.webp  (910x1071, tablets, no lockup)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "src/assets/hero-bg.png"
DESKTOP = ROOT / "src/assets/hero-bg.webp"
MOBILE = ROOT / "src/assets/hero-bg-mobile.webp"
TABLET = ROOT / "src/assets/hero-bg-tablet.webp"

# The shield and the wordmark in the raw render, with a little air around them.
LOCKUP_BOX = (450, 60, 990, 525)


def box_blur(arr: np.ndarray, radius: int) -> np.ndarray:
    """Separable box blur with edge padding (numpy only, no SciPy)."""
    for axis in (0, 1):
        n = arr.shape[axis]
        pad = [(0, 0)] * arr.ndim
        pad[axis] = (radius, radius)
        padded = np.pad(arr, pad, mode="edge")
        cum = np.cumsum(padded, axis=axis)
        zero_shape = list(cum.shape)
        zero_shape[axis] = 1
        cum = np.concatenate([np.zeros(zero_shape, dtype=cum.dtype), cum], axis=axis)
        high = np.take(cum, np.arange(2 * radius + 1, 2 * radius + 1 + n), axis=axis)
        low = np.take(cum, np.arange(0, n), axis=axis)
        arr = (high - low) / (2 * radius + 1)
    return arr


def lockup_mask(crop: np.ndarray) -> np.ndarray:
    """Which pixels of the crop are the shield and the letters.

    The backdrop behind them is a smooth gradient, so anything with local
    contrast belongs to the lockup. The edges are then grown and filled, so the
    flat faces of the shield and the inside of the letters are included.
    """
    smooth = box_blur(crop, 12)
    detail = np.abs(crop - smooth).sum(axis=2)
    edges = (detail > 9).astype(np.float32)
    grown = box_blur(edges, 18)
    mask = (grown > 0.02).astype(np.float32)
    return box_blur(mask, 2)


def main() -> None:
    photo = np.asarray(Image.open(SOURCE).convert("RGB")).astype(np.float32) / 255.0

    # 1. The photo itself: lift the shadows, then a gentle overall lift, so the
    #    shot carries the page instead of sinking into the navy.
    photo = np.clip(np.power(photo, 0.88) * 1.10, 0, 1)

    # 2. The lockup: more light and contrast, and a soft glow behind it.
    x0, y0, x1, y1 = LOCKUP_BOX
    crop = photo[y0:y1, x0:x1]
    mask = lockup_mask(crop)[:, :, None]

    glow = box_blur(mask[:, :, 0], 26)[:, :, None]
    glow_colour = np.array([0.86, 0.93, 1.0], dtype=np.float32)
    crop = crop * (1 - 0.45 * glow) + glow_colour * (0.45 * glow)

    lifted = 1 - np.power(1 - np.clip(crop, 0, 1), 1.45)      # lift the mid tones
    lifted = np.clip(lifted * 1.12, 0, 1)
    boosted = ImageEnhance.Color(Image.fromarray((lifted * 255).astype(np.uint8))).enhance(1.18)
    lifted = np.asarray(boosted).astype(np.float32) / 255.0

    photo[y0:y1, x0:x1] = crop * (1 - mask) + lifted * mask

    out = Image.fromarray((np.clip(photo, 0, 1) * 255).astype(np.uint8))
    out = ImageEnhance.Contrast(out).enhance(1.04)

    out.save(DESKTOP, quality=84, method=6)
    out.resize((960, 535), Image.LANCZOS).save(MOBILE, quality=80, method=6)

    # Tablets show almost the whole photo behind centred copy, so the lockup
    # would sit right under the headline. This crop keeps the product shot and
    # leaves the lockup to the wide layout, where there is room beside the type.
    out.crop((1010, 0, 1920, 1071)).save(
        TABLET, quality=82, method=6
    )
    print(f"wrote {DESKTOP.name}, {MOBILE.name} and {TABLET.name}")


if __name__ == "__main__":
    main()
