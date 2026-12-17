#!/usr/bin/env python3
"""
Build the shop's logo as real vector assets.

One lockup - the shield and the "Mobile Magic" wordmark drawn together - is
what the header, the hero and the favicon all use, so the brand stops living
in a painted photo and a 264px raster.

Run from the repo root:  python3 scripts/logo-lockup.py
Needs: fonttools  (pip install fonttools)

Output:
  src/assets/logo-lockup.svg        dark ink, for light backgrounds (header)
  src/assets/logo-lockup-light.svg  light ink, for dark backgrounds (footer, hero)
  src/assets/logo-mark.svg          the shield alone
  public/favicon.svg                the shield alone, square, for the browser tab

The wordmark is Cairo at weight 800 - the family the whole site uses - turned
into outlines, so the file needs no font to render and stays sharp at any size.
"""
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "scripts/fonts/Cairo.ttf"

OUT_DARK = ROOT / "src/assets/logo-lockup.svg"
OUT_LIGHT = ROOT / "src/assets/logo-lockup-light.svg"
OUT_MARK = ROOT / "src/assets/logo-mark.svg"
OUT_FAVICON = ROOT / "public/favicon.svg"

WEIGHT = 800
FIRST_WORD = "Mobile"
SECOND_WORD = " Magic"

# The shield, in a 100 x 110 box: navy rim, white left half, blue right half,
# the same silhouette and split as the logo the shop already uses.
SHIELD = (
    "M50 2C63 11 77 15 94 16L94 50C94 78 76 98 50 108C24 98 6 78 6 50L6 16"
    "C23 15 37 11 50 2Z"
)
SHIELD_FIELD_SCALE = 0.84
SHIELD_BOX = (100.0, 110.0)

INK = {
    "dark": {"first": "#0B1B33", "second": "#0A58CA", "rim": "#0B2A5B"},
    "light": {"first": "#FFFFFF", "second": "#38BDF8", "rim": "#0B2A5B"},
}


def wordmark_paths(scale: float) -> tuple[list[tuple[bool, str]], tuple[float, float, float, float]]:
    """Outline the wordmark at `scale` units per em, split into the two words."""
    font = instantiateVariableFont(TTFont(FONT), {"wght": WEIGHT, "slnt": 0})
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    unit = scale / font["head"].unitsPerEm

    paths: list[tuple[bool, str]] = []
    x = 0.0
    ink = [None, None, None, None]
    for character in FIRST_WORD + SECOND_WORD:
        if character == " ":
            x += hmtx[cmap[ord(" ")]][0] * unit
            continue
        name = cmap[ord(character)]
        pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.1f}")
        glyphs[name].draw(TransformPen(pen, (unit, 0, 0, -unit, x, 0)))
        paths.append((len(paths) < len(FIRST_WORD.replace(" ", "")), pen.getCommands()))

        bounds_pen = BoundsPen(glyphs)
        glyphs[name].draw(bounds_pen)
        if bounds_pen.bounds is not None:
            x_min, y_min, x_max, y_max = bounds_pen.bounds
            box = (x + x_min * unit, -y_max * unit, x + x_max * unit, -y_min * unit)
            ink = [
                box[0] if ink[0] is None else min(ink[0], box[0]),
                box[1] if ink[1] is None else min(ink[1], box[1]),
                box[2] if ink[2] is None else max(ink[2], box[2]),
                box[3] if ink[3] is None else max(ink[3], box[3]),
            ]
        x += hmtx[name][0] * unit
    return paths, (ink[0], ink[1], ink[2], ink[3])


def shield_svg(colours: dict, width: float, height: float, ox: float, oy: float) -> str:
    """The shield as a group placed at (ox, oy) inside a `width` x `height` box."""
    sx = width / SHIELD_BOX[0]
    sy = height / SHIELD_BOX[1]
    cx, cy = SHIELD_BOX[0] / 2, SHIELD_BOX[1] / 2
    inner = (
        f"translate({cx:.2f} {cy:.2f}) scale({SHIELD_FIELD_SCALE}) "
        f"translate({-cx:.2f} {-cy:.2f})"
    )
    return f"""  <g transform="translate({ox:.2f} {oy:.2f}) scale({sx:.4f} {sy:.4f})">
    <defs>
      <linearGradient id="shieldBlue" x1="0" y1="0" x2="0.9" y2="1">
        <stop offset="0" stop-color="#3E9BFF"/>
        <stop offset="1" stop-color="#0A3F8F"/>
      </linearGradient>
      <clipPath id="shieldRight"><rect x="50" y="0" width="50" height="110"/></clipPath>
    </defs>
    <path d="{SHIELD}" fill="{colours['rim']}"/>
    <g transform="{inner}">
      <path d="{SHIELD}" fill="#FFFFFF"/>
      <g clip-path="url(#shieldRight)">
        <path d="{SHIELD}" fill="url(#shieldBlue)"/>
      </g>
    </g>
  </g>"""


def lockup(colours: dict) -> str:
    text_height = 52.0            # cap height of the wordmark
    scale = text_height / 0.72    # Cairo's caps sit near 0.72 em
    paths, ink = wordmark_paths(scale)
    text_w = ink[2] - ink[0]
    text_h = ink[3] - ink[1]

    shield_h = 110.0
    shield_w = 100.0
    gap = 26.0
    total_w = shield_w + gap + text_w
    total_h = shield_h

    # Centre the wordmark against the shield, and pull the whole box tight.
    tx = shield_w + gap - ink[0]
    ty = shield_h / 2 - (ink[1] + text_h / 2)

    first = " ".join(p for is_first, p in paths if is_first)
    second = " ".join(p for is_first, p in paths if not is_first)

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w:.1f} {total_h:.1f}" role="img" aria-label="Mobile Magic">
  <title>Mobile Magic</title>
{shield_svg(colours, shield_w, shield_h, 0.0, 0.0)}
  <g transform="translate({tx:.2f} {ty:.2f})">
    <path fill="{colours['first']}" d="{first}"/>
    <path fill="{colours['second']}" d="{second}"/>
  </g>
</svg>
"""


def mark(colours: dict, pad: float = 0.0) -> str:
    w = SHIELD_BOX[0] + pad * 2
    h = SHIELD_BOX[1] + pad * 2
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="Mobile Magic">
  <title>Mobile Magic</title>
{shield_svg(colours, SHIELD_BOX[0], SHIELD_BOX[1], pad, pad)}
</svg>
"""


def main() -> None:
    OUT_DARK.write_text(lockup(INK["dark"]), encoding="utf-8")
    OUT_LIGHT.write_text(lockup(INK["light"]), encoding="utf-8")
    OUT_MARK.write_text(mark(INK["dark"]), encoding="utf-8")
    OUT_FAVICON.write_text(mark(INK["dark"], pad=6.0), encoding="utf-8")
    for path in (OUT_DARK, OUT_LIGHT, OUT_MARK, OUT_FAVICON):
        print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
