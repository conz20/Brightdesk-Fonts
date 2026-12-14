# Shared font integration status

**Reviewed:** 14 December 2026  
**Scope:** the ten customer products only — Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace.

## Source-of-truth rules

- **Brightdesk-Fonts** owns source provenance, exact font files that may lawfully be redistributed, file checksums, complete licence notices, the canonical distributable catalogue and family metadata. Proprietary fonts are listed separately as local-system compatibility entries only.
- **Brightdesk-Type-Preview** owns local system-font discovery and renderer-neutral face resolution. It does not download, install or host fonts.
- **Brightdesk-Design-System** owns the shared typography picker and preview controls. Its download callback delegates to the consuming product's trusted Brightdesk resource workflow; the picker itself never downloads or installs.
- **Brightdesk-Resource-Delivery** is the intended transport/installation foundation for approved font packages only after signing, platform, ownership and production gates pass. Its current production gates remain outstanding; it must not be treated as live customer font delivery yet.
- Each product must remain usable offline. Only verified, locally available faces can be selected; original family and face names and licence notices must be preserved.

## Font source coverage

| Source | Current imported/inspected scope | Handling |
| --- | --- | --- |
| Google Fonts | Official pinned source revision `06bfe0d62a98375cb09c942fa18e68bd32cff057`. The small Type Preview seed catalogue contains six Google-origin families: Inter, Roboto, Open Sans, IBM Plex Sans, Playfair Display and Carter One. The dedicated 0.1.0 importer targets at least 1,900 licence-eligible families from the much larger pinned source tree. | Importer and validation programme are present. The generated full 0.1.0 offline pack is a build output, not the eight-family seed catalogue; do not claim the full pack is shipped or integrated until its workflow artifact is generated, audited, signed and consumed by product builds. |
| ArtCraft v0.41.1 | Two additional desktop font families are imported: Archivo and Geist Mono. ArtCraft's Inter is byte-identical to the existing Inter file and is not duplicated; its Carter One resource is JSON glyph data, not a separate desktop font binary. The exact ArtCraft Inter OFL source notice is retained. | Preserve the original fonts' names, provenance, licences and checksums. Do not import ArtCraft branding, logos, UI, wordmarks or unrelated media. |
| Microsoft Aptos | The uploaded ZIP has been inspected: 28 TTF files across Aptos, Aptos Display, Aptos Mono, Aptos Narrow and Aptos Serif; all 28 binaries have SHA-256 and OpenType metadata records. The supplied Microsoft Aptos EULA explicitly denies distribution/sublicensing rights. All faces report `fsType=8` (Restricted License Embedding). | Local-installed font compatibility only. No Aptos TTF binary in the catalogue assets, installers, update packages or embedded exports. Detect/select only when the user already has the licensed font installed through OS-native discovery. |
| Microsoft open-font projects | Cascadia Code and Skeena Indigenous have separate pinned import/validation paths. Other Microsoft proprietary Windows/Office families are local-system compatibility fonts unless extended rights are documented. | Do not generalise one Microsoft project's licence to another. |
| Other open-font sources | SIL, Noto, independent foundries and specialist coding families have separate importers or discovery records. | Continuous expansion only after exact original-publisher licence and file checks. A discovery lead is not permission to bundle. |

References: [Google Fonts intake](google-fonts-intake.md), [ArtCraft intake](artcraft-font-intake-2026-12-14.md), [Aptos local-only compatibility review](microsoft-aptos-font-compatibility-2026-12-14.md), [Microsoft compatibility matrix](microsoft-font-compatibility.md).

## Shared foundation merged to main

