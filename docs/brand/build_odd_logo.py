#!/usr/bin/env python3
"""Build the official Open Doors Digital logo: chrome "O" and overlapping "DD".

Redrawn as vector art from Nicholai's own design (Dec 17, 2026): a chrome O
and two overlapping chrome Ds with light-blue glass door panels, with
"pen", "oors" and "igital" set in thin silver letters beside them.

Outputs:
  docs/brand/open-doors-digital/   logo files (SVG + PNG)
  public/opendoorsdigital-preview/brand/   files the website pages use

Requirements (only for rebuilding; generated files are committed):
    python3 -m pip install cairosvg fonttools
Text is outlined from Inter Light (SIL Open Font License). Set INTER_DIR if
Inter is installed somewhere other than /usr/share/fonts/opentype/inter.
"""
from __future__ import annotations

import os
from pathlib import Path

import cairosvg
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
OUT = HERE / "open-doors-digital"
SITE = REPO / "public" / "opendoorsdigital-preview" / "brand"
INTER_DIR = Path(os.environ.get("INTER_DIR", "/usr/share/fonts/opentype/inter"))

TILE = "#0f171b"       # dark tile behind the mini logo
EDGE = "#3a454c"       # dark edge that keeps chrome readable on white
GROOVE = "#7d8990"     # centre line that gives the chrome its bevel
GLASS_EDGE = "#3c8f9f"

# ------------------------------------------------------------------ geometry
# Coordinates follow the layout of the reference design (1024 px canvas).
D1 = (158, 442)        # top-left of the first D
D2 = (252, 607)        # top-left of the second D
D_H = 252              # height of each D
D_STEM = 82            # straight part of the top and bottom bars
D_RX = 112             # horizontal radius of the bowl


def d_path(x: float, y: float) -> str:
    r = D_H / 2
    return (f"M{x} {y} H{x + D_STEM} A{D_RX} {r} 0 0 1 {x + D_STEM} {y + D_H} "
            f"H{x} Z")


def panel(x: float, y: float) -> str:
    """Glass door panel inside the D's stem, drawn slightly ajar."""
    return (f"M{x + 22} {y + 22} L{x + 72} {y + 40} L{x + 72} {y + D_H - 36} "
            f"L{x + 22} {y + D_H - 22} Z")


def counter_fill(x: float, y: float, inset: float) -> str:
    """The whole inside of a D, used as glass at tiny sizes."""
    r = D_H / 2 - inset
    return (f"M{x + inset} {y + inset} H{x + D_STEM} A{D_RX - inset} {r} 0 0 1 "
            f"{x + D_STEM} {y + D_H - inset} H{x + inset} Z")


# ------------------------------------------------------------------ defs
def defs(p: str) -> str:
    """Gradients. `p` prefixes ids so files can be combined safely."""
    return f"""<defs>
  <linearGradient id="{p}chrome" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".28" stop-color="#c9d1d6"/>
    <stop offset=".5" stop-color="#8e99a0"/><stop offset=".72" stop-color="#eef2f4"/>
    <stop offset="1" stop-color="#9aa5ac"/>
  </linearGradient>
  <linearGradient id="{p}glass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#e4fafd"/><stop offset=".45" stop-color="#9fdbe5"/>
    <stop offset="1" stop-color="#5eb2c2"/>
  </linearGradient>
  <linearGradient id="{p}silver" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#b8c2c8"/>
    <stop offset="1" stop-color="#e3e8eb"/>
  </linearGradient>
  <linearGradient id="{p}graphite" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#5d6a72"/><stop offset="1" stop-color="#2f383e"/>
  </linearGradient>
</defs>"""


