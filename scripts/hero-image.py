#!/usr/bin/env python3
"""
Rebuild the hero photo: the studio render has the shield and the "Mobile Magic"
wordmark painted into the picture, which read as a watermark on the page. This
takes them out of the pixels and brightens the shot, so the wordmark can be a
real asset on top of the photo instead of part of it.

Run from the repo root:  python3 scripts/hero-image.py
Input:  src/assets/hero-bg.png   (the raw 1920x1071 render)
Output: src/assets/hero-bg.webp        (1920x1071, for desktop)
        src/assets/hero-bg-mobile.webp (960x535, for phones)

The removal is a harmonic fill: the painted area is replaced by the smoothest
surface that matches the photo at its edge, which keeps the light falloff and
the glow behind the shield instead of flattening them into a flat patch.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "src/assets/hero-bg.png"
DESKTOP = ROOT / "src/assets/hero-bg.webp"
MOBILE = ROOT / "src/assets/hero-bg-mobile.webp"

# The shield, traced on the 1920x1071 source. The mask hugs the mark itself, so
# the glow it casts on the background is kept and the repair is bridged across
# the glow instead of cutting a rectangle out of it.
SHIELD_POINTS = [
    (722, 98), (802, 120), (862, 190), (852, 272),
    (806, 348), (722, 410), (638, 348), (592, 272), (582, 190), (642, 120),
]

# "Mobile Magic" and the shadow under it.
WORDMARK_BOX = (488, 410, 972, 504)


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


def dilate(mask: np.ndarray, radius: int) -> np.ndarray:
    return box_blur(mask.astype(np.float32), radius) > 0.001


def diffuse(arr: np.ndarray, mask: np.ndarray, iterations: int) -> np.ndarray:
    out = arr.copy()
    for _ in range(iterations):
        out[mask] = box_blur(out, 2)[mask]
    return out


def harmonic_fill(arr: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Replace the masked pixels with the smoothest surface matching the edge.

    Solved small first: a full-resolution diffusion over a 300px hole would
    need thousands of passes, so the coarse grid is solved to convergence and
    only the seam is refined at full size.
    """
    scale = 8
    small_size = (arr.shape[1] // scale, arr.shape[0] // scale)
    small = np.asarray(
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).resize(small_size, Image.BILINEAR),
        dtype=np.float32,
    )
    small_mask = np.asarray(
        Image.fromarray((mask * 255).astype(np.uint8)).resize(small_size, Image.BILINEAR)
    ) > 8
    small = diffuse(small, small_mask, 900)

    coarse = np.asarray(
        Image.fromarray(np.clip(small, 0, 255).astype(np.uint8)).resize(
            (arr.shape[1], arr.shape[0]), Image.BICUBIC
        ),
        dtype=np.float32,
    )
    seeded = arr.copy()
    seeded[mask] = coarse[mask]
    return diffuse(seeded, mask, 90)


def main() -> None:
    source = Image.open(SOURCE).convert("RGB")
    arr = np.asarray(source).astype(np.float32)

    painted_image = Image.new("L", source.size, 0)
    draw = ImageDraw.Draw(painted_image)
    draw.polygon(SHIELD_POINTS, fill=255)
    draw.rectangle(WORDMARK_BOX, fill=255)
    painted = np.asarray(painted_image) > 127

    # Fill a ring beyond the painted area, then blend that ring back into the
    # untouched photo, so the repair has no visible edge.
    mask = dilate(painted, 9)
    filled = harmonic_fill(arr, mask)

    alpha = np.clip(box_blur(mask.astype(np.float32), 5) * 1.8, 0, 1)[:, :, None]
    arr = arr * (1 - alpha) + filled * alpha

    # A little grain over the filled area so it does not read as a smooth hole.
    rng = np.random.default_rng(7)
    arr[mask] += rng.normal(0, 0.9, size=(int(mask.sum()), 1))

    # Brighten: lift the shadows, then a gentle overall lift and a touch of
    # colour, so the photo carries the page instead of sinking into the navy.
    arr = np.clip(arr, 0, 255) / 255.0
    arr = np.clip(np.power(arr, 0.92) * 1.05, 0, 1)
    out = Image.fromarray((arr * 255).astype(np.uint8))
    out = ImageEnhance.Color(out).enhance(1.10)
    out = ImageEnhance.Contrast(out).enhance(1.06)

    out.save(DESKTOP, quality=84, method=6)
    out.resize((960, 535), Image.LANCZOS).save(MOBILE, quality=80, method=6)
    print(f"wrote {DESKTOP.name} and {MOBILE.name}")


if __name__ == "__main__":
    main()
