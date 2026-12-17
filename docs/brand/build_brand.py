#!/usr/bin/env python3
"""Build the Open Doors Digital logo concepts.

Writes SVG and PNG files for three logo concepts into docs/brand/concepts/.

Requirements (only for rebuilding; the generated files are committed):
    python3 -m pip install cairosvg fonttools
The wordmark text is converted to outlines from Inter (SIL Open Font License),
so the SVGs need no web font. Set INTER_DIR if Inter is installed elsewhere.

Usage:
    python3 docs/brand/build_brand.py
"""
from __future__ import annotations

import os
from pathlib import Path

import cairosvg
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
OUT = HERE / "concepts"
INTER_DIR = Path(os.environ.get("INTER_DIR", "/usr/share/fonts/opentype/inter"))

# Palette from public/opendoorsdigital-preview/site.css
BLACK = "#000000"
TILE = "#050807"
NEON = "#39ff14"
INK = "#0b0b0b"      # glyph colour on white
GREEN = "#14912f"    # accent on white (passes 4.5:1 on #fff)
WHITE = "#f4f1e8"    # cream text on black

PNG_SIZES = [16, 32, 48, 96, 120, 128, 512]


# ---------------------------------------------------------------- glyphs
# Every glyph is drawn on a 64 x 64 canvas. `fg` is the main colour and
# `accent` the colour used for light and secondary parts.

def glyph_ajar(fg: str, accent: str) -> str:
    """Concept A, "Ajar": an outlined door frame with the door swung open."""
    return f"""
  <path d="M28 52 H42 L52 61 H22 Z" fill="{accent}" opacity=".35"/>
  <rect x="22" y="16" width="20" height="36" fill="{accent}" opacity=".22"/>
  <path d="M19 55 V13 H45 V55" fill="none" stroke="{fg}" stroke-width="6" stroke-linejoin="miter"/>
  <path d="M22 16 L33 20.5 V49.5 L22 52 Z M27.3 35 A2.2 2.2 0 1 0 31.7 35 A2.2 2.2 0 1 0 27.3 35 Z" fill="{fg}" fill-rule="evenodd"/>"""


def glyph_light(fg: str, accent: str) -> str:
    """Concept B, "Light Through": a lit arched doorway, door opened inward."""
    return f"""
  <path d="M31 54 H45 L55 62 H28 Z" fill="{accent}" opacity=".4"/>
  <path d="M19 54 V29 A13 13 0 0 1 45 29 V54 Z M23.5 29.5 L31 32.5 V50.5 L23.5 54 Z" fill="{fg}" fill-rule="evenodd"/>"""


def glyph_pixel(fg: str, accent: str) -> str:
    """Concept C, "Pixel Door": a door that opens into pixels.

    Drawn on a 16 x 16 grid (4 units per cell) so it stays sharp at 16 px.
    """
    cells_fg = []
    # frame: left column 3, right column 12, top row 2, rows 2..13
    for r in range(2, 14):
        cells_fg.append((3, r))
        cells_fg.append((12, r))
    for c in range(4, 12):
        cells_fg.append((c, 2))
    # solid door panel, columns 4..6, rows 3..13, with a knob hole
    for c in range(4, 7):
        for r in range(3, 14):
            if (c, r) != (6, 8):
                cells_fg.append((c, r))
    # pixels breaking away from the door's free edge
    cells_accent = [(7, 3), (7, 5), (7, 6), (7, 9), (7, 11), (7, 12), (7, 13),
                    (8, 4), (8, 8), (8, 11), (9, 6), (9, 12), (10, 9)]
    rects = "".join(
        f'<rect x="{c*4}" y="{r*4}" width="4" height="4"/>' for c, r in cells_fg)
    accents = "".join(
        f'<rect x="{c*4}" y="{r*4}" width="4" height="4"/>' for c, r in cells_accent)
    return f"""
  <g fill="{fg}" shape-rendering="crispEdges">{rects}</g>
  <g fill="{accent}" shape-rendering="crispEdges">{accents}</g>"""


