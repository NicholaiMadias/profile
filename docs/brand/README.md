# Open Doors Digital logo

**Official logo: concept B, Light Through** (picked by Nicholai on Dec 17, 2026). Use the files in [`open-doors-digital/`](open-doors-digital/):

| Use | File |
| --- | --- |
| Google OAuth consent screen logo (120 x 120) | `open-doors-digital/png/google-consent-screen-logo-120.png` |
| Workspace Marketplace icons | `open-doors-digital/png/logo-icon-{32,48,96,128}.png` |
| Favicon | `open-doors-digital/logo-icon-tile.svg`, or `png/logo-icon-{16,32}.png` |
| Profiles and app stores | `open-doors-digital/png/logo-icon-512.png` |
| Header on a dark page | `open-doors-digital/logo-wordmark-on-dark.svg` |
| Header on a white page | `open-doors-digital/logo-wordmark-on-light.svg` |
| Icon alone on dark or white | `open-doors-digital/logo-icon-on-dark.svg`, `logo-icon-on-light.svg` |

Individual apps (Open Doors Unzip, Open Doors PDF Signer, Nexus Assist) keep their own app icons for their Marketplace and store listings. This logo is for Open Doors Digital itself and for any consent screen that shows the Open Doors Digital name.

The live site (opendoorsdigital.org) does not use it yet.

## The three concepts

Three original open-door logo concepts were drawn for the site's black and neon-green style. A and C are kept here for reference.

| Concept | Idea |
| --- | --- |
| A, Ajar (`concepts/a-ajar`) | Outlined door frame, door swung open, light on the floor. Line style. |
| B, Light Through (`concepts/b-light-through`), **picked** | Solid lit arched doorway with the door opened inward. Boldest shape. |
| C, Pixel Door (`concepts/c-pixel-door`) | Door on a 16 x 16 pixel grid that breaks into pixels as it opens. Sharpest at 16 px. |

Open `preview.html` in a browser to compare them side by side. Rebuilding (below) does not update `open-doors-digital/`; copy the B files there again if B changes.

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

## Rebuilding

```sh
python3 -m pip install cairosvg fonttools
python3 docs/brand/build_brand.py
python3 docs/brand/build_preview.py
```

`build_brand.py` expects Inter in `/usr/share/fonts/opentype/inter`; set `INTER_DIR` if it is elsewhere.
