# Open Doors Digital logo concepts

Three original open-door logo concepts for Open Doors Digital, drawn for the site's black and neon-green style. None of them is live yet: nothing in `public/` or on opendoorsdigital.org uses these files until one concept is picked.

| Concept | Idea |
| --- | --- |
| A, Ajar (`concepts/a-ajar`) | Outlined door frame, door swung open, light on the floor. Line style. |
| B, Light Through (`concepts/b-light-through`) | Solid lit arched doorway with the door opened inward. Boldest shape. |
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

## Rebuilding

```sh
python3 -m pip install cairosvg fonttools
python3 docs/brand/build_brand.py
python3 docs/brand/build_preview.py
```

`build_brand.py` expects Inter in `/usr/share/fonts/opentype/inter`; set `INTER_DIR` if it is elsewhere.
