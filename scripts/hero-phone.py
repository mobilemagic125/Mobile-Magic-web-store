#!/usr/bin/env python3
"""
Compose the phone hero for the "rebuilt composition" option.

The wide studio photo cannot show the shop's lockup on a 390px screen: the
visible slice is too narrow. So the phone gets its own portrait composition -
the lockup drawn from the vector asset on the navy field at the top, the
product photo as a band at the bottom - and the headline sits between them.

Run from the repo root:  python3 scripts/hero-phone.py
Needs: google-chrome (to rasterise the SVG), Pillow, numpy
Input:  src/assets/hero-bg.webp, src/assets/logo-lockup-light.svg
Output: src/assets/hero-phone-composed.webp   (780x1520, for 390x760 CSS)
"""
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PHOTO = ROOT / "src/assets/hero-bg.webp"
LOCKUP = ROOT / "src/assets/logo-lockup-light.svg"
OUTPUT = ROOT / "src/assets/hero-phone-composed.webp"

W, H = 780, 1520          # 2x of 390 x 760
NAVY = (10, 21, 38)       # #0A1526, the hero's own base
LOCKUP_W = 400            # 2x of 200 CSS px
LOCKUP_Y = 120            # 2x of 60 CSS px
PHOTO_TOP = 1000          # 2x of 500 CSS px: the product band starts here


def rasterise_lockup() -> Image.Image:
    """Render the vector lockup to a transparent PNG at LOCKUP_W wide."""
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "lockup.html"
        shot = Path(tmp) / "lockup.png"
        page.write_text(
            '<html><body style="margin:0">'
            f'<img src="{LOCKUP.as_uri()}" style="width:{LOCKUP_W}px;display:block">'
            "</body></html>",
            encoding="utf-8",
        )
        subprocess.run(
            [
                "google-chrome",
                "--headless",
                "--no-sandbox",
                "--disable-gpu",
                "--hide-scrollbars",
                "--default-background-color=00000000",
                "--force-device-scale-factor=2",
                f"--window-size={LOCKUP_W},200",
                f"--screenshot={shot}",
                page.as_uri(),
            ],
            check=True,
            capture_output=True,
        )
        image = Image.open(shot).convert("RGBA")
    bbox = image.split()[3].getbbox()
    return image.crop(bbox) if bbox else image


def main() -> None:
    # The photo covers the whole canvas: the same left slice a phone already
    # sees, so there is no seam and the products stay in the frame.
    # A tall window on the left of the shot: the dark studio sweep, the table
    # and the devices. It stops short of the wordmark painted into the photo,
    # because on a phone the name comes from the vector lockup instead.
    photo = Image.open(PHOTO).convert("RGB")
    canvas = photo.crop((0, 231, 430, 1071)).resize((W, H), Image.LANCZOS)

    # Darken the top so the lockup and the headline keep a floor, and let the
    # product photo come through from about half way down.
    frame = np.asarray(canvas).astype(np.float32)
    navy = np.array(NAVY, dtype=np.float32)
    rows = np.arange(H, dtype=np.float32)[:, None, None]
    strength = np.clip((0.62 * H - rows) / (0.42 * H), 0, 1) ** 1.15 * 0.94 + 0.16
    strength = np.clip(strength, 0, 0.96)
    canvas = Image.fromarray(np.clip(frame * (1 - strength) + navy * strength, 0, 255).astype(np.uint8))

    lockup = rasterise_lockup()
    height = round(lockup.height * LOCKUP_W / lockup.width)
    lockup = lockup.resize((LOCKUP_W, height), Image.LANCZOS)
    canvas.paste(lockup, ((W - LOCKUP_W) // 2, LOCKUP_Y), lockup)

    canvas.save(OUTPUT, quality=84, method=6)
    print(f"wrote {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size} bytes, {W}x{H})")


if __name__ == "__main__":
    main()
