# Shared font integration status

**Reviewed:** 14 December 2026  
**Purpose:** keep every Brightdesk product on one source of truth for font identity, face metadata, licensing and local availability.

## Source-of-truth rules

- **Brightdesk-Fonts** owns source provenance, exact font files, checksums, full licence texts, the canonical catalogue and distribution eligibility.
- **Brightdesk-Type-Preview** owns local system-font discovery and renderer-neutral resolution of approved catalogue faces. It does not download, install or host fonts.
- **Brightdesk-Design-System** owns the shared typography picker and preview controls. A host-supplied callback must hand any download request to the product's trusted, Brightdesk-controlled local resource workflow; the picker itself must never fetch or install a font.
- **Brightdesk-Resource-Delivery** may transport approved font packages only after its signing, platform, ownership and production gates pass. Its current README says customer downloads and product integrations are not approved; do not bypass that state.
- Each application must remain usable offline, preserve the exact original family/face names, and verify package signature, licence permissions, version, file size and SHA-256 before a font becomes usable.

## Current source collections

| Collection | Present evidence | Handling |
| --- | --- | --- |
| Google Fonts | A pinned official Google Fonts source revision and import/validation pipeline are recorded. The main-branch seed catalogue contains six Google-origin families: Inter, Roboto, Open Sans, IBM Plex Sans, Playfair Display and Carter One. The full 0.1.0 release importer targets a much larger eligible collection; the generated release pack is distinct from the small seed catalogue. | Preserve each exact OFL/Apache/UFL notice and original family name. Import only files that pass the source, licence, binary and checksum gates. Do not imply that the complete generated collection is already in the seed catalogue. |
| ArtCraft source snapshot | Archivo and Geist Mono binaries are present in the seed catalogue with original OFL 1.1 texts and provenance. Inter's ArtCraft file was verified byte-identical to the existing Inter asset, so it is not duplicated. Carter One's ArtCraft source contains a JSON glyph resource, not a second desktop font binary; Brightdesk's TTF comes from the Google Fonts source. | Reuse exact duplicates only with provenance/licence evidence; do not import ArtCraft logos, product branding, UI identity or unrelated assets. |
| Microsoft Aptos | The user supplied names and sizes for 28 TTF faces and one RTF EULA, but the archive bytes and EULA text have not been attached or inspected. | Inventory only. Not in the canonical catalogue, not approved for app embedding or redistribution, and not part of any installer. Local-installed Aptos remains in the compatibility matrix. |
| Other Microsoft families | Microsoft-created open-font projects such as Cascadia Code and Skeena have separate pinned import/validation workflows. Proprietary Windows/Office fonts are local-installed compatibility fonts unless extended rights are documented. | Treat each project and font family separately; never generalise the rights of an open-source Microsoft font to Aptos or other proprietary families. |

## Product integration status

The ten product repositories remain the only customer applications. This table distinguishes repository presence from real runtime integration.

