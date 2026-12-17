#!/usr/bin/env python3
"""Write docs/brand/preview.html: one page showing the three logo concepts.

Run after build_brand.py. Uses only the standard library.
"""
from __future__ import annotations

import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
C = HERE / "concepts"

CONCEPTS = [
    ("A", "a-ajar", "Ajar",
     "An outlined door frame with the door swung open and light spilling onto the floor. A clean line style that matches technical, consulting work."),
    ("B", "b-light-through", "Light Through",
     "A solid arched doorway full of light, with the door opened inward. The warmest of the three, and the boldest shape at a distance."),
    ("C", "c-pixel-door", "Pixel Door",
     "A door drawn on a pixel grid that breaks apart into pixels as it opens. The most \u201cdigital\u201d look, and the sharpest at 16 px."),
]


def svg(slug: str, name: str, cls: str) -> str:
    text = (C / slug / name).read_text(encoding="utf-8")
    text = re.sub(r'\s(width|height)="\d+"', "", text, count=2)
    return text.replace("<svg ", f'<svg class="{cls}" aria-hidden="true" ', 1).replace(' role="img" aria-label="Open Doors Digital"', "")


def card(letter: str, slug: str, title: str, desc: str) -> str:
    sizes = "".join(
        f'<figure><div class="sz" style="width:{px}px;height:{px}px">{svg(slug, "icon-tile.svg", "fill")}</div><figcaption>{px}</figcaption></figure>'
        for px in (16, 32, 48, 96))
    return f"""
<section class="concept" id="concept-{letter.lower()}">
  <div class="hero">{svg(slug, "icon-tile.svg", "big")}</div>
  <div class="info">
    <h2><span class="tag">{letter}</span> {title}</h2>
    <p>{desc}</p>
    <div class="sizes">{sizes}</div>
    <p class="hint">Actual sizes: favicon, Marketplace icons and app tiles.</p>
  </div>
  <div class="marks">
    <div class="panel dark">{svg(slug, "wordmark-on-dark.svg", "wm")}</div>
    <div class="panel light">{svg(slug, "wordmark-on-light.svg", "wm")}</div>
    <div class="pair">
      <div class="panel dark sq">{svg(slug, "icon-on-dark.svg", "ic")}</div>
      <div class="panel light sq">{svg(slug, "icon-on-light.svg", "ic")}</div>
    </div>
  </div>
</section>"""


PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Open Doors Digital logo concepts</title>
<meta name="claude:search" content="A one-page preview of three logo concepts for Open Doors Digital, each an open-door icon with a wordmark. It shows each logo large, at favicon and app-icon sizes, and on black and white backgrounds, in a black and neon-green style. Also known as a logo picker or brand mood board.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#000;--ink:#f4f1e8;--neon:#39ff14;--soft:#b9ffa8;--line:#1f3a1a;--muted:#a9bbb5}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,"Segoe UI",system-ui,sans-serif;overflow-x:clip}
header,main,footer{max-width:1180px;margin:0 auto;padding:0 18px}
header{padding-top:40px;padding-bottom:28px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:end}
h1{font-size:clamp(32px,6vw,50px);line-height:1.05;margin:0 0 12px;font-weight:800}
header p{margin:0;max-width:60ch;color:var(--muted)}
.trio{display:flex;gap:10px}
.trio a{display:block;width:64px;height:64px}
.trio svg{width:100%;height:100%}
.concept{display:grid;grid-template-columns:220px minmax(0,1fr) minmax(0,1.25fr);gap:28px;padding:34px 0;border-top:1px solid var(--line);align-items:start}
.big{width:220px;height:220px;display:block}
h2{margin:0 0 8px;font-size:28px;line-height:1.1;color:var(--neon)}
.tag{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:8px;background:var(--neon);color:#000;font-size:20px;margin-right:6px;vertical-align:2px}
.info p{margin:0 0 14px}
.sizes{display:flex;gap:18px;align-items:flex-end;flex-wrap:wrap}
figure{margin:0;text-align:center}
figcaption{font-size:13px;color:var(--muted)}
.sz svg{width:100%;height:100%;display:block}
.hint{font-size:13px;color:var(--muted);margin-top:8px!important}
.marks{display:grid;gap:12px}
.panel{border-radius:12px;padding:18px;display:grid;place-items:center}
.dark{background:#000;border:1px solid var(--line)}
.light{background:#fff}
.wm{width:100%;max-width:440px;height:auto;display:block}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.ic{width:84px;height:84px}
footer{padding-top:28px;padding-bottom:48px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
footer strong{color:var(--neon)}
@media(max-width:900px){.concept{grid-template-columns:140px minmax(0,1fr)}.big{width:140px;height:140px}.marks{grid-column:1/-1}}
@media(max-width:560px){header{grid-template-columns:1fr}.concept{grid-template-columns:1fr}.big{width:160px;height:160px}}
</style>
</head>
<body>
<header>
  <div>
    <h1>Three logos for Open Doors Digital</h1>
    <p>Each is an original open-door mark, shown large, at real icon sizes, and on black and white. Pick A, B or C, or ask for changes to one.</p>
  </div>
  <nav class="trio" aria-label="Jump to a concept">%TRIO%</nav>
</header>
<main>%CARDS%
</main>
<footer>
  <p><strong>What comes with each:</strong> icon on a black tile, icon alone for dark and light backgrounds, wordmark for dark and light, and PNGs at 16, 32, 48, 96, 120 (Google sign-in screen), 128 and 512 px.</p>
  <p>Wordmark set in Inter, outlined so it needs no font. Nothing on the live site changes until you pick.</p>
</footer>
</body>
</html>
"""


def main() -> None:
    trio = "".join(
        f'<a href="#concept-{l.lower()}" aria-label="Concept {l}: {t}">{svg(s, "icon-tile.svg", "")}</a>'
        for l, s, t, _ in CONCEPTS)
    cards = "".join(card(*c) for c in CONCEPTS)
    out = PAGE.replace("%TRIO%", trio).replace("%CARDS%", cards)
    (HERE / "preview.html").write_text(out, encoding="utf-8")
    print("wrote", HERE / "preview.html", len(out), "bytes")


if __name__ == "__main__":
    main()
