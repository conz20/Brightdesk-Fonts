# Brightdesk Fonts

**Shared local font discovery and typography support for Brightdesk.**

Brightdesk Fonts is a supporting repository for the Suite and its ten products. It maintains the font-family catalogue, font metadata and validation tools used by local desktop applications. It is not a customer product or a remote font service.

## Implemented foundations

- `catalogue.schema.json` defines the versioned metadata contract for font families, source details, style and script coverage, file checksums and per-file face/axis metadata shared with Brightdesk Type Preview.
- `catalogue/fonts.json` is the current version-1 catalogue. It intentionally contains zero font families; no font binaries are currently approved or bundled.
- `scripts/verify-font-catalogue.mjs` checks required metadata, duplicate family/ID/face records, source URLs, catalogue paths, supported formats, SHA-256 checksums and face/axis consistency.
- Unregistered font binaries, symbolic links, unsafe paths, unsupported files and file/checksum mismatches are rejected. Metadata paths are checked for cross-platform compatibility.
- `test/font-catalogue.test.mjs` covers empty catalogues, a valid fixture, metadata failures, duplicate IDs/faces, path traversal, unregistered files, invalid source URLs, unexpected fields, altered file contents and invalid font-face/axis metadata.
- `.github/workflows/quality.yml` runs the verifier and tests with Node.js 24.22.2. Third-party actions are pinned to immutable commit SHAs.

## Commands

Run these commands from the repository root:

```sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run verify
```

## Adding a font

1. Identify the original font publisher and record the official source and retrieval date.
2. Add approved font files under `assets/fonts/` using safe repository-relative paths.
3. Record the exact file path, format, family and face metadata, script coverage and SHA-256 checksum.
4. Add the complete metadata entry to `catalogue/fonts.json`.
5. Update the schema only when the catalogue contract changes.
6. Run all commands above and verify the font in Brightdesk Type Preview before product integration.

## Boundaries

- Brightdesk Fonts maintains font-family metadata, source records, approved font files and catalogue verification.
- [Microsoft font compatibility](docs/microsoft-font-compatibility.md) records Windows and Office family coverage, local system-font discovery and offline fallback rules.
- Product-specific typography choices and fallback stacks remain documented by each product and the Brightdesk Design System.
- No font package is published or consumed until its source, file integrity and product integration have been verified.
