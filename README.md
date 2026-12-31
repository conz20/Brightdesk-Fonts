# Brightdesk Fonts

> **Portfolio contract:** This repository follows the [Brightdesk Portfolio Charter](https://github.com/conz20/Brightdesk-suite/blob/main/docs/architecture/BRIGHTDESK_PORTFOLIO_CHARTER.md) alongside its repository-specific requirements.


For the portfolio-level division of responsibility around local media, background work and shared resource boundaries, see the [Brightdesk repository hand-off map](https://github.com/conz20/Brightdesk-suite/blob/main/docs/architecture/REPOSITORY_HANDOFF_MAP.md). This repository retains the specific ownership and release rules described here.

Shared font discovery, licensing and typography support for Brightdesk.

> **Status:** The library holds 2,086 families: 161 built in and 1,925 available online. All ten products use it on `main`; see the [integration status](docs/shared-font-integration-status.md) for what has and has not been tested. `catalogue/fonts.json` is a small eight-family source seed used by the verifier and tests, not the list customers see. Regenerate `catalogue/font-details.json` with `npm run generate:font-face-details` after changing it. Aptos is recognised only when installed: its Microsoft licence does not allow Brightdesk to supply it. See the [Aptos compatibility review](docs/microsoft-aptos-font-compatibility-2026-12-14.md).

## Font library

`src/` is the shared font system for every Brightdesk application. It joins four kinds of font in one list and keeps their licences apart:

- **Bundled:** 161 open-licensed families (346 files), including Microsoft's Selawik, that work immediately, for everyday documents and for every language in the language list. `npm run bundle:standard-fonts` rebuilds this set from the verified packs.
- **Official downloads:** 1,925 more families (3,623 files) from Google Fonts, Microsoft's open-font projects, SIL Global, Noto CJK, Maple Mono, Sunghyun Sans and the Tinos project. Together with the bundled fonts they cover about 100 writing systems. Each is pinned to an exact upstream commit and checked by SHA-256. This includes Jomolhari and Uchen, two Tibetan fonts under the older SIL Open Font License 1.0, whose full text the verifier also checks. The Google Fonts downloads come from Google's collection as it stood on 25 December 2026, which added Cal Sans Text UI, Google Sans Gurage, Google Sans Khmer Loopless, Google Sans Lao Loopless, Google Sans Thai Loopless, Metropolitan Line and Sistype, and newer files for 16 other families. The fonts built into the products are unchanged. Once a month, the Google Fonts monthly check (`.github/workflows/google-fonts-watch.yml`, `scripts/check-google-fonts-updates.mjs`) compares the pinned collection with Google's latest and opens or updates an issue listing any new or changed families. It reads only the list of files and changes nothing by itself.
- **Publisher only:** Aptos, Calibri and other proprietary Microsoft fonts. Brightdesk recognises installed copies and links to Microsoft, but never supplies the files.
- **System fonts:** anything else already installed on the computer.

The library has an [online part and an offline part](docs/online-and-offline.md), and downloaded fonts stay available offline. Applications connect through the [font library interface](docs/font-library-interface.md).

```sh
node bin/brightdesk-fonts.mjs search lato
node bin/brightdesk-fonts.mjs download ofl-lato
node bin/brightdesk-fonts.mjs install ofl-lato
```

The release-pack and import notes below describe the separate tools that build the 0.1.0 offline pack. For how products get their fonts, this section is current.

## Brightdesk 0.1.0 release scope

The first release starts with a substantial Google Fonts collection (at least 1,900 approved families) plus the eligible Microsoft open-font projects Cascadia Code and Skeena Indigenous. Brightdesk will also recognise Microsoft fonts already installed on the customer's computer without copying proprietary Windows or Office font binaries. The exact release boundary and build commands are in [docs/release-scope-0.1.0.md](docs/release-scope-0.1.0.md).

Other sources already researched or implemented—including SIL, supplemental Noto CJK, independent foundries, and specialist coding fonts—stay in the repository for the first post-0.1.0 update. They do not gate or enlarge the initial release pack. Their separate importer tests and manual expansion workflow remain available.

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
- Microsoft-authored and Microsoft-published open-font projects are eligible in their own right when their exact licence permits redistribution and application embedding. The official Microsoft Cascadia Code source is now pinned as a Git submodule at release 2407.24 (`56bcca3f2c1e4cb19458954f0e2bb4635960df91`), and its intake manifest records the two variable TrueType source files plus the Code/Mono/Powerline release variants to review. The Cascadia importer checks the pinned commit, exact OFL text, Reserved Font Name, internal family, face metadata, axes, glyph coverage, embedding flags and SHA-256 before adding the two source faces; the full run has not yet passed CI. Selawik 1.01 is bundled: the official release archive matched its pinned size (530,652 bytes) and SHA-256 (3f62c51e…a423), and `scripts/bundle-selawik.mjs` checks both, the licence and every font before adding Light, Regular, Semibold and Bold. Semilight is left out because its file says weight 300, the same as Light. Its Reserved Font Name is Selawik, so it is never rebuilt or renamed. This is separate from proprietary Windows/Office system fonts, which are detected locally unless extended redistribution rights are obtained.
- `catalogue/fonts.json` is the single canonical master catalogue. All approved Google, Microsoft-compatible, SIL, independent-foundry and rights-cleared commercial entries feed this one catalogue; the customer-facing picker is one alphabetically searchable list, not separate source lists. Each family appears once with its styles, weights, axes and script coverage. Microsoft/system fonts may appear when detected locally, without copying protected binaries.
- Built-in, downloaded and installed fonts work offline. An online font can be used while connected, or downloaded to keep. Products fetch a font only when the customer chooses it or opens work that uses it, only from the pinned addresses in the catalogue, and check its size and SHA-256 before use. Source intake is pinned, checkpointed and batch-validated so interruptions do not invalidate completed work.
- All ten products have the shared Font and Font size lists. See the [integration status](docs/shared-font-integration-status.md) for merged work, check results and what is still untested.
- `scripts/verify-font-catalogue.mjs` verifies required metadata, duplicate canonical family IDs/face records and exact duplicate binary hashes, HTTPS provenance, exact non-empty licence text files, explicit redistribution and embedding permission, safe in-repository paths, supported font formats, SHA-256 checksums, matching binary container signatures and face/axis consistency.
- `scripts/import-google-fonts.mjs` is the combined build entry point. It audits pinned Google Fonts, the exact-release SIL packages, the pinned SIL Global font library and Microsoft Cascadia Code into one offline catalogue. `scripts/import-sil-fonts.mjs` verifies SIL release archive size, SHA-256, ZIP safety/CRC, embedded OFL and each font's internal metadata. `scripts/import-sil-library.mjs` imports only current, explicitly distributable OFL families from the pinned SIL library snapshot, preserving distinct faces and exact binary de-duplication. `scripts/import-microsoft-open-fonts.mjs` validates the pinned Microsoft source tree, OFL and Cascadia Code binaries. The 1,900 Google-family minimum remains a release gate. `npm run import:google-fonts:dry-run` checks all sources without creating the multi-gigabyte pack; `npm run import:google-fonts` stages, verifies and publishes the combined offline package.
- Unregistered font binaries, symbolic links, unsafe paths, unsupported files and file/checksum mismatches are rejected. Local metadata is validated without trimming, and bundled asset/licence paths reject URL-ambiguous characters and Windows-reserved names to stay portable across Windows, macOS and Linux.
- `test/font-catalogue.test.mjs` includes regression coverage for empty catalogues, approved fixtures, permission failures, missing licence text, duplicate IDs/faces, path traversal, unregistered files, non-HTTPS sources, unexpected fields, altered file contents and invalid font-face/axis metadata.
- `test/google-font-import.test.mjs` proves a failed staged import preserves the previous pack. `test/sil-font-import.test.mjs` checks ZIP extraction, path traversal, CRC and pinned digests. `test/microsoft-open-font-import.test.mjs` checks Microsoft's unquoted Reserved Font Name metadata. `test/sil-library-import.test.mjs` covers licence gating, exact de-duplication and merging new faces into an existing family.
- `.github/workflows/quality.yml` gates 0.1.0 on the Google and Microsoft release profile with Node.js 26.15.1. After the generated package passes the catalogue/hash verifier, CI runs Fontspector 1.9.3's targeted universal/OpenType structural checks over the generated TTF files; the binary archive is SHA-256 verified before execution. This is an additional technical-font check, not a licence approval or a replacement for the existing source and metadata gates. `.github/workflows/future-font-expansion.yml` is manual-only, runs on a GitHub-hosted Ubuntu runner; it does not depend on a personal computer or self-hosted runner, and validates the broader future-source collection without holding up the initial release. Third-party actions are pinned to immutable commit SHAs.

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
