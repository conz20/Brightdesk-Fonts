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

The three shared repositories now have the core hand-off on `main`. That does **not** mean the native collectors are packaged, the font updater is production-ready, or that the ten product repositories have completed UI/runtime wiring.

## Ten product repositories

The ten app default branches and existing font pull requests were reviewed on 14 December 2026.

| Product | Repository | Current status |
| --- | --- | --- |
| Pages | [Brightdesk-Pages](https://github.com/conz20/Brightdesk-Pages) | [PR #303](https://github.com/conz20/Brightdesk-Pages/pull/303) merged to `main` as [`959440057365fa0177d065f2cc0c888b00d6cde9`](https://github.com/conz20/Brightdesk-Pages/commit/959440057365fa0177d065f2cc0c888b00d6cde9). The five Aptos family names are accepted by the Pages font selector for OS-installed copies only. No Aptos binaries or @font-face rules were added. Full OS discovery/missing-face indication remains outstanding. Pages also has locally bundled Inter, Source Sans 3, Source Serif 4, JetBrains Mono, Archivo and Geist Mono from previously imported editor/font assets. |
| Sheets | [Brightdesk-Sheets](https://github.com/conz20/Brightdesk-Sheets) | Inter 4.1 normal/italic variable assets, complete OFL notice, local @font-face rules and file-integrity tests already exist on `main`. A font-family selector and the other approved catalogue families are not yet connected. |
| Decks | [Brightdesk-Decks](https://github.com/conz20/Brightdesk-Decks) | [PR #43](https://github.com/conz20/Brightdesk-Decks/pull/43) adds Inter's normal/italic variable faces, OFL notice, local CSS, README entry and tests. Rerun CI attempt 2 is queued; not merged. |
| Notes | [Brightdesk-Notes](https://github.com/conz20/Brightdesk-Notes) | [PR #38](https://github.com/conz20/Brightdesk-Notes/pull/38) adds the same verified Inter offline bundle, notice, CSS and tests. Rerun CI attempt 2 is queued; not merged. |
| Database | [Brightdesk-Database](https://github.com/conz20/Brightdesk-Database) | [PR #39](https://github.com/conz20/Brightdesk-Database/pull/39) adds the same verified Inter offline bundle, notice, CSS and tests. Rerun CI attempt 2 is queued; not merged. |
| Forms | [Brightdesk-Forms](https://github.com/conz20/Brightdesk-Forms/pull/39) | [PR #39](https://github.com/conz20/Brightdesk-Forms/pull/39) adds the same verified Inter offline bundle, notice, CSS and tests. Rerun CI attempt 2 is queued; not merged. |
| Lists | [Brightdesk-Lists](https://github.com/conz20/Brightdesk-Lists) | [PR #21](https://github.com/conz20/Brightdesk-Lists/pull/21) adds the same verified Inter offline bundle, notice, CSS, README entry and tests. The app quality check passed on the original attempt; the README check and its retry failed before executing any workflow steps. Not merged; CI infrastructure needs resolution. |
| Planner | [Brightdesk-Planner](https://github.com/conz20/Brightdesk-Planner) | [PR #21](https://github.com/conz20/Brightdesk-Planner/pull/21) adds the same verified Inter offline bundle, notice, CSS, README entry and tests. Rerun CI attempt 2 is queued; not merged. |
| To Do | [Brightdesk-To-Do](https://github.com/conz20/Brightdesk-To-Do) | [PR #19](https://github.com/conz20/Brightdesk-To-Do/pull/19) adds the same verified Inter offline bundle, notice, CSS, README entry and tests. Rerun CI attempt 2 is queued; not merged. |
| Workspace | [Brightdesk-Workspace](https://github.com/conz20/Brightdesk-Workspace) | [PR #20](https://github.com/conz20/Brightdesk-Workspace/pull/20) adds the same verified Inter offline bundle, notice, CSS, README entry and tests. Rerun CI attempt 2 is queued; not merged. |

**Binary provenance check:** for all eight open Inter app PRs, both Inter TTF Git blob IDs match the exact canonical blobs in Brightdesk-Fonts, and the complete Inter OFL licence file blob also matches. This is an exact Git-object identity comparison, not a visual similarity check. The PRs currently add only Inter; they do not yet distribute the other Google Fonts or ArtCraft families.

The Suite-level shared font package/runtime proposal is tracked in [Brightdesk-suite PR #121](https://github.com/conz20/Brightdesk-suite/pull/121). It remains draft and has a dirty/unmergeable merge state. It has not been used as a production integration. Review and reconciliation are required before adopting that broader proposal.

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
