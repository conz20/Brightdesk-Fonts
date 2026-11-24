# Brightdesk Fonts

Shared font discovery, licensing and typography support for Brightdesk.

 > **Status:** Five Google Fonts families—Inter 4.1, Roboto, Open Sans, IBM Plex Sans and Playfair Display—are recorded on the open font-library PR with normal and italic variable faces, per-family OFL 1.1 text, source revisions, face/axis metadata and SHA-256 checksums. The PR is not merged or release-approved yet. The imported Google Fonts snapshot is pinned to revision `06bfe0d62a98375cb09c942fa18e68bd32cff057`. The pinned Google Fonts repository contains 2,067 family directories across OFL, Apache and Ubuntu Font Licence roots. A strict source-tree audit found 2,030 directories with family metadata, a family-specific licence file and font binaries. The importer then re-checks each exact licence text, internal family name, face file, OpenType axis, GSUB/GPOS feature, Unicode cmap and SHA-256 checksum before accepting the family. The available source binaries total approximately 2.38 GB uncompressed. The generated full offline pack is a build output rather than a second committed binary copy.

## Implemented foundations

- `catalogue.schema.json` defines the versioned JSON Schema for font family metadata, source provenance, style/script coverage, licence permissions, file checksums and explicit per-file face/axis metadata shared with Brightdesk Type Preview.
- [Complete font collection scope](docs/complete-font-collection-scope.md)
- [Font source register](docs/source-register.md) records Google, Microsoft, SIL, independent foundries, commercial rights and other legitimate source channels. The [Google Fonts intake workflow](docs/google-fonts-intake.md) builds a reproducible, review-only inventory from a pinned local snapshot; the [family discovery seeds](docs/family-intake-seeds.md) preserve the candidates named in the approved brief.
- `catalogue/fonts.json` is the release catalogue on this branch. It currently contains five initial Google Fonts families—Inter, Roboto, Open Sans, IBM Plex Sans and Playfair Display—with their imported normal and italic variable faces. The SIL v7.000 release archives for Andika, Charis, Doulos SIL, Gentium and Gentium Book are now pinned by official asset ID, package size and SHA-256 in `sources/sil-open-fonts.json`; those binaries are not yet in the approved catalogue until extraction, exact licence and OpenType metadata checks pass. Current SIL releases will replace their older Google Fonts versions rather than appearing as duplicate family entries.
- Microsoft-authored and Microsoft-published open-font projects are eligible in their own right when their exact licence permits redistribution and application embedding. The official Microsoft Cascadia Code source is now pinned as a Git submodule at release 2407.24 (`56bcca3f2c1e4cb19458954f0e2bb4635960df91`), and its intake manifest records the two variable TrueType source files plus the Code/Mono/Powerline release variants to review. The binaries are not yet in the approved catalogue: their internal metadata, exact face set, hashes and importer output must pass validation first. Selawik's source is also pinned, but the selected repository revision contains UFO source projects rather than ready-to-ship font binaries; it needs a reproducible build and output verification before import. This is separate from proprietary Windows/Office system fonts, which are detected locally unless extended redistribution rights are obtained.
- `catalogue/fonts.json` is the single canonical master catalogue. All approved Google, Microsoft-compatible, SIL, independent-foundry and rights-cleared commercial entries feed this one catalogue; the customer-facing picker is one alphabetically searchable list, not separate source lists. Each family appears once with its styles, weights, axes and script coverage. Microsoft/system fonts may appear when detected locally, without copying protected binaries.
- Font discovery, previews, editing and export use locally installed/catalogued font assets. There are no runtime font connections to Google, Microsoft, foundries, ChatGPT or external font services. Source intake is pinned, checkpointed and batch-validated so interruptions do not invalidate completed work.
- After Brightdesk 0.1.0 is ready, approved worldwide font additions are intended to ship in normal Brightdesk product updates. A controlled source-check and signed, licence-reviewed, deduplicated update pipeline must be implemented before enabling this; customers will not need a separate downloader, subscription or live font connection.
- `scripts/verify-font-catalogue.mjs` verifies required metadata, duplicate canonical family IDs/face records and exact duplicate binary hashes, HTTPS provenance, exact non-empty licence text files, explicit redistribution and embedding permission, safe in-repository paths, supported font formats, SHA-256 checksums and face/axis consistency.
- `scripts/import-google-fonts.mjs` audits the pinned Google Fonts submodule, retains exact original family/face names and licence texts, calculates per-file hashes, reads actual variable axes and OpenType features, checks font family/style/weight metadata, and derives Unicode coverage from mapped glyphs. `npm run import:google-fonts:dry-run` validates the complete source snapshot without generating a multi-gigabyte pack; `npm run import:google-fonts` builds the offline package under the ignored `generated/google-fonts/` directory.
- Unregistered font binaries, symbolic links, unsafe paths, unsupported files and file/checksum mismatches are rejected. Local metadata is validated without trimming, and bundled asset/licence paths reject URL-ambiguous characters and Windows-reserved names to stay portable across Windows, macOS and Linux.
- `test/font-catalogue.test.mjs` includes regression coverage for empty catalogues, approved fixtures, permission failures, missing licence text, duplicate IDs/faces, path traversal, unregistered files, non-HTTPS sources, unexpected fields, altered file contents and invalid font-face/axis metadata.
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

## Adding a font safely

1. Identify the original font publisher and record the official source URL, pinned upstream revision and retrieval date.
2. Review the complete licence text and record its SPDX identifier, copyright, author, redistribution permission, embedding permission, modification permission and reserved-font-name rules.
3. Store the exact reviewed licence text under `licenses/`.
4. Add the font binary under `assets/fonts/` only when redistribution **and** embedding are explicitly allowed. Record the exact file path, format and SHA-256 checksum.
5. Add the complete metadata record to `catalogue/fonts.json`, update the matching schema if the contract changes, and run all commands above.
6. Have the licence and provenance reviewed before any font is copied into product repositories or installers.

A font being free to download does not prove that Brightdesk may redistribute, embed, modify or rebrand it. The verifier checks recorded evidence and file integrity; it does not replace legal licence review or prove that a publisher's terms are authentic.

## Boundaries

- Brightdesk Fonts owns font metadata, licence records, approved font files and redistribution verification.
- [Microsoft font compatibility](docs/microsoft-font-compatibility.md) records the Windows and Office family coverage, local system-font discovery, offline fallback rules and redistribution boundaries.
- Product-specific typography choices and fallback stacks remain documented by each product and the Brightdesk Design System.
- No commercial or unreviewed font files are accepted by default.
- No font package is published or consumed until its source, licence, file integrity and product integration are verified.
