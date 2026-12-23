# Carter One font intake — 14 December 2026

## Decision

Add the original, unmodified Carter One Regular TTF to Brightdesk-Fonts. ArtCraft v0.41.1 bundles a generated Three.js typeface JSON for this font; Brightdesk does not import that generated JSON. It imports the original TTF from the official Google Fonts source already pinned by this repository.

## Pinned source

- Google Fonts repository revision: `06bfe0d62a98375cb09c942fa18e68bd32cff057`.
- Family directory: `ofl/carterone/`.
- Source metadata: `METADATA.pb` (Google Fonts blob `8bc687515089c23d3f22fc49c1a0e7aab3df0cc9`).
- Font binary: `CarterOne.ttf` (Google Fonts blob `1f3c9270f95797e65c593c118f8c9c7938c92d23`).
- Upstream build source: `googlefonts/carterone` commit `7055fdb03b89cff87481cd41dfee324ab89b5a7d`.
- ArtCraft source reference: `frontend/apps/artcraft/app/public/resources/fonts/CarterOneRegular.json` at ArtCraft tag `artcraft-v0.41.1`.

## File and face record

| Field | Verified value |
|---|---|
| Brightdesk path | `assets/fonts/carter-one/CarterOne.ttf` |
| Source size | 66,532 bytes |
| SHA-256 | `9267b32e571924b5977a3bfb068726603a1eecf2af8dadbc4262e943b53959c8` |
| Internal family/full name | Carter One |
| PostScript name | CarterOne |
| Version | 1.000 |
| Style / weight | Regular / 400 |
| Variable axes | None; static face |
| Script coverage | Latin (Google Fonts metadata) |
| OS/2 embedding flags | `fsType=0` |

## Licensing and reserved names

- Licence: SIL Open Font License 1.1.
- Exact licence file: `licenses/carter-one-OFL.txt`.
- Copyright: Copyright (c) 2011, Vernon Adams (vern@newtypography.co.uk).
- Reserved Font Names: `Carter` and `Carter One`.
- The catalogue records `reservedFontName: true`. The original binary and its exact family name are retained unchanged.
- The OFL permits redistribution and software embedding when its conditions are followed. The font must not be sold by itself. Any future modified version must not use either Reserved Font Name without written permission; Brightdesk is not modifying the font here.

## Brightdesk ownership and release boundary

Brightdesk-Fonts owns the catalogue entry, original file, provenance, checksum and full licence notice. Brightdesk-Type-Preview consumes the static Regular face metadata; it does not duplicate or package the TTF. No ArtCraft logo, product branding, Three.js typeface JSON, provider identity or other service asset is imported.

The TTF is a catalogue seed only. It is not evidence that it has been included in a customer installer or approved for a particular product release. Run the exact-commit font-catalogue verifier and release workflow before any customer distribution.