def chrome_stroke(d: str, p: str, width: float, detail: bool) -> str:
    out = f'<path d="{d}" fill="none" stroke="{EDGE}" stroke-width="{width + 8}" stroke-linejoin="miter"/>'
    if detail:
        out += (f'<path d="{d}" fill="none" stroke="url(#{p}chrome)" stroke-width="{width}" stroke-linejoin="miter"/>'
                f'<path d="{d}" fill="none" stroke="{GROOVE}" stroke-width="{max(2.5, width * .09)}" opacity=".75"/>')
    else:
        out += f'<path d="{d}" fill="none" stroke="#d3dadf" stroke-width="{width}" stroke-linejoin="miter"/>'
    return out


def glass(d: str, p: str, detail: bool) -> str:
    if detail:
        return (f'<path d="{d}" fill="url(#{p}glass)" stroke="{GLASS_EDGE}" stroke-width="4" '
                f'stroke-linejoin="round" opacity=".95"/>')
    return f'<path d="{d}" fill="#8fd3df" stroke="{GLASS_EDGE}" stroke-width="5"/>'


def dd(p: str, size: str) -> str:
    """The overlapping Ds. size: 'detail' (96 px and up), 'bold' (32-48), 'tiny' (16)."""
    detail = size == "detail"
    width = {"detail": 30, "bold": 44, "tiny": 58}[size]
    parts = []
    for (x, y) in (D1, D2):
        if size == "tiny":
            parts.append(f'<path d="{counter_fill(x, y, width / 2)}" fill="#8fd3df"/>')
        else:
            parts.append(glass(panel(x, y), p, detail))
        parts.append(chrome_stroke(d_path(x, y), p, width, detail))
    return "".join(parts)


def o_ring(p: str) -> str:
    return (f'<ellipse cx="317" cy="277" rx="100" ry="110" fill="none" stroke="{EDGE}" stroke-width="40"/>'
            f'<ellipse cx="317" cy="277" rx="100" ry="110" fill="none" stroke="url(#{p}chrome)" stroke-width="32"/>'
            f'<ellipse cx="317" cy="277" rx="100" ry="110" fill="none" stroke="{GROOVE}" stroke-width="3" opacity=".75"/>')


# Bounding box of the DD group in design units (strokes included).
DD_BOX = (D1[0] - 30, D1[1] - 30, D2[0] + D_STEM + D_RX + 30, D2[1] + D_H + 30)


def mark_svg(size: str, tile: bool, px: int = 512) -> str:
    """Square mini logo: overlapping Ds, optionally on a dark rounded tile."""
    p = "m"
    x0, y0, x1, y1 = DD_BOX
    w, h = x1 - x0, y1 - y0
    side = h / (0.84 if tile else 0.96)
    vx = x0 + w / 2 - side / 2
    vy = y0 + h / 2 - side / 2
    bg = (f'<rect x="{vx}" y="{vy}" width="{side}" height="{side}" rx="{side * .22}" fill="{TILE}"/>'
          if tile else "")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx:.1f} {vy:.1f} {side:.1f} {side:.1f}" '
            f'width="{px}" height="{px}" role="img" aria-label="Open Doors Digital">'
            f'{defs(p)}{bg}{dd(p, size)}</svg>\n')


# ------------------------------------------------------------------ text
_fonts: dict[str, TTFont] = {}


def text_path(text: str, size: float, x: float, baseline: float, weight: str = "Light") -> tuple[str, float]:
    if weight not in _fonts:
        _fonts[weight] = TTFont(INTER_DIR / f"Inter-{weight}.otf")
    font = _fonts[weight]
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    scale = size / font["head"].unitsPerEm
    pen = SVGPathPen(gs)
    cursor = 0.0
    for ch in text:
        name = cmap[ord(ch)]
        gs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x + cursor * scale, baseline)))
        cursor += gs[name].width
    return pen.getCommands(), cursor * scale


