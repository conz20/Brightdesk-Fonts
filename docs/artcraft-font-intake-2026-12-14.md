# ArtCraft font intake — 14 December 2026

## Scope and decision

Two actual font binaries bundled by ArtCraft v0.41.1 were copied into Brightdesk-Fonts. This import is about the fonts only; no ArtCraft wordmark, logo, brand styling, or UI identity is included.

The source project identifies both families as SIL Open Font License 1.1 material and provides an individual licence text beside each font. The full original licence texts are retained in this repository. Copyright and family names remain those of the original font projects.

## Pinned source

- Repository: https://github.com/storytold/artcraft
- Tag: `artcraft-v0.41.1`
- Commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`
- Source notice: https://github.com/storytold/artcraft/blob/artcraft-v0.41.1/NOTICE

## Imported files and inspection

| Family | Original source file | Brightdesk path | Size | SHA-256 |
|---|---|---|---:|---|
| Archivo | `artcraft-native/assets/fonts/Archivo-Variable.ttf` | `assets/fonts/archivo/Archivo-Variable.ttf` | 658,596 bytes | `0e094a7d3c7c4c25cf1310c4b30014f1dae9332220b1c2c88f4fa996f0b05053` |
| Geist Mono | `artcraft-native/assets/fonts/GeistMono-Variable.ttf` | `assets/fonts/geist-mono/GeistMono-Variable.ttf` | 171,948 bytes | `d00e590b8eb3a59acc329b2d044fd143ae935090b7da33199ebee27cc7de8196` |

### Archivo

- Copyright: Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo).
- Font metadata: version 2.001; family name Archivo; variable axes `wght` 100–900 (default 600) and `wdth` 62–125 (default 100).
- Unicode cmap script blocks detected: Latin and Greek.
- OS/2 embedding flags: `fsType=0`.
- Exact licence file: `licenses/archivo-OFL.txt`.

### Geist Mono

- Copyright: Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font.git).
- Font metadata: version 1.701; family name Geist Mono; variable axis `wght` 100–900 (default 400).
- Unicode cmap script blocks detected: Latin, Greek and Cyrillic.
- OS/2 embedding flags: `fsType=0`.
- Exact licence file: `licenses/geist-mono-OFL.txt`.

## Licence and identity boundaries

- Both copied font licences are SIL Open Font License 1.1. The fonts are not sold as standalone products; the exact licence text remains alongside each family.
- The licences do not declare a family-specific Reserved Font Name line; the catalogue records no reserved font name.
- Original family, author and copyright notices are preserved. Brightdesk may choose its own UI branding and visual identity but must not rename or misrepresent the typefaces.
- ArtCraft's project name is used here only to identify the immutable source snapshot. ArtCraft trademarks, logos, provider logos, unrelated UI assets and third-party media are not imported.
- The upstream ArtCraft NOTICE separately identifies excluded third-party assets and trademarks. Those exclusions remain in force for all future imports.

## Validation status

The file bytes were read from the pinned Git tag and their SHA-256 values were calculated before writing the catalogue. The font metadata and `OS/2 fsType` fields were inspected directly from the SFNT binaries. The catalogue verifier and repository tests must still pass on the resulting commit. A successful file upload is not by itself release approval.


## Additional Inter binary identity review

A later source-tree comparison found that the ArtCraft release also bundles Inter:

- Exact source: `artcraft-native/assets/fonts/Inter-Variable.ttf`.
- Existing Brightdesk file: `assets/fonts/inter/Inter[opsz,wght].ttf`.
- Both Git blob IDs: `047c92f6e2212473dc436020afed689527076d44`.
- Both encoded file lengths: 1,188,248 bytes.

The binary is already present byte-for-byte in Brightdesk-Fonts, so no duplicate font file was added. The ArtCraft source release has a separate Inter OFL notice whose copyright line reads `Copyright (c) 2016 The Inter Project Authors`. Brightdesk's existing `licenses/inter-OFL.txt` remains untouched; an additional exact source notice is retained at `licenses/inter-artcraft-source-OFL.txt` so the source-specific notice is not lost or silently replaced.

This comparison verifies byte identity for the named files and preserves the source notice. It does not approve every Inter file variant, font modification or packaging mode; all redistribution continues to follow the OFL 1.1 and the Brightdesk font release gates.


## Carter One family cross-check

The ArtCraft NOTICE lists Carter One under SIL Open Font License 1.1 and points to `frontend/apps/artcraft/app/public/resources/fonts/CarterOneRegular.json`. The tagged source tree contains that JSON glyph-outline resource, not an additional `.ttf`, `.otf`, `.woff` or `.woff2` font binary. Its embedded original font metadata names Vernon Adams and the Carter One family.

Brightdesk-Fonts already contains `assets/fonts/carter-one/CarterOne.ttf` and `licenses/carter-one-OFL.txt`. No separate ArtCraft font binary was available to copy, and no duplicate file was added. The family name and the OFL reserved-font-name requirements remain intact.