CONCEPTS = {
    "a-ajar": ("Ajar", glyph_ajar,
               "An outlined door frame with the door swung open and light on the floor. Clean line style."),
    "b-light-through": ("Light Through", glyph_light,
                        "A solid, lit arched doorway with the door opened inward. Warm and simple."),
    "c-pixel-door": ("Pixel Door", glyph_pixel,
                     "A door built on a pixel grid that breaks open into pixels. Sharpest at tiny sizes."),
}


# ---------------------------------------------------------------- wordmark text
_fonts: dict[str, TTFont] = {}


def text_path(text: str, weight: str, size: float, x: float, baseline: float) -> tuple[str, float]:
    """Return (svg path data, advance width) for text set in Inter."""
    if weight not in _fonts:
        _fonts[weight] = TTFont(INTER_DIR / f"Inter-{weight}.otf")
    font = _fonts[weight]
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    scale = size / font["head"].unitsPerEm
    pen = SVGPathPen(gs)
    cursor = 0.0
    for ch in text:
        name = cmap.get(ord(ch))
        if name is None:
            continue
        tpen = TransformPen(pen, (scale, 0, 0, -scale, x + cursor * scale, baseline))
        gs[name].draw(tpen)
        cursor += gs[name].width
    return pen.getCommands(), cursor * scale


def wordmark(glyph, on_dark: bool) -> str:
    fg, accent = (NEON, NEON) if on_dark else (INK, GREEN)
    word1 = WHITE if on_dark else INK
    word2 = NEON if on_dark else GREEN
    size = 30
    x0 = 80
    d1, w1 = text_path("Open Doors", "Bold", size, x0, 43)
    d2, w2 = text_path("Digital", "Medium", size, x0 + w1 + 9, 43)
    width = round(x0 + w1 + 9 + w2 + 8)
    tile = (f'<rect width="64" height="64" rx="14" fill="{TILE}"/>' if on_dark else "")
    bg = f'<rect width="{width}" height="64" fill="{BLACK}"/>' if on_dark else ""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 64" width="{width*3}" height="192" role="img" aria-label="Open Doors Digital">
  {bg}
  <g>{tile}{glyph(fg, accent)}
  </g>
  <path d="{d1}" fill="{word1}"/>
  <path d="{d2}" fill="{word2}"/>
</svg>
"""


def tile_svg(glyph) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512" role="img" aria-label="Open Doors Digital">
  <rect width="64" height="64" rx="14" fill="{TILE}"/>{glyph(NEON, NEON)}
</svg>
"""


def glyph_svg(glyph, on_dark: bool) -> str:
    fg, accent = (NEON, NEON) if on_dark else (INK, GREEN)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512" role="img" aria-label="Open Doors Digital">{glyph(fg, accent)}
</svg>
"""


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for slug, (_title, glyph, _desc) in CONCEPTS.items():
        d = OUT / slug
        (d / "png").mkdir(parents=True, exist_ok=True)
        files = {
            "icon-tile.svg": tile_svg(glyph),
            "icon-on-dark.svg": glyph_svg(glyph, True),
            "icon-on-light.svg": glyph_svg(glyph, False),
            "wordmark-on-dark.svg": wordmark(glyph, True),
            "wordmark-on-light.svg": wordmark(glyph, False),
        }
        for name, svg in files.items():
            (d / name).write_text(svg, encoding="utf-8")
        for px in PNG_SIZES:
            cairosvg.svg2png(bytestring=files["icon-tile.svg"].encode(),
                             write_to=str(d / "png" / f"icon-{px}.png"),
                             output_width=px, output_height=px)
        cairosvg.svg2png(bytestring=files["wordmark-on-dark.svg"].encode(),
                         write_to=str(d / "png" / "wordmark-on-dark.png"))
        cairosvg.svg2png(bytestring=files["wordmark-on-light.svg"].encode(),
                         write_to=str(d / "png" / "wordmark-on-light.png"))
        print("built", slug)


if __name__ == "__main__":
    main()
