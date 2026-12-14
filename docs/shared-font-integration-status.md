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

**Reviewed against live repository branches and current open pull requests on 14 December 2026.** The eight redistributable seed families have local font-face assets in the products listed as bundled below. Aptos is never bundled: its five family names are compatibility choices only and must resolve against an independently installed local font.

| Product | Verified source / branch state | User-facing family selection |
| --- | --- | --- |
| Pages | [PR #303](https://github.com/conz20/Brightdesk-Pages/pull/303) and [PR #307](https://github.com/conz20/Brightdesk-Pages/pull/307) merged. Main contains 27 bundled TTFs across WordCraft, Google Fonts and ArtCraft-derived sources, with 11 full OFL notices. | On main. The ribbon offers bundled families and the five Aptos family names as local-system choices. No Aptos binaries. |
| Sheets | [PR #82](https://github.com/conz20/Brightdesk-Sheets/pull/82) merged. Main contains 13 TTFs, eight OFL notices, local font-face CSS, cell font-family styles, saved workbook formatting and supported XLSX font-name round trips. | On main. The cell-formatting ribbon includes all eight distributable seed families and the five Aptos local-system names. |
| Decks | [PR #43](https://github.com/conz20/Brightdesk-Decks/pull/43) merged. Main contains 13 TTFs, eight OFL notices, local CSS and slide typography state. | On main. Slide text formatting has a font-family selector for the eight distributable families and five Aptos local-system names. |
| Notes | [PR #38](https://github.com/conz20/Brightdesk-Notes/pull/38) remains open, **draft**, branch `work/shared-font-library-inter`, latest head `b8b4f5d4e960d6730b2ff3bd5b3ddc3fdb2cbf97`. It contains 13 TTFs, eight OFL notices, local CSS, per-note selector/persistence, Aptos labels/tests, a README-workflow duplicate-key correction and corrected CSS-class assertions in the Notes typography test. | Implemented on the PR branch; not on main. The exact-head README-freshness and Notes test workflows failed with `steps: null`; job logs are unavailable. The code branch contains a concrete test-regex correction, but CI still gives no step trace; do not mark ready. |
| Database | [PR #39](https://github.com/conz20/Brightdesk-Database/pull/39) merged. Main contains 13 TTFs, eight OFL notices, local font-face CSS and asset/licence tests. `database-workspace.js` persists a database-wide preference and applies it to the workspace. | On main. The database selector applies to tables, records and editing controls; Aptos names are explicitly local-system-only. CSV remains plain text. |
| Forms | [PR #39](https://github.com/conz20/Brightdesk-Forms/pull/39) merged. Main contains 13 TTFs, eight OFL notices, local CSS and asset/licence tests. `forms-workspace.js` persists a form-level preference. | On main. The selector applies to question editing, preview and response review; Aptos names are local-system-only and response values are unchanged. |
| Lists | [PR #47](https://github.com/conz20/Brightdesk-Lists/pull/47) is the open **draft consolidated branch** `feat/lists-integrated-font-library-and-preferences`, head `6ff54439cf1e23dd573799ad03be9beb2289c5ad`. It combines eight local font families, complete OFL notices, CSS, integrity tests and attribution from former PR #21 with the saved per-list font selector, persistence and Aptos local-only labels/tests from former PR #45. The two earlier PRs remain open temporarily and are marked superseded. | Combined implementation on PR #47; not on main. First app-quality, README and installer-validation runs, plus their retries, failed with `steps: null`; logs are unavailable. Failure cause is not established; keep draft until traceable CI passes. |
| Planner | [PR #21](https://github.com/conz20/Brightdesk-Planner/pull/21) merged. Main contains 13 TTFs, eight OFL notices and local CSS. [PR #55](https://github.com/conz20/Brightdesk-Planner/pull/55) is now **ready for review**, branch `feat/planner-font-family-preferences`, head `a3f76760075e3eda97f968097a14d41c4e241e36`; it adds plan-level selection/persistence, all five Aptos local-only labels and explicit README checks for the licence boundary. Exact-head README freshness, app-quality and installer-validation workflows all passed. The installer platform matrix and release-publish jobs were skipped on this pull-request run. | Ready for review on PR #55; not on main. Signed platform installers, native Aptos discovery and offline visual rendering still need separate release acceptance. |
| To Do | [PR #19](https://github.com/conz20/Brightdesk-To-Do/pull/19) merged. Main contains 13 TTFs, eight OFL notices and local CSS. [PR #53](https://github.com/conz20/Brightdesk-To-Do/pull/53) is now **ready for review**, branch `feat/todo-font-family-preferences`, head `283e516d1db4587cbf8ec846150f65569ed50be4`; it adds an app-level workspace preference and tests. Exact-head app-quality, README-freshness and installer-validation workflows passed. The platform installer matrix and release-publish jobs were skipped on this pull-request run. | Ready for review on PR #53; not on main. Signed platform installers, native Aptos discovery and offline visual rendering still need separate release acceptance. |
| Workspace | [PR #20](https://github.com/conz20/Brightdesk-Workspace/pull/20) merged. Main contains 13 TTFs, eight OFL notices, local CSS and page typography preference support. README and `workspace-typography.js` document the saved per-page choice. | On main. The page selector offers approved bundled families and the five Aptos local-system names; Aptos binaries are not included. |

**Source and binary integrity:** imported Google Fonts and ArtCraft font binaries and full OFL notices are sourced through Brightdesk-Fonts. The earlier app rollout verified Inter files/notices by Git blob identity, and the Sheets rollout checked all 13 assets against catalogue SHA-256 values. App font tests pin expected asset sizes/hashes and check complete notices. Aptos is handled separately and none of its 28 uploaded TTFs has been copied into a product repository.

**Installer input audit:** each product's Electron builder file set includes its application source tree. This means any font CSS and TTF assets present in that source tree are included in configured packaging inputs. It does not establish that native Windows, macOS or Linux installers have built, installed, upgraded, uninstalled or rendered successfully.

**What “connected” currently means:** Pages, Sheets, Decks, Database, Forms and Workspace have their font choices on main. Notes PR #38 contains the per-note preference, Aptos labels and corrected CSS test assertions, but its latest jobs fail before exposing step details. Lists PR #47 combines offline font assets and the saved list preference, but its checks also fail without retrievable step logs. Planner PR #55 and To Do PR #53 are ready for review after passing app-quality, README and installer-validation checks. None of these four outstanding product selectors is on main yet. The shared Design System picker is not yet imported by any of the ten product repositories, and no product installer has a verified packaged path to the native system-font helper.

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

The Aptos OS-record classification follow-up is [Brightdesk-Type-Preview PR #16](https://github.com/conz20/Brightdesk-Type-Preview/pull/16), open in draft at head [`5c7b49e31fb6db9f8c8ac7301c4449e6f8aa1608`](https://github.com/conz20/Brightdesk-Type-Preview/commit/5c7b49e31fb6db9f8c8ac7301c4449e6f8aa1608). It tags OS-discovered families with the System Fonts category/collection without shipping Aptos files. The latest commit also corrects the Windows collector README to require Node.js 26.14.0, matching the Type Preview package engine pin. The latest exact-head quality run [#49201552805](https://github.com/conz20/Brightdesk-Type-Preview/actions/runs/49201552805) completed with failure on job `151360070885`; its step list was empty and log download returned `BlobNotFound`, so the failure cause remains unknown. No passing result is claimed and the PR remains draft.

The shared searchable/filterable font picker is merged in [Brightdesk-Design-System PR #31](https://github.com/conz20/Brightdesk-Design-System/pull/31). It consumes source-provided categories/collections, searches family/category/collection names and preserves local face records. It does not infer type categories from filenames or alter licensing.

## Shared picker and runtime integration gap

- [Brightdesk-Design-System PR #13](https://github.com/conz20/Brightdesk-Design-System/pull/13) is merged. Its package exports `@conz20/brightdesk-design-system/font-picker` and `@conz20/brightdesk-design-system/styles/font-picker.css`. It provides accessible family/face/size/weight/italic and variable-axis controls; downloads are delegated to a host callback.
- [Brightdesk-Type-Preview PR #5](https://github.com/conz20/Brightdesk-Type-Preview/pull/5) is merged. It normalizes the canonical catalogue and detailed face metadata, provides a resolver and system-font collector adapters for DirectWrite, Core Text and Fontconfig.
- No product currently imports `createFontPicker`; code search across the ten app repositories returned no matches. Product-owned selectors are being used instead; they are not proof of shared picker package integration. Database, Forms and Workspace have selectors on main; Notes, Lists, Planner and To Do have selector implementations on open draft branches.
- The Design System GitHub Package workflow publishes only after a GitHub Release is published. The package has not yet been published or adopted as an app dependency. Do not add an unpinned or unauthenticated package dependency.
- Native collector source and bridges exist for all three platforms. Core Text has historical macOS release-build and three live acceptance-test passes; Fontconfig has historical Debian 13 build and three integration-test passes, but those focused tests used Node.js 22.16.0 rather than the required 26.14.0. DirectWrite source and a Windows build/test harness exist, but no Windows SDK build/live run is recorded. Suite PR [#199](https://github.com/conz20/Brightdesk-suite/pull/199) now vendors the pinned Type Preview contract and adds a main-process IPC bridge: `system-fonts:discover` is restricted to registered app windows, and the zero-argument `discoverSystemFonts()` preload API returns only normalized family/face metadata. `src/system-font-discovery.js` chooses one fixed helper name beneath `native/system-font-discovery` under Electron's resources root; when the helper is absent it returns `native-helper-not-packaged` without importing the adapter or launching a process. The exact-head Suite quality gate and macOS build/test job have passed, with Linux native-engine validation still running at the latest check. The Suite `package.json` and `electron-builder.app.config.js` still do not declare `extraResources` for the helpers; `scripts/build-native.js` still builds only the Rust engine. No native helper build/staging step or packaged collector executable is in place, so dynamic OS font detection is not yet available in customer installs.
- Resource Delivery's installer/updater foundation is not production-approved and has no product-owned font inventory adapter or production signing keys. Product font delivery through that service remains disabled. Current approved app font assets are bundled locally and work offline after installation.

## Remaining product integration work

1. Complete fresh exact-head validation for Notes PR #38 after its README-workflow correction and Lists consolidated PR #47 after the earlier job-level failures. Planner PR #55 and To Do PR #53 are ready for review with passing app-quality, README and installer-validation jobs; their platform installer matrices were skipped, so keep actual cross-platform release acceptance outstanding.
2. Diagnose the current GitHub Actions failures. Some workflow status APIs return a failure without accessible job logs, so the cause must be recovered from a future successful log download or rerun before code changes are guessed.
3. Publish and pin the Design System package using a reviewed release process, or use explicit reproducible vendoring. Do not rely on mutable package tags or runtime network dependencies.
4. Integrate `createFontPicker` and the Type Preview combined collection in Pages as the consumer pilot, preserving editor selection, undo and document persistence; then reuse the exact pinned integration where it fits other rich-content apps.
5. Decide whether the simple list, task and database products need content formatting or only an application/workspace typography preference. Preserve their data models; do not add Word-style controls where they do not belong.
6. Finish exact-current-toolchain acceptance for the Core Text and Fontconfig collectors, build and run DirectWrite on Windows, then package each trusted helper into the Suite/products and register its executable path with the Type Preview adapter. Product selectors currently offer Aptos family names with local-system labels and CSS fallback; they do not yet prove dynamically detected availability on each supported OS.
7. Complete offline rendering, variable-axis, multilingual shaping, print/export and accessibility acceptance for relevant products and actual native installers.


## Current release boundaries

- The Google Fonts main-branch seed currently contains six Google-origin families; the full 0.1.0 importer targets at least 1,900 eligible families. Its generated package is not committed as a source tree and has not yet been shown to be signed, published or consumed by product builds.
- ArtCraft's two imported binaries (Archivo and Geist Mono) and their OFL notices remain in the canonical collection. ArtCraft-origin Inter is the exact existing Inter file, and Carter One's ArtCraft source is a glyph JSON resource, not a second font binary.
- Aptos is system-installed only. Pages now permits its exact family names but no product may bundle or export the Aptos binaries.
- Native DirectWrite, Core Text and Fontconfig collectors exist in Type Preview, but packaging/registration of their trusted helper executables in product installers remains outstanding.
- Resource Delivery is not approved for customer font downloads or product runtime integration. It still needs production signing, ownership approval, durable product inventory/lock adapters, native filesystem qualification and security/release approval.

## Remaining work to make the fonts genuinely work in apps

1. Verify the full pinned Google Fonts importer and produce the 0.1.0 offline package; inspect actual generated family/file counts, per-family licences and checksums.
2. Preserve the ArtCraft-derived Archivo and Geist Mono families and the existing Inter/Carter One no-duplicate decisions in the canonical package pipeline.
3. Complete native DirectWrite, Core Text and Fontconfig collection packaging and validation on Windows, macOS and Linux. Aptos and other proprietary Microsoft fonts stay OS-installed only.
4. Complete signed font package manifests, local install inventory, safe update/rollback and offline recovery before enabling catalogue download controls.
5. Pilot real shared picker/Type Preview integration in Pages: render selected local faces, persist family/face/weight/style, report substitutions and verify DOCX export never embeds Aptos binaries.
6. Roll the shared picker/adapter into Sheets, Decks, Notes and other rich-content products where it fits. Keep current product-owned selectors clearly marked as interim until the shared integration is adopted.
7. Verify all ten products on Windows, macOS and Linux: offline launch, face availability, variable axes, multilingual shaping, printing and document round trips.

## Acceptance rules

A redistributed font may be selectable as a Brightdesk package only when its exact source and licence are approved for redistribution **and** application embedding; every file's metadata and hash pass; the signed package is installed locally; and the app has verified the installed package inventory.

A proprietary system font may be selectable only when the OS reports it installed locally. System-installed availability never becomes permission for Brightdesk to redistribute, bundle or embed its binary.

No app may fetch fonts directly from Google, Microsoft, ArtCraft or a font CDN at runtime. Updates must travel through Brightdesk's controlled, signed path. Once installed, fonts must work offline.
