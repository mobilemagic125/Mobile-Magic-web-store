#!/usr/bin/env python3
"""
Build the hero wordmark as a real vector asset.

The shop's name was painted into the hero photo, where it read as a watermark.
This takes the same wordmark, sets it in the shop's own typeface (Cairo, the
family the whole site uses) and writes it as an SVG, so it stays crisp at any
size and at any pixel density.

Run from the repo root:  python3 scripts/wordmark.py
Needs: fonttools  (pip install fonttools)
Output: src/assets/wordmark.svg

The source font is Cairo's variable file, instantiated at weight 800.
"""
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
FONT_CANDIDATES = [
    Path("/tmp/cairo.ttf"),
    ROOT / "scripts/fonts/Cairo.ttf",
]
OUTPUT = ROOT / "src/assets/wordmark.svg"

WEIGHT = 800
TEXT = "Mobile Magic"
SPLIT_AT = len("Mobile ")

# White for the name, the shop's bright cyan for the second word: the mid blue
# that was painted into the photo was the thing that read as a watermark.
FIRST_FILL = "#FFFFFF"
SECOND_FILL = "#38BDF8"


def main() -> None:
    font_path = next((path for path in FONT_CANDIDATES if path.exists()), None)
    if font_path is None:
        raise SystemExit(
            "Cairo variable font not found. Download it from "
            "https://github.com/google/fonts/tree/main/ofl/cairo and save it as "
            "scripts/fonts/Cairo.ttf"
        )

    font = instantiateVariableFont(TTFont(font_path), {"wght": WEIGHT, "slnt": 0})
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    units = font["head"].unitsPerEm
    upm_scale = 1000 / units

    pen_paths = []
    x = 0.0
    ink = [None, None, None, None]  # min x, min y, max x, max y in font units
    for index, character in enumerate(TEXT):
        if character == " ":
            x += hmtx[cmap[ord(" ") ]][0] * upm_scale
            continue
        glyph_name = cmap[ord(character)]
        pen = SVGPathPen(glyphs, ntos=lambda value: f"{value:.1f}")
        # SVG y grows downwards, the font's grows up: flip it here.
        transform = TransformPen(pen, (upm_scale, 0, 0, -upm_scale, x, 0))
        glyphs[glyph_name].draw(transform)
        pen_paths.append((index < SPLIT_AT, pen.getCommands()))

        bounds_pen = BoundsPen(glyphs)
        glyphs[glyph_name].draw(bounds_pen)
        if bounds_pen.bounds:
            x_min, y_min, x_max, y_max = bounds_pen.bounds
            box = [
                x + x_min * upm_scale,
                -(y_max * upm_scale),
                x + x_max * upm_scale,
                -(y_min * upm_scale),
            ]
            ink = [
                box[0] if ink[0] is None else min(ink[0], box[0]),
                box[1] if ink[1] is None else min(ink[1], box[1]),
                box[2] if ink[2] is None else max(ink[2], box[2]),
                box[3] if ink[3] is None else max(ink[3], box[3]),
            ]

        x += hmtx[glyph_name][0] * upm_scale

    # The viewBox is the ink itself, with a hair of margin, so the file has no
    # dead space and nothing is clipped.
    margin = 60.0
    view_x = ink[0] - margin
    view_y = ink[1] - margin
    view_w = ink[2] - ink[0] + margin * 2
    view_h = ink[3] - ink[1] + margin * 2

    def group(fill: str, keep: bool) -> str:
        commands = " ".join(path for is_first, path in pen_paths if is_first is keep)
        return f'  <path fill="{fill}" d="{commands}"/>'

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view_x:.1f} {view_y:.1f} {view_w:.1f} {view_h:.1f}" role="img" aria-label="{TEXT}">
  <title>{TEXT}</title>
{group(FIRST_FILL, True)}
{group(SECOND_FILL, False)}
</svg>
"""
    OUTPUT.write_text(svg, encoding="utf-8")
    print(f"wrote {OUTPUT} ({len(svg)} bytes, {view_w:.0f}x{view_h:.0f} units)")


if __name__ == "__main__":
    main()
