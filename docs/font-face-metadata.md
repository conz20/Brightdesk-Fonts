# Brightdesk Fonts: per-file face metadata contract

**Contract:** Version 1. Brightdesk-Fonts is the source of truth; Brightdesk-Type-Preview and Brightdesk-Design-System are local metadata consumers.

Every registered font file must describe the exact face in that file. A family-level `styles` list is not enough to determine which file provides regular, bold, italic, oblique or variable text.

## Per-file catalogue shape

Each `catalogue/fonts.json` `files[]` record adds a required `face` object:

```json
{
  "path": "assets/fonts/example-variable.woff2",
  "format": "woff2",
  "sha256": "<64-character lowercase SHA-256>",
  "face": {
    "id": "example-variable-normal",
    "style": "normal",
    "weight": 400,
    "italic": false,
    "oblique": false,
    "axes": [
      { "tag": "wght", "min": 100, "default": 400, "max": 900 },
      { "tag": "wdth", "min": 75, "default": 100, "max": 125 }
    ]
  }
}
```

## Generated face-details hand-off

`catalogue/font-details.json` is the companion metadata index consumed with `catalogue/fonts.json`. It uses schema version 1 and records each catalogue family by its stable ID and exact family name. Each file entry contains its exact OpenType `fullName`, `postScriptName`, local asset `path` and inspected `scripts`. It also records the exact Reserved Font Names parsed from the complete original licence text. Each family record also carries the canonical `category` and `collections` from the source importer (for example Sans Serif, Serif, Display, Handwriting, Monospace, Variable Fonts, International and Script-specific, and Display and Decorative). These are Brightdesk discovery labels only: they never alter the original family name or licence identity. The verifier requires the category and collection values in `catalogue/font-details.json` to match `catalogue/fonts.json` exactly.

Generate or refresh this file after changing catalogue font binaries or file records:

```sh
npm run generate:font-face-details
npm run verify
npm test
```

The generator reads the approved local binaries; it does not download fonts. It verifies each file's SHA-256 against `catalogue/fonts.json`, inspects the SFNT name, OS/2, fvar and Unicode cmap tables, and rejects family-name, style, weight or variable-axis mismatches. The resulting details must retain a one-to-one match with all catalogue family IDs and their Reserved Font Name notices. The regression test compares the checked-in details file with metadata freshly inspected from the binaries.

Brightdesk-Type-Preview's `createFontCatalogueCollection({ catalogue, details, installedPackageIds, systemFonts })` accepts these two files as `catalogue` and `details`. It uses the file details to select real faces, and uses explicit local installation evidence to decide whether a catalogue family is ready or marked **Download required**. It does not expose source URLs, file paths, checksums or licence internals to the picker UI.

## Required rules

- `face.id` is a stable, lowercase kebab-case identifier, unique within its font family.
- `face.style` is exactly `normal`, `italic` or `oblique`.
- `face.weight` is an integer from 1 to 1000. It is the static face weight or the variable face's default weight.
- The `italic` and `oblique` flags must match `style`: normal = false/false, italic = true/false, oblique = false/true.
- `face.axes` is required and may be empty for a static face. Each axis has a unique four-character OpenType tag and finite numeric `min`, `default` and `max` values satisfying `min <= default <= max`.
- When the `wght` axis exists, its `default` must equal `face.weight`.
- The font verifier rejects missing or extra face/axis fields, duplicate face IDs/axis tags, unsupported styles, invalid weights, contradictory flags and invalid axis ranges.
- Family and PostScript names are copied exactly from the binary. They are not guessed, translated, rebranded or reconstructed from filenames.
- `category` and `collections` are discovery metadata from the source manifest/importer. Preserve them through the generated face-details hand-off and the shared picker; do not infer customer-facing categories from filenames.
- The original font family name, copyright, author credits, Reserved Font Names and full licence text remain authoritative.

## Ownership and use

Brightdesk-Fonts owns font identity, file paths, file formats, checksums, source provenance and exact licence/redistribution/embedding evidence. The generated details add the typographic face names needed by the shared preview and picker. Brightdesk-Type-Preview consumes this metadata and local system-font records; it does not install fonts, fetch remote resources or make network requests.

Products must only load a font file after Brightdesk-Fonts has verified that exact file's checksum and the licence's redistribution and embedding permissions. A face record is not evidence of a font licence.

The seed catalogue currently contains eight families and thirteen font files. Archivo and Geist Mono are the two additional ArtCraft-sourced families. Inter's ArtCraft copy is byte-identical to the existing Brightdesk file and is not duplicated; Carter One is already supplied as a desktop font from the pinned Google Fonts source, while ArtCraft contains only a generated JSON glyph resource for that family. ArtCraft branding, logos and unrelated assets are not imported.

The seed catalogue is not the generated 0.1.0 release pack. A generated face-details file makes the seed metadata consumable by the shared typography components; it does not by itself approve a customer release, sign a font package, install fonts into products or complete the ten product integrations.
