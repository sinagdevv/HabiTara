# HabiTara brand

## The mark

An open floor plan seen from above. The forest-green walls leave a gap in the bottom wall, the doorway; a terracotta door leaf stands open on its hinge with its swing drawn as a dashed arc; a sage dot inside the room is the person arriving home. It reads as plan, doorway and homecoming, the three things the product is about, and it stays legible at 16 px.

*Habi* means "weave" in Filipino and *tara* means "let's go". The weave idea was explored (direction B) but lost at favicon size, so it lives in the name rather than in extra strokes.

![Three directions](../public/brand/directions.png)

| Direction | Idea | Decision |
|---|---|---|
| A · Open doorway plan | plan walls, open door, arrival dot | **Selected**: simplest, legible at 16 px, specific to the product |
| B · Habi weave | two interlocking L-shaped walls | lost below 32 px |
| C · Threshold | roof over a doorway | too close to a generic house icon |

## Palette

Forest green `#29483E` · porcelain `#F7F5EF` · sage `#819884` · terracotta `#B76043` · ink `#182729`. Evening theme: walls `#EDE8DC`, door `#E08A6D`, dot `#9FC3B3`.

## Type

Newsreader for the wordmark and headings (*Tara* in italic, forest green), Manrope for interface text.

## Files (`public/brand/`)

- `habitara-symbol.svg` / `.png`: symbol, light backgrounds
- `habitara-symbol-dark.svg`: symbol, dark backgrounds
- `habitara-symbol-mono.svg`: single colour (`currentColor`)
- `habitara-logo-horizontal-light.svg` / `-dark.svg` (+ PNG): symbol and wordmark
- `habitara-logo-primary.svg` / `.png`: stacked logo with tagline
- `habitara-icon.svg`: app icon on a porcelain tile (also `public/icon.svg`)
- `public/favicon-16.png`, `favicon-32.png`, `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `og.png` (1200×630)

PNGs are generated with `node scripts/brand-export.mjs` (uses the installed Edge; fetches the two Google fonts only at export time). In the app the mark is drawn inline by `src/ui/brand/Mark.tsx` with theme colours.
