# Brightdesk Fonts

**Shared local font discovery and typography support for Brightdesk.**

Brightdesk Fonts is a supporting repository for the Suite and its ten products. It maintains the font-family catalogue, font metadata and validation tools used by local desktop applications. It is not a customer product or a remote font service.

## Implemented foundations

- `catalogue.schema.json` defines the versioned metadata contract for font families, source provenance, style and script coverage, licence permissions, file checksums and per-file face/axis metadata shared with Brightdesk Type Preview.
- `catalogue/fonts.json` is the current version-1 catalogue. It intentionally contains zero font families until font source and redistribution terms have been reviewed.
- `scripts/verify-font-catalogue.mjs` validates required metadata, duplicate family/ID/face records, HTTPS provenance, exact non-empty licence text files, explicit redistribution and embedding permission, safe repository paths, supported formats, SHA-256 checksums and face/axis consistency.
- Unregistered font binaries, symbolic links, unsafe paths, unsupported files and file/checksum mismatches are rejected. Metadata and asset paths are checked for cross-platform compatibility.
- `test/font-catalogue.test.mjs` covers empty catalogues, an approved fixture, permission failures, missing licence text, duplicate IDs/faces, path traversal, unregistered files, invalid source URLs, unexpected fields, altered file contents and invalid font-face/axis metadata.
- `.github/workflows/quality.yml` runs the verifier and tests on GitHub-hosted Ubuntu with Node.js 24.22.3 LTS. Third-party actions are pinned to immutable commit SHAs.

## Commands

Run these commands from the repository root:

```sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run verify
```

## Adding a font safely

Before adding any binary, confirm the publisher, exact source and licence, and explicit redistribution and embedding permission. Keep the exact reviewed licence text under `licenses/`, record each file's SHA-256 and face/axis metadata, then run the catalogue verifier and regression tests. A font being free to download does not prove that Brightdesk may redistribute, embed, modify or rebrand it.

See the [font admission and distribution review](docs/FONT-ADMISSION-AND-DISTRIBUTION-REVIEW.md) for the complete source, rights, evidence and validation procedure. Automated checks do not replace human licence review or prove that a publisher's terms are authentic.

## Boundaries

- Brightdesk Fonts maintains font-family metadata, provenance records, approved font files, licence records and catalogue verification.
- [Microsoft font compatibility](docs/microsoft-font-compatibility.md) records Windows and Office family coverage, local system-font discovery, offline fallback rules and redistribution boundaries.
- Product-specific typography choices and fallback stacks remain documented by each product and the Brightdesk Design System.
- No commercial or unreviewed font files are accepted by default.
- No font package is published or consumed until its source, licence, file integrity and product integration are verified.
- This repository does not provide a remote font service or third-party runtime font downloads.
