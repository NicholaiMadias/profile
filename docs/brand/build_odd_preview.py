#!/usr/bin/env python3
"""Write docs/brand/logo-preview.html: the official logo on one page.

Run after build_odd_logo.py. Standard library only. Images are embedded as
data URIs so the page works on its own.
"""
from __future__ import annotations

import base64
from pathlib import Path

HERE = Path(__file__).resolve().parent
L = HERE / "open-doors-digital"


def uri(name: str) -> str:
    data = (L / name).read_bytes()
    kind = "image/svg+xml" if name.endswith(".svg") else "image/png"
    return f"data:{kind};base64,{base64.b64encode(data).decode()}"


def main() -> None:
    sizes = "".join(
        f'<figure><img src="{uri(f"png/mark-tile-{px}.png")}" width="{px}" height="{px}" alt="Mini logo at {px} pixels"><figcaption>{px}</figcaption></figure>'
        for px in (128, 120, 96, 48, 32, 16))
    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Open Doors Digital logo</title>
<meta name="claude:search" content="A preview of the Open Doors Digital logo: a chrome O and two overlapping chrome Ds with light-blue glass door panels, with the name in thin silver letters. It shows the full logo, the mini logo at icon sizes from 16 to 128 pixels, the website header and a browser tab. Also called a brand preview or logo sign-off page.">
<link rel="icon" href="{uri('favicon.svg')}">
<style>
:root{{color-scheme:dark;--bg:#0b0f12;--ink:#e3e8eb;--muted:#9aa7ae;--line:#25323a;--glass:#8fd3df}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Segoe UI",system-ui,sans-serif;overflow-x:clip}}
main{{max-width:1120px;margin:0 auto;padding:28px 18px 56px}}
h1{{font-size:clamp(30px,5vw,46px);line-height:1.05;font-weight:300;margin:0 0 10px}}
h2{{font-size:22px;font-weight:400;margin:0 0 14px;color:var(--glass)}}
p{{margin:0 0 14px;max-width:62ch;color:var(--muted)}}
.hero{{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:28px;align-items:center;padding-bottom:30px}}
.hero img{{width:100%;height:auto;display:block;border-radius:14px}}
section{{border-top:1px solid var(--line);padding:28px 0}}
.sizes{{display:flex;flex-wrap:wrap;gap:22px;align-items:flex-end}}
figure{{margin:0;text-align:center}}figcaption{{font-size:13px;color:var(--muted)}}
.site{{background:#1d2f36;border-radius:12px;padding:0 22px;color:#f4f1e8}}
.site header{{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 0;border-bottom:1px solid #3b5660;flex-wrap:wrap}}
.brand{{display:flex;align-items:center;gap:12px;font-weight:300;letter-spacing:.01em;font-size:21px;color:#e3e8eb}}
.brand img{{width:44px;height:44px}}
.site nav{{display:flex;gap:6px 18px;flex-wrap:wrap;font-size:15px;opacity:.9}}
.site .lede{{padding:34px 0 38px;font-size:clamp(26px,4vw,38px);line-height:1.1;font-weight:600}}
.tabs{{background:#dfe3e6;border-radius:12px;padding:10px 10px 0;max-width:520px}}
.tab{{display:inline-flex;align-items:center;gap:8px;background:#fff;color:#20282d;border-radius:8px 8px 0 0;padding:8px 14px;font-size:14px}}
.tab img{{width:16px;height:16px}}
.light{{background:#fff;border-radius:12px;padding:22px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:22px;align-items:center}}
.light img{{width:100%;height:auto;display:block}}
@media(max-width:700px){{.hero,.light{{grid-template-columns:1fr}}}}
</style>
</head>
<body>
<main>
  <div class="hero">
    <img src="{uri('png/logo-stacked-on-dark.png')}" alt="Open Doors Digital logo: chrome O and overlapping Ds with glass door panels">
    <div>
      <h1>Your Open Doors Digital logo, redrawn</h1>
      <p>Your overlapping-D design as clean vector art: a chrome O, two chrome Ds with light-blue glass door panels, and the name in thin silver letters.</p>
      <p>The mini logo is the overlapping Ds alone. Below it is shown at real icon sizes, in the website header and in a browser tab.</p>
    </div>
  </div>
  <section>
    <h2>Mini logo at real sizes</h2>
    <p>From 96 px up it keeps the full chrome and glass. At 32 and 48 px the lines get thicker, and at 16 px the glass fills each D so the shape still reads.</p>
    <div class="sizes">{sizes}</div>
  </section>
  <section>
    <h2>On the website</h2>
    <div class="site">
      <header><span class="brand"><img src="{uri('mark.svg')}" alt="">Open Doors Digital</span>
        <nav><span>About</span><span>Apps</span><span>Toolbox</span><span>Case studies</span><span>Learn</span></nav></header>
      <div class="lede">Practical help with Microsoft 365, Google Workspace, and the devices your team depends on.</div>
    </div>
  </section>
  <section>
    <h2>Browser tab and white backgrounds</h2>
    <div class="tabs"><span class="tab"><img src="{uri('png/mark-tile-32.png')}" alt="">Open Doors Digital</span></div>
    <div class="light" style="margin-top:16px">
      <img src="{uri('png/logo-stacked-on-light.png')}" alt="Logo on white">
      <img src="{uri('png/logo-horizontal-on-light.png')}" alt="Header logo on white">
    </div>
  </section>
</main>
</body>
</html>
"""
    (HERE / "logo-preview.html").write_text(page, encoding="utf-8")
    print("wrote", HERE / "logo-preview.html", len(page))


if __name__ == "__main__":
    main()
