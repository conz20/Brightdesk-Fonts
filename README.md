# Brightdesk Fonts

> **Portfolio contract:** This repository follows the [Brightdesk Portfolio Charter](https://github.com/conz20/Brightdesk-suite/blob/main/docs/architecture/BRIGHTDESK_PORTFOLIO_CHARTER.md) alongside its repository-specific requirements.


For the portfolio-level division of responsibility around local media, background work and shared resource boundaries, see the [Brightdesk repository hand-off map](https://github.com/conz20/Brightdesk-suite/blob/main/docs/architecture/REPOSITORY_HANDOFF_MAP.md). This repository retains the specific ownership and release rules described here.

Shared font discovery, licensing and typography support for Brightdesk.

> **Status:** Brightdesk-Fonts `main` carries eight seed catalogue families: Inter 4.1, Roboto, Open Sans, IBM Plex Sans, Playfair Display, Archivo, Geist Mono and Carter One. The two ArtCraft-sourced families are Archivo and Geist Mono; their original variable-font binaries, source revision, SHA-256 values and complete OFL 1.1 notices are preserved without ArtCraft branding. Inter's ArtCraft binary is already byte-identical to the existing Brightdesk Inter file, and Carter One is already present from Google Fonts. `catalogue/font-details.json` now provides the exact OpenType full names, PostScript names, scripts and Reserved Font Names required by Brightdesk-Type-Preview. Regenerate it with `npm run generate:font-face-details` after changing the seed files. The seed catalogue is not the generated 0.1.0 release pack; customer distribution still depends on exact-commit verification and separate release gates. The supplied Aptos archive was inspected: its Microsoft EULA does not grant distribution or sublicensing rights and all 28 TTF files carry `fsType=8`, so Aptos is recorded for locally installed OS-font recognition only and is excluded from app bundles, font packages and document embedding. See [Aptos compatibility review](docs/microsoft-aptos-font-compatibility-2026-12-14.md).

## Font library

`src/` is the shared font system for every Brightdesk application. It joins four kinds of font in one list and keeps their licences apart:

- **Bundled:** nine open-licensed families (27 files) that work immediately.
- **Official downloads:** 2,063 more families (3,906 files) from Google Fonts, Microsoft's open-font projects, SIL Global, Noto CJK, Maple Mono, Sunghyun Sans and the Tinos project. Together with the bundled fonts they cover about 100 writing systems. Each is pinned to an exact upstream commit and checked by SHA-256.
- **Publisher only:** Aptos, Calibri and other proprietary Microsoft fonts. Brightdesk recognises installed copies and links to Microsoft, but never supplies the files.
- **System fonts:** anything else already installed on the computer.

The library has an [online part and an offline part](docs/online-and-offline.md), and downloaded fonts stay available offline. Applications connect through the [font library interface](docs/font-library-interface.md).

```sh
node bin/brightdesk-fonts.mjs search lato
node bin/brightdesk-fonts.mjs download ofl-lato
node bin/brightdesk-fonts.mjs install ofl-lato
```

Where older notes below describe eight seed families, product-update-only downloads or a future font store, this section is current.

## Brightdesk 0.1.0 release scope

The first release starts with a substantial Google Fonts collection (at least 1,900 approved families) plus the eligible Microsoft open-font projects Cascadia Code and Skeena Indigenous. Brightdesk will also recognise Microsoft fonts already installed on the customer's computer without copying proprietary Windows or Office font binaries. The exact release boundary and build commands are in [docs/release-scope-0.1.0.md](docs/release-scope-0.1.0.md).

Other sources already researched or implemented—including SIL, supplemental Noto CJK, Selawik pending its binary intake, independent foundries, and specialist coding fonts—stay in the repository for the first post-0.1.0 update. They do not gate or enlarge the initial release pack. Their separate importer tests and manual expansion workflow remain available.

## Complete font-library programme

The full ten-product scope, broad source-discovery checklist, licence rules, offline packaging architecture and release gates are defined in [docs/font-library-program.md](docs/font-library-program.md). Candidate family names are discovery leads only; every exact source file and licence must be reviewed before approval. The imported Google Fonts snapshot is pinned to revision `06bfe0d62a98375cb09c942fa18e68bd32cff057`. The pinned Google Fonts repository contains 2,067 family directories across OFL, Apache and Ubuntu Font Licence roots. A strict source-tree audit found 2,030 directories with family metadata, a family-specific licence file and font binaries. The importer then re-checks each exact licence text, internal family name, face file, OpenType axis, GSUB/GPOS feature, Unicode cmap and SHA-256 checksum before accepting the family. The available source binaries total approximately 2.38 GB uncompressed. The generated full offline pack is a build output rather than a second committed binary copy.



**Work recovery:** [Connection-safe continuation checkpoint](docs/connection-resume-checkpoint.md) — latest branch position, source findings and exact next steps if a chat connection is interrupted.

## Implemented foundations

- `catalogue.schema.json` defines the versioned JSON Schema for font family metadata, source provenance, style/script coverage, licence permissions, file checksums and explicit per-file face/axis metadata shared with Brightdesk Type Preview.
- [Shared font integration status](docs/shared-font-integration-status.md) records the current main-branch commits, per-product font coverage, UI adoption, CI status and outstanding runtime/package gates.
- [Complete font collection scope](docs/complete-font-collection-scope.md)
- [Complete font-library programme](docs/font-library-program.md) defines the ten-product scope, discovery, licensing, offline packaging and release gates.
- [Font source register](docs/source-register.md) records Google, Microsoft, SIL, independent foundries, commercial rights and other legitimate source channels. The [Google Fonts intake workflow](docs/google-fonts-intake.md) builds a reproducible, review-only inventory from a pinned local snapshot; the [family discovery seeds](docs/family-intake-seeds.md) preserve the candidates named in the approved brief. The [Microsoft Aptos compatibility review](docs/microsoft-aptos-font-compatibility-2026-12-14.md) records its inspected EULA and system-only treatment.
- `catalogue/fonts.json` remains the small source seed used for Type Preview and verifier fixtures; it is not the 0.1.0 release pack. The dedicated `scripts/import-release-0.1.0.mjs` builds the release collection from the complete pinned Google Fonts snapshot, Microsoft Cascadia Code and Microsoft Skeena Indigenous. It stages the approved binaries, generates the unified catalogue and CSS, verifies the finished package, then atomically publishes it. The broader combined importer remains the source-expansion path for later updates. That broader SIL snapshot has 97 desktop-font folders; 65 have all three initial checks (desktop binaries, family manifest and OFL text). The importer applies further per-family checks for current status, explicit distributability, OFL 1.1 and each binary before accepting anything. The 0.1.0 release build writes `font-package.json` with SHA-256 and size records for every generated file, verifies the manifest, and uploads the exact generated folder as a commit-specific CI artifact. That artifact is integrity-checked but unsigned; signing with Brightdesk's protected release key and verification by the host app remain mandatory before customer distribution.
- Microsoft-authored and Microsoft-published open-font projects are eligible in their own right when their exact licence permits redistribution and application embedding. The official Microsoft Cascadia Code source is now pinned as a Git submodule at release 2407.24 (`56bcca3f2c1e4cb19458954f0e2bb4635960df91`), and its intake manifest records the two variable TrueType source files plus the Code/Mono/Powerline release variants to review. The Cascadia importer checks the pinned commit, exact OFL text, Reserved Font Name, internal family, face metadata, axes, glyph coverage, embedding flags and SHA-256 before adding the two source faces; the full run has not yet passed CI. Selawik's source and official release 1.01 binary archive are now pinned separately. Microsoft documents five weights (Light, Semilight, Regular, Semibold and Bold). The release API supplies the asset ID and size but no SHA-256 digest, so the archive remains excluded until its digest, embedded licence and original font binaries are independently checked. This avoids rebuilding or renaming a font whose OFL Reserved Font Name is Selawik. This is separate from proprietary Windows/Office system fonts, which are detected locally unless extended redistribution rights are obtained.
- `catalogue/fonts.json` is the single canonical master catalogue. All approved Google, Microsoft-compatible, SIL, independent-foundry and rights-cleared commercial entries feed this one catalogue; the customer-facing picker is one alphabetically searchable list, not separate source lists. Each family appears once with its styles, weights, axes and script coverage. Microsoft/system fonts may appear when detected locally, without copying protected binaries.
- Font discovery, previews, editing and export use locally installed font assets. New font families may appear in the catalogue before their files are downloaded, but customers cannot use them until the approved package is downloaded, integrity-checked and installed locally. Online downloads must use Brightdesk's official controlled product-update channel—not direct runtime connections to Google, Microsoft, foundries or third-party CDNs. Previously downloaded fonts work offline. Always recommend downloading updates in advance for the fastest experience. Source intake is pinned, checkpointed and batch-validated so interruptions do not invalidate completed work.
- The shared font foundation is being adopted product by product; it is **not yet accurate to say the full delivery or picker system is used by all ten apps**. As of 14 December 2026, eight product repositories have the eight-family font assets, local CSS and complete notices on `main` (Pages, Sheets, Decks, Database, Forms, Planner, To Do and Workspace); Notes and Lists still have open font pull requests pending CI runner allocation. Pages, Sheets and Decks have user-facing family selection on `main`; Notes has a selector proposed on its open PR. Database, Forms, Planner, To Do and Workspace currently expose the bundled faces through local CSS but do not yet have a user-facing family picker. The shared Design System picker and Type Preview catalogue adapter are merged, but no product imports the shared picker yet. Signed customer font delivery remains disabled until Resource Delivery's production gates, native-helper packaging and consumer inventory adapters are complete. See [the live ten-product integration status](docs/shared-font-integration-status.md) for verified commits, CI states and remaining adoption work. Bundled fonts in product installers work offline; Aptos remains OS-installed only.
- `scripts/verify-font-catalogue.mjs` verifies required metadata, duplicate canonical family IDs/face records and exact duplicate binary hashes, HTTPS provenance, exact non-empty licence text files, explicit redistribution and embedding permission, safe in-repository paths, supported font formats, SHA-256 checksums and face/axis consistency.
- `scripts/import-google-fonts.mjs` is the combined build entry point. It audits pinned Google Fonts, the exact-release SIL packages, the pinned SIL Global font library and Microsoft Cascadia Code into one offline catalogue. `scripts/import-sil-fonts.mjs` verifies SIL release archive size, SHA-256, ZIP safety/CRC, embedded OFL and each font's internal metadata. `scripts/import-sil-library.mjs` imports only current, explicitly distributable OFL families from the pinned SIL library snapshot, preserving distinct faces and exact binary de-duplication. `scripts/import-microsoft-open-fonts.mjs` validates the pinned Microsoft source tree, OFL and Cascadia Code binaries. The 1,900 Google-family minimum remains a release gate. `npm run import:google-fonts:dry-run` checks all sources without creating the multi-gigabyte pack; `npm run import:google-fonts` stages, verifies and publishes the combined offline package.
- Unregistered font binaries, symbolic links, unsafe paths, unsupported files and file/checksum mismatches are rejected. Local metadata is validated without trimming, and bundled asset/licence paths reject URL-ambiguous characters and Windows-reserved names to stay portable across Windows, macOS and Linux.
- `test/font-catalogue.test.mjs` includes regression coverage for empty catalogues, approved fixtures, permission failures, missing licence text, duplicate IDs/faces, path traversal, unregistered files, non-HTTPS sources, unexpected fields, altered file contents and invalid font-face/axis metadata.
- `test/google-font-import.test.mjs` proves a failed staged import preserves the previous pack. `test/sil-font-import.test.mjs` checks ZIP extraction, path traversal, CRC and pinned digests. `test/microsoft-open-font-import.test.mjs` checks Microsoft's unquoted Reserved Font Name metadata. `test/sil-library-import.test.mjs` covers licence gating, exact de-duplication and merging new faces into an existing family.
- `.github/workflows/quality.yml` gates 0.1.0 only on the Google and Microsoft release profile with Node.js 26.14.0. `.github/workflows/future-font-expansion.yml` is manual-only, runs on a GitHub-hosted Ubuntu runner; it does not depend on a personal computer or self-hosted runner, and validates the broader future-source collection without holding up the initial release. Third-party actions are pinned to immutable commit SHAs.

## Commands

Run these commands from the repository root:

```sh
npm ci --no-audit --no-fund
npm run check:node
npm run check:release
npm run test:release
npm run import:release-0.1.0:dry-run
npm run import:release-0.1.0
npm run verify

# Later font updates: full source-expansion checks
npm run check
npm test
npm run import:full-font-library:dry-run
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
- [Microsoft Aptos intake (pending)](docs/microsoft-aptos-intake-pending-2026-12-14.md) records the user's 28-face inventory separately until the actual archive and complete EULA are inspected.
- [Shared font integration status](docs/shared-font-integration-status.md) records Google Fonts, ArtCraft, Aptos and the actual adoption status across the ten products.
- Product-specific typography choices and fallback stacks remain documented by each product and the Brightdesk Design System.
- No commercial or unreviewed font files are accepted by default.
- No font package is published or consumed until its source, licence, file integrity and product integration are verified.

## Additional open-font families admitted from ArtCraft's source snapshot

The source catalogue now also includes **Archivo** and **Geist Mono** as separate variable-font families. Their original TTF binaries and complete SIL Open Font License 1.1 texts are stored in this repository; original family names, copyright statements and licence terms are retained. The source snapshot and binary checksums are recorded in [the ArtCraft font intake record](docs/artcraft-font-intake-2026-12-14.md). These fonts are catalogue candidates for Brightdesk packaging; inclusion in a customer release remains subject to the repository's normal exact-commit CI and release-approval gates.


## Additional provenance and licence review

- [Third-party font licensing review](docs/THIRD_PARTY_FONT_LICENSING_REVIEW.md) records exact source-to-main binary and OFL licence blob comparisons for Archivo, Geist Mono and Inter, plus the boundaries for Carter One and framework-bundled fonts.

## Project #4 activity notifications

This repository's GitHub Actions workflow sends minimal activity notifications to the Brightdesk Project #4 monitor in `Brightdesk-Assets`. It covers approved repository events, including issues, pull requests, reviews, checks, releases and completed workflows. The sender runs on GitHub-hosted runners with read-only `GITHUB_TOKEN` permissions and uses the separate `BRIGHTDESK_PROJECT4_DISPATCH_TOKEN` secret only to notify `Brightdesk-Assets`. Payloads contain the approved repository name and activity category, not issue or pull-request text, commit messages, file paths, check output, artifacts or customer content.

This is maintainer-only automation, not a customer-facing feature or runtime dependency. Delivery remains inactive until the owner configures the dispatch secret and verifies an end-to-end event.