- [Brightdesk-Fonts PR #17](https://github.com/conz20/Brightdesk-Fonts/pull/17) merged as [`b5c7e6af04005bfac64013d7bb2c4db968dd886b`](https://github.com/conz20/Brightdesk-Fonts/commit/b5c7e6af04005bfac64013d7bb2c4db968dd886b). It adds generated face details (full names, PostScript names, script coverage and Reserved Font Names) for the eight-family seed. Its exact-head workflow could not be verified: GitHub allocated runner ID 0 and ran zero steps.
- [Brightdesk-Type-Preview PR #5](https://github.com/conz20/Brightdesk-Type-Preview/pull/5) merged as [`b7cdf9f457ce67cf0cc9c234399f7a3ed1fbc5f8`](https://github.com/conz20/Brightdesk-Type-Preview/commit/b7cdf9f457ce67cf0cc9c234399f7a3ed1fbc5f8). It combines the Brightdesk catalogue and local OS font metadata and marks not-installed catalogue families as download-required. Its exact-head workflow also failed before runner allocation (zero steps), so the merge is not a passing CI claim.
- [Brightdesk-Design-System PR #13](https://github.com/conz20/Brightdesk-Design-System/pull/13) merged as [`1c313496b40dd6356611df164072fbe876be3241`](https://github.com/conz20/Brightdesk-Design-System/commit/1c313496b40dd6356611df164072fbe876be3241). Its exact-head workflow passed. The picker supports local system/bundled/catalogue collections and an explicit host download callback.
- [Brightdesk-Design-System PR #31](https://github.com/conz20/Brightdesk-Design-System/pull/31) merged as [`30f18f9c5b080a94f956203cc8a5f5f39227cd66`](https://github.com/conz20/Brightdesk-Design-System/commit/30f18f9c5b080a94f956203cc8a5f5f39227cd66). It adds an accessible family search and collection filter, preserving category tags and distinct local faces. Exact-head Actions run [#49194209197](https://github.com/conz20/Brightdesk-Design-System/actions/runs/49194209197) passed.

The three shared repositories now have the core hand-off on `main`. That does **not** mean the native collectors are packaged, the font updater is production-ready, or that the ten product repositories have completed UI/runtime wiring.

## Ten product repositories

**Reviewed against the live default branches on 14 December 2026.** The source files and CSS below are bundled locally in each app build; runtime font download is not used.

| Product | Main-branch status | User-facing font selection |
| --- | --- | --- |
| Pages | [PR #303](https://github.com/conz20/Brightdesk-Pages/pull/303) merged as [`959440057365fa0177d065f2cc0c888b00d6cde9`](https://github.com/conz20/Brightdesk-Pages/commit/959440057365fa0177d065f2cc0c888b00d6cde9); [PR #307](https://github.com/conz20/Brightdesk-Pages/pull/307) merged as [`1cdb06c630b8cb3c9f1d97552b1bae80cba20ebb`](https://github.com/conz20/Brightdesk-Pages/commit/1cdb06c630b8cb3c9f1d97552b1bae80cba20ebb). Main has 27 bundled TTFs across WordCraft, Google Fonts and ArtCraft-derived sources, with 11 full OFL notices. | Yes. The Pages ribbon offers the bundled families and Aptos family names for OS-installed fonts only. Aptos TTFs are not bundled. |
| Sheets | [PR #82](https://github.com/conz20/Brightdesk-Sheets/pull/82) merged as [`09b26e2d3dcb4b058623200505a0f1b1803718d8`](https://github.com/conz20/Brightdesk-Sheets/commit/09b26e2d3dcb4b058623200505a0f1b1803718d8). Main has 13 TTFs, eight complete OFL notices, local font-face CSS, font-family cell styles, persisted workbook formatting and supported XLSX font-name round trips. | Yes. The cell-formatting ribbon offers Inter, Roboto, Open Sans, IBM Plex Sans, Playfair Display, Carter One, Archivo, Geist Mono and Aptos system-only names. |
| Decks | [PR #43](https://github.com/conz20/Brightdesk-Decks/pull/43) merged as [`8dea2c625d3416ae8d38851d0ea93058eccb012a`](https://github.com/conz20/Brightdesk-Decks/commit/8dea2c625d3416ae8d38851d0ea93058eccb012a). Main has 13 TTFs, eight complete OFL notices and local CSS. Its `slide-typography.js` allowlist contains all eight distributable families plus the five Aptos local-system family names; slide state preserves the selected family. | Yes. Slide text formatting has a font-family selector and family-safe fallback stack. Aptos binaries remain excluded. |
| Notes | [PR #38](https://github.com/conz20/Brightdesk-Notes/pull/38) remains open on head [`1efa795`](https://github.com/conz20/Brightdesk-Notes/commit/1efa795c24d185a47c01caddae9c688e3c4b3db4). Its branch contains 13 TTFs, eight OFL notices, local CSS and `note-typography.js` with a note font-family selector and saved per-note preference. Latest workflow run [#49192644418](https://github.com/conz20/Brightdesk-Notes/actions/runs/49192644418) failed before a runner was allocated (`runner_id: 0`, zero steps); retrying on `ubuntu-slim` did not change this. No test command ran. | Proposed on PR #38; not yet on `main`. |
| Database | [PR #39](https://github.com/conz20/Brightdesk-Database/pull/39) merged as [`15d064c359b2d3e2d1ad4660badeb5349df264fe`](https://github.com/conz20/Brightdesk-Database/commit/15d064c359b2d3e2d1ad4660badeb5349df264fe). Main has 13 TTFs, eight OFL notices, local font-face CSS, README documentation and asset/licence tests. | No user-facing font-family picker was found in the reviewed `src/app.js`; font faces are locally available to application styles. |
| Forms | [PR #39](https://github.com/conz20/Brightdesk-Forms/pull/39) merged as [`9835382e7fed6094943b3a249f57ad3b498a7e77`](https://github.com/conz20/Brightdesk-Forms/commit/9835382e7fed6094943b3a249f57ad3b498a7e77). Main has 13 TTFs, eight OFL notices, local font-face CSS, README documentation and asset/licence tests. | No user-facing font-family picker was found in the reviewed application code; font faces are locally available to application styles. |
| Lists | [PR #21](https://github.com/conz20/Brightdesk-Lists/pull/21) remains open on head [`8e74d67`](https://github.com/conz20/Brightdesk-Lists/commit/8e74d6765c2c65cedb1a749a7c92acf3deb46e68). Its branch contains 13 TTFs, eight OFL notices, local CSS, README updates and font asset tests. Latest quality, installer-validation and README runs [#49192664805](https://github.com/conz20/Brightdesk-Lists/actions/runs/49192664805), [#49192664795](https://github.com/conz20/Brightdesk-Lists/actions/runs/49192664795) and [#49192664884](https://github.com/conz20/Brightdesk-Lists/actions/runs/49192664884) failed before runner allocation (`runner_id: 0`, zero steps); retries on `ubuntu-slim` also failed before any steps. No source test step ran. | No user-facing font-family picker was found in the reviewed application code. Assets remain on the PR branch and are not yet on `main`. |
| Planner | [PR #21](https://github.com/conz20/Brightdesk-Planner/pull/21) merged as [`0901762c25d1c225804b3009c7865fa35ece7101`](https://github.com/conz20/Brightdesk-Planner/commit/0901762c25d1c225804b3009c7865fa35ece7101). Main has 13 TTFs, eight OFL notices, local CSS, README documentation and font asset tests. | No user-facing font-family picker was found in the reviewed application code; font faces are locally available to application styles. |
| To Do | [PR #19](https://github.com/conz20/Brightdesk-To-Do/pull/19) merged as [`fbf1f0f8fc49c55ee0bb655b8e36ea3c2be00188`](https://github.com/conz20/Brightdesk-To-Do/commit/fbf1f0f8fc49c55ee0bb655b8e36ea3c2be00188). Main has 13 TTFs, eight OFL notices, local CSS, README documentation and font asset tests. | No user-facing font-family picker was found in the reviewed application code; font faces are locally available to application styles. |
| Workspace | [PR #20](https://github.com/conz20/Brightdesk-Workspace/pull/20) merged as [`1a64668d194b26dcaed682fed9fd69c0a610e747`](https://github.com/conz20/Brightdesk-Workspace/commit/1a64668d194b26dcaed682fed9fd69c0a610e747). Main has 13 TTFs, eight OFL notices, local CSS, README documentation and font asset tests. | No user-facing font-family picker was found in the reviewed application code; font faces are locally available to application styles. |

**Source and binary integrity:** the imported Google Fonts and ArtCraft font binaries and complete OFL notices were copied from the canonical Brightdesk-Fonts source blobs. The earlier app rollout verified the Inter binaries and notice by exact Git blob identity; the later Sheets rollout independently checked all 13 font assets against the catalogue SHA-256 values. The app font tests pin the expected asset sizes/hashes and check complete notices.

**Installer input audit:** on 14 December 2026, all ten products (including the Notes and Lists PR branches) were checked. Each `src/index.html` links `fonts.css`, and each `electron-builder.app.config.js` includes `src/**/*`. This confirms the font CSS and TTF assets are present in the configured packaging inputs for all ten products. It does not replace actual signed Windows, macOS and Linux installer builds or post-install rendering verification.

**What “connected” currently means:** all eight distributable seed families are in seven product `main` branches plus Pages, with their local face declarations and licence texts. Sheets and Decks have explicit content typography controls; Pages has its font ribbon; Notes' controls remain on PR #38. Database, Forms, Planner, To Do and Workspace currently have bundled local CSS/font assets but no product-level family selector in the reviewed main application source. The shared Design System picker is implemented as a supporting component but is not yet imported by any of the ten product repositories.

## Family categories, collections and search

The source importer already assigns primary categories and discovery tags from upstream metadata. The eight-family seed taxonomy being added is:

| Family | Primary category | Collections |
| --- | --- | --- |
| Inter | Sans Serif | Variable Fonts; International and Script-specific |
| Roboto | Sans Serif | Variable Fonts; Condensed and Expanded; International and Script-specific; Symbols, Icons and Emoji |
| Open Sans | Sans Serif | Variable Fonts; Condensed and Expanded; International and Script-specific; Symbols, Icons and Emoji |
| IBM Plex Sans | Sans Serif | Variable Fonts; Condensed and Expanded; International and Script-specific |
| Playfair Display | Serif | Variable Fonts; International and Script-specific |
| Archivo | Sans Serif | Variable Fonts; Condensed and Expanded; International and Script-specific |
| Geist Mono | Monospace | Variable Fonts; International and Script-specific; Monospace and Coding |
| Carter One | Display | Display and Decorative |

The canonical catalogue and generated face-details records must agree. [Brightdesk-Fonts PR #18](https://github.com/conz20/Brightdesk-Fonts/pull/18) adds category/collection schema, generation and mismatch verification. [Brightdesk-Type-Preview PR #15](https://github.com/conz20/Brightdesk-Type-Preview/pull/15) carries the same metadata into combined local collections and labels OS-discovered faces as System Fonts. Both are open; their exact-head attempts and retries failed before a runner was allocated (runner_id 0, zero steps). Their test commands did not execute. The changes are not on main yet.

The shared searchable/filterable font picker is merged in [Brightdesk-Design-System PR #31](https://github.com/conz20/Brightdesk-Design-System/pull/31). It consumes source-provided categories/collections, searches family/category/collection names and preserves local face records. It does not infer type categories from filenames or alter licensing.

## Shared picker and runtime integration gap

- [Brightdesk-Design-System PR #13](https://github.com/conz20/Brightdesk-Design-System/pull/13) is merged. Its package exports `@conz20/brightdesk-design-system/font-picker` and `@conz20/brightdesk-design-system/styles/font-picker.css`. It provides accessible family/face/size/weight/italic and variable-axis controls; downloads are delegated to a host callback.
- [Brightdesk-Type-Preview PR #5](https://github.com/conz20/Brightdesk-Type-Preview/pull/5) is merged. It normalizes the canonical catalogue and detailed face metadata, provides a resolver and system-font collector adapters for DirectWrite, Core Text and Fontconfig.
- No product currently imports `createFontPicker`; code search across the ten app repositories returned no matches. The product-specific selectors in Pages, Sheets and Decks remain product-owned controls, not proof of shared-component integration.
- The Design System GitHub Package workflow publishes only after a GitHub Release is published. The package has not yet been published or adopted as an app dependency. Do not add an unpinned or unauthenticated package dependency.
- Native helper source exists, but Windows SDK build/runtime acceptance is pending; Linux and macOS exact-current-revision acceptance is also outstanding. No app has yet packaged the trusted native helper and registered its path in the Type Preview adapter.
- Resource Delivery's installer/updater foundation is not production-approved and has no product-owned font inventory adapter or production signing keys. Product font delivery through that service remains disabled. Current approved app font assets are bundled locally and work offline after installation.

## Remaining product integration work

1. Resolve the Notes and Lists runner-dispatch failure, obtain exact-head CI results, then merge those PRs only when the required product checks pass.
2. Publish and pin the Design System package using a reviewed release process, or use another explicit, reproducible vendoring strategy. Do not rely on a mutable package tag or runtime network dependency.
3. Integrate the shared picker and Type Preview combined collection in Pages as the consumer pilot, using bundled local catalogue faces and OS-discovered system-font metadata; preserve the existing editor selection/undo/document persistence behaviour.
4. Integrate the same shared control/adapter in Sheets, Decks and Notes where user content supports font formatting. Preserve product-specific workbook, slide and note data models.
5. Decide and document whether Database, Forms, Lists, Planner, To Do and Workspace need a user-visible application-font preference or only the locally available typography theme. Do not add irrelevant text-formatting controls to task/list/database surfaces.
6. Package and validate the OS-native system-font collectors on Windows, macOS and Linux; keep Aptos local-installed only and exclude its binaries from every Brightdesk package.
7. Complete offline app package tests, visual rendering, variable-axis, multilingual shaping, print/export and accessibility acceptance for every relevant product.


## Current release boundaries

- The Google Fonts main-branch seed currently contains six Google-origin families; the full 0.1.0 importer targets at least 1,900 eligible families. Its generated package is not committed as a source tree and has not yet been shown to be signed, published or consumed by product builds.
- ArtCraft's two imported binaries (Archivo and Geist Mono) and their OFL notices remain in the canonical collection. ArtCraft-origin Inter is the exact existing Inter file, and Carter One's ArtCraft source is a glyph JSON resource, not a second font binary.
- Aptos is system-installed only. Pages now permits its exact family names but no product may bundle or export the Aptos binaries.
- Native DirectWrite, Core Text and Fontconfig collectors exist in Type Preview, but packaging/registration of their trusted helper executables in product installers remains outstanding.
- Resource Delivery is not approved for customer font downloads or product runtime integration. It still needs production signing, ownership approval, durable product inventory/lock adapters, native filesystem qualification and security/release approval.

## Remaining work to make the fonts genuinely work in apps

1. Verify the full pinned Google Fonts importer and produce the 0.1.0 offline package; review the actual generated family/file counts, per-family licences and package checksums.
2. Keep the ArtCraft-derived two families and exact duplicate/no-duplicate decisions in the same canonical package pipeline.
3. Finish and test the native DirectWrite, Core Text and Fontconfig collection path and its packaging for Windows, macOS and Linux. Aptos and other proprietary Microsoft fonts must be OS-discovered only.
4. Complete signed font package manifests, verified local install inventory, safe update/rollback and offline recovery before enabling catalogue download buttons.
5. Pilot real app integration in Pages: load the combined collection, render selected faces locally, save font family/face/weight/style with document content, and report missing fonts/substitution. Confirm DOCX export never embeds Aptos binaries.
6. Reuse the tested integration in Sheets, then Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace. Each app needs its own build and tests.
7. Verify each product on Windows, macOS and Linux, including offline launch, face availability, variable axes, multilingual shaping, printing and round-trip document compatibility.

## Acceptance rules

A redistributed font may be selectable as a Brightdesk package only when its exact source and licence are approved for redistribution **and** application embedding; every file's metadata and hash pass; the signed package is installed locally; and the app has verified the installed package inventory.

A proprietary system font may be selectable only when the OS reports it installed locally. System-installed availability never becomes permission for Brightdesk to redistribute, bundle or embed its binary.

No app may fetch fonts directly from Google, Microsoft, ArtCraft or a font CDN at runtime. Updates must travel through Brightdesk's controlled, signed path. Once installed, fonts must work offline.