def stacked_svg(on_dark: bool) -> str:
    """His layout: chrome O + "pen", overlapping DD + "oors" / "igital"."""
    p = "s"
    fill = f"url(#{p}silver)" if on_dark else f"url(#{p}graphite)"
    size = 196
    lines = [("pen", 432, 372), ("oors", 392, 610), ("igital", 474, 828)]
    words = []
    right = 0
    for word, x, base in lines:
        d, wd = text_path(word, size, x, base)
        right = max(right, x + wd)
        stroke = ' stroke="#3a454c" stroke-width="1.5"' if on_dark else ""
        words.append(f'<path d="{d}" fill="{fill}"{stroke}/>')
    vx, vy = 110, 140
    vw, vh = right + 40 - vx, 900 - vy
    bg = f'<rect x="{vx}" y="{vy}" width="{vw:.0f}" height="{vh}" fill="#0b0f12"/>' if on_dark else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx} {vy} {vw:.0f} {vh}" '
            f'width="{vw:.0f}" height="{vh}" role="img" aria-label="Open Doors Digital">'
            f'{defs(p)}{bg}{o_ring(p)}{dd(p, "detail")}{"".join(words)}</svg>\n')


def horizontal_svg(on_dark: bool) -> str:
    """Header lockup: the overlapping Ds and "Open Doors Digital" on one line."""
    p = "h"
    fill = f"url(#{p}silver)" if on_dark else f"url(#{p}graphite)"
    x0, y0, x1, y1 = DD_BOX
    h = y1 - y0
    size = h * .36
    tx = x1 + 70
    base = y0 + h / 2 + size * .36
    d, wd = text_path("Open Doors Digital", size, tx, base)
    vw = tx + wd + 30 - x0
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {vw:.0f} {h}" '
            f'width="{vw / h * 120:.0f}" height="120" role="img" aria-label="Open Doors Digital">'
            f'{defs(p)}{dd(p, "detail")}<path d="{d}" fill="{fill}"/></svg>\n')


# ------------------------------------------------------------------ build
def png(svg: str, path: Path, px: int | None = None) -> None:
    kw = {"output_width": px, "output_height": px} if px else {}
    cairosvg.svg2png(bytestring=svg.encode(), write_to=str(path), **kw)


def size_for(px: int) -> str:
    return "tiny" if px <= 20 else "bold" if px <= 48 else "detail"


def main() -> None:
    (OUT / "png").mkdir(parents=True, exist_ok=True)
    SITE.mkdir(parents=True, exist_ok=True)
    svgs = {
        "logo-stacked-on-dark.svg": stacked_svg(True),
        "logo-stacked-on-light.svg": stacked_svg(False),
        "logo-horizontal-on-dark.svg": horizontal_svg(True),
        "logo-horizontal-on-light.svg": horizontal_svg(False),
        "mark.svg": mark_svg("detail", False),
        "mark-tile.svg": mark_svg("detail", True),
        "mark-small.svg": mark_svg("bold", False),
        "mark-small-tile.svg": mark_svg("bold", True),
        "favicon.svg": mark_svg("bold", True, 32),
    }
    for name, svg in svgs.items():
        (OUT / name).write_text(svg, encoding="utf-8")
    for px in (16, 32, 48, 96, 120, 128, 180, 512):
        png(mark_svg(size_for(px), True), OUT / "png" / f"mark-tile-{px}.png", px)
        png(mark_svg(size_for(px), False), OUT / "png" / f"mark-{px}.png", px)
    png(mark_svg("detail", True), OUT / "png" / "google-consent-screen-logo-120.png", 120)
    for name in ("logo-stacked-on-dark", "logo-stacked-on-light",
                 "logo-horizontal-on-dark", "logo-horizontal-on-light"):
        png(svgs[name + ".svg"], OUT / "png" / f"{name}.png")
    # Files the website pages use.
    (SITE / "mark.svg").write_text(svgs["mark.svg"], encoding="utf-8")
    (SITE / "favicon.svg").write_text(svgs["favicon.svg"], encoding="utf-8")
    png(mark_svg("tiny", True), SITE / "favicon-16.png", 16)
    png(mark_svg("bold", True), SITE / "favicon-32.png", 32)
    png(mark_svg("detail", True), SITE / "apple-touch-icon.png", 180)
    print("built", OUT, "and", SITE)


if __name__ == "__main__":
    main()
