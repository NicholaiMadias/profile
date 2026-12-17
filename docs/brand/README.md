# Open Doors Digital logo

**Official logo: the overlapping Ds** (Nicholai's own design, Dec 17, 2026): a chrome "O" and two overlapping chrome "D"s with light-blue glass door panels, with "pen", "oors" and "igital" in thin silver letters. It replaces the earlier pick, concept B. The files in [`open-doors-digital/`](open-doors-digital/) are redrawn as vector art by `build_odd_logo.py`.

| Use | File |
| --- | --- |
| Full logo, his stacked layout | `logo-stacked-on-dark.svg`, `logo-stacked-on-light.svg` |
| Website header and wide spaces | `logo-horizontal-on-dark.svg`, `logo-horizontal-on-light.svg` |
| Mini logo (the overlapping Ds alone) | `mark.svg` (transparent), `mark-tile.svg` (dark tile) |
| Mini logo at 48 px and below | `mark-small.svg`, `mark-small-tile.svg` (thicker lines, flat colour) |
| Favicon | `favicon.svg`, `png/mark-tile-16.png`, `png/mark-tile-32.png` |
| Google OAuth consent screen logo (120 x 120) | `png/google-consent-screen-logo-120.png` |
| Workspace Marketplace icons | `png/mark-tile-{32,48,96,128}.png` |
| Apple touch icon, profiles | `png/mark-tile-180.png`, `png/mark-tile-512.png` |

The mini logo has three drawings for different sizes, so it stays readable: full chrome and glass from 96 px up, thicker flat lines at 32 and 48 px, and at 16 px the glass fills the inside of each D.

The website drafts in `public/opendoorsdigital-preview/` use `brand/mark.svg` in the header and `brand/favicon.svg` (with 16 and 32 px PNG fallbacks and a 180 px Apple touch icon) as the favicon. Rebuild everything with:

```sh
python3 -m pip install cairosvg fonttools
python3 docs/brand/build_odd_logo.py
```

Individual apps (Open Doors Unzip, Open Doors PDF Signer, Nexus Assist) keep their own app icons for their store listings.

## The three concepts

Three earlier open-door concepts, drawn before Nicholai shared his own design. Kept for reference only.

| Concept | Idea |
| --- | --- |
| A, Ajar (`concepts/a-ajar`) | Outlined door frame, door swung open, light on the floor. Line style. |
| B, Light Through (`concepts/b-light-through`), picked first, then replaced | Solid lit arched doorway with the door opened inward. Boldest shape. |
| C, Pixel Door (`concepts/c-pixel-door`) | Door on a 16 x 16 pixel grid that breaks into pixels as it opens. Sharpest at 16 px. |

Open `preview.html` in a browser to compare them side by side.

## Files in each concept folder

- `icon-tile.svg`: neon icon on a black rounded tile. Main app icon; works on black and on white.
- `icon-on-dark.svg`: neon icon, transparent background, for dark pages.
- `icon-on-light.svg`: black and green icon, transparent background, for white pages.
- `wordmark-on-dark.svg`, `wordmark-on-light.svg`: icon plus "Open Doors Digital".
- `png/icon-{16,32,48,96,120,128,512}.png`: exports of the tile.
  - 120: Google OAuth consent screen logo.
  - 32, 48, 96, 128: Google Workspace Marketplace icons.
  - 16 and 32: favicon. 512: app stores and social profiles.
- `png/wordmark-on-dark.png`, `png/wordmark-on-light.png`: wordmark images.

## Colours

| Use | Colour |
| --- | --- |
| Neon (icon on dark, "Digital" on dark) | `#39ff14` |
| Tile | `#050807` |
| Text on dark | `#f4f1e8` |
| Icon on white | `#0b0b0b` |
| Green accent on white | `#14912f` |

The wordmark is set in Inter (SIL Open Font License) and converted to outlines, so the SVGs need no font.

## Rebuilding the concepts

```sh
python3 -m pip install cairosvg fonttools
python3 docs/brand/build_brand.py
python3 docs/brand/build_preview.py
```

`build_brand.py` expects Inter in `/usr/share/fonts/opentype/inter`; set `INTER_DIR` if it is elsewhere.