| Product | Repository | Observed status on reviewed main |
| --- | --- | --- |
| Pages | [Brightdesk-Pages](https://github.com/conz20/Brightdesk-Pages) | WordCraft-vendored fonts exist in the imported editor archive, but there is no verified connection to the shared Brightdesk-Fonts catalogue/installer. |
| Sheets | [Brightdesk-Sheets](https://github.com/conz20/Brightdesk-Sheets) | Local Inter TTF files and an `@font-face` stylesheet exist. This is a product-local font copy, not proof of the full shared catalogue or update flow. |
| Decks | [Brightdesk-Decks](https://github.com/conz20/Brightdesk-Decks) | No shared catalogue or font-package integration found in the reviewed tree. |
| Notes | [Brightdesk-Notes](https://github.com/conz20/Brightdesk-Notes) | No shared catalogue or font-package integration found in the reviewed tree. |
| Database | [Brightdesk-Database](https://github.com/conz20/Brightdesk-Database) | No shared catalogue or font-package integration found in the reviewed tree. |
| Forms | [Brightdesk-Forms](https://github.com/conz20/Brightdesk-Forms) | No shared catalogue or font-package integration found in the reviewed tree. |
| Lists | [Brightdesk-Lists](https://github.com/conz20/Brightdesk-Lists) | No shared catalogue or font-package integration found in the reviewed tree. |
| Planner | [Brightdesk-Planner](https://github.com/conz20/Brightdesk-Planner) | No shared catalogue or font-package integration found in the reviewed tree. |
| To Do | [Brightdesk-To-Do](https://github.com/conz20/Brightdesk-To-Do) | No shared catalogue or font-package integration found in the reviewed tree. |
| Workspace | [Brightdesk-Workspace](https://github.com/conz20/Brightdesk-Workspace) | No shared catalogue or font-package integration found in the reviewed tree. |

These observations are limited to the repositories and default-branch trees examined on the review date. They are not a claim that no untracked or unpublished work exists.

## Active shared integration changes

- [Brightdesk-Fonts PR #17](https://github.com/conz20/Brightdesk-Fonts/pull/17) adds generated, binary-inspected full names, PostScript names, script coverage and Reserved Font Name details for the current seed catalogue.
- [Brightdesk-Type-Preview PR #5](https://github.com/conz20/Brightdesk-Type-Preview/pull/5) adds a combined collection adapter for approved Brightdesk catalogue families plus locally installed system fonts. It marks catalogue-only faces as download-required until the host proves installation.
- [Brightdesk-Design-System PR #13](https://github.com/conz20/Brightdesk-Design-System/pull/13) was merged to `main` as commit [`1c313496b40dd6356611df164072fbe876be3241`](https://github.com/conz20/Brightdesk-Design-System/commit/1c313496b40dd6356611df164072fbe876be3241). Its exact-head CI passed. The shared picker supports bundled/catalogue/system collections and delegates download requests to a host callback; no product adoption is implied by the merge.
- [Brightdesk-Fonts PR #17](https://github.com/conz20/Brightdesk-Fonts/pull/17) and [Brightdesk-Type-Preview PR #5](https://github.com/conz20/Brightdesk-Type-Preview/pull/5) remain draft and unmerged. Their latest recorded workflow attempts failed before a runner was allocated (runner ID 0, zero steps). This is infrastructure/no-runner evidence, not a code-test failure.

## Required sequence for product adoption

1. Finish exact catalogue-to-face-details hand-off for every approved family, not just the seed sample.
2. Finish Type Preview combined-collection verification and native local-font discovery checks on Windows, macOS and Linux.
3. Finish the shared picker and its accessible keyboard, focus, zoom, screen-reader and variable-axis acceptance tests.
4. Define and verify the signed offline font-package manifest and product-owned installation inventory. Do not use Resource Delivery for customer traffic until its own release gates are satisfied.
5. Integrate one product first (Pages is the document-font compatibility pilot), with a narrow adapter for catalogue loading, installed-package state, download request, font selection and font-missing/substitution reporting.
6. Run product tests and packaged Windows/macOS/Linux rendering checks, including DOCX/PPTX/XLSX import/export, printing, glyph shaping, missing faces and offline restart behaviour as applicable.
7. Reuse the proven adapter in the other nine products. No application should maintain its own competing master font catalogue or duplicate proprietary font binaries.

## Acceptance conditions

A font is selectable as a bundled Brightdesk font only after all required conditions are true: the exact source is pinned; the original licence and notices are present; redistribution and application embedding are permitted; every file's checksum and OpenType metadata pass; the signed local package is installed; the product has read verified installation evidence; and the active product build includes that package.

An installed system font may be selectable without a Brightdesk-bundled binary, but its family and face names must come from the operating system's local discovery APIs. Never confuse system-installed availability with Brightdesk's right to redistribute.
