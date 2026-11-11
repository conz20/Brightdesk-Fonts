# Brightdesk Fonts: per-file face metadata contract

**Contract:** Version 1. Brightdesk-Fonts is the source of truth; Brightdesk-Type-Preview is a local metadata consumer.

Every registered font file must describe the exact face in that file. A family-level `styles` list is not enough to determine which file provides regular, bold, italic, oblique or variable text.

## Per-file shape

Each `files[]` record adds a required `face` object:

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

## Required rules

- `face.id` is a stable, lowercase kebab-case identifier, unique within its font family.
- `face.style` is exactly `normal`, `italic` or `oblique`.
- `face.weight` is an integer from 1 to 1000. It is the static face weight or the variable face's default weight.
- The `italic` and `oblique` flags must match `style`: normal = false/false, italic = true/false, oblique = false/true.
- `face.axes` is required and may be empty for a static face. Each axis has a unique four-character OpenType tag and finite numeric `min`, `default` and `max` values satisfying `min <= default <= max`.
- When the `wght` axis exists, its `default` must equal `face.weight`.
- The font verifier rejects missing or extra face/axis fields, duplicate face IDs/axis tags, unsupported styles, invalid weights, contradictory flags and invalid axis ranges.

## Ownership and use

Brightdesk-Fonts owns the file path, file format, checksum, source provenance and exact licence/redistribution/embedding evidence. The `face` metadata describes the typographic face and variation axes. Brightdesk-Type-Preview consumes the same shape to select a local face and create a renderer-neutral preview model; it does not read or verify font files and does not make network requests.

Products must only load a font file after Brightdesk-Fonts has verified that exact file's checksum and the licence's redistribution and embedding permissions. A face record is not evidence of a font licence.

The catalogue remains intentionally empty until a real font has complete provenance, full licence review, explicit redistribution and embedding approval, and a matching binary checksum. No font file is added or approved by this contract.
