# Brightdesk Fonts: complete collection scope and acquisition policy

**Status:** approved product direction; implementation and individual font approvals remain evidence-gated.

## Product requirement

Brightdesk Fonts is the shared, offline-first font library for all ten Brightdesk products: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace. It must work on Windows, macOS and Linux.

The collection is intended to be as broad as the available lawful redistribution rights allow. There is no arbitrary family-count ceiling. Include complete available families and styles, not just a small showcase selection. Preserve each typeface's real family name, foundry/author attribution, style names and font metadata. Brightdesk may add its own collection names, categories, tags, descriptions and curated groupings, but must never rename a font family or misrepresent its authorship.

The library must be available offline after installation. No font should require a cloud account, subscription, remote font service, runtime download or third-party font API.

## One unified font list across Brightdesk

All approved fonts from every reviewed source feed one canonical master catalogue and one shared font-picker experience. Customers must not have to browse separate Google, Microsoft, SIL, foundry or commercial-source lists.

- Display each typeface once under its real family name, as a single entry with its available styles, weights, variable axes and supported scripts.
- Provide one alphabetically searchable font list across Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace. Optional filters and categories may help discovery, but must not split the library into source-specific catalogues.
- Keep source, designer, licence, compatibility and provenance information as metadata behind each canonical entry; source names are not customer-facing duplicate categories.
- Fonts already installed by Windows, macOS or Linux may be discovered and shown in the same picker without copying their protected binaries into Brightdesk. Mark system-provided availability accurately.
- Resolve the complete catalogue and approved font assets locally at install/build time. Normal font browsing, previewing, document editing and export must not contact Google, Microsoft, foundries, ChatGPT or any external font service.
- Make source intake resumable and deterministic: pin source revisions, save intermediate inventory/checkpoint reports, validate in bounded batches, and write completed output only after the batch passes checks. A temporary network or ChatGPT session interruption must not corrupt the master catalogue or require repeating completed batches.

## Source coverage

Use official publisher/foundry repositories and download channels as the preferred sources. The intake process should cover:

1. **Google Fonts:** systematically enumerate the complete upstream catalogue and all available styles, including Latin and non-Latin families, variable fonts, symbols and language-specific families. Google documents that its repository contains the actual font files, per-family metadata and licence files; the repository snapshot is over 1 GB. Every family still receives an individual licence and file review.
2. **Independent open-font projects:** include suitable projects from their original maintainers, including university, government, language-community and independent foundry projects.

3. **SIL Global and language communities:** include current original releases for Andika, Charis, Doulos SIL, Gentium and Gentium Book. SIL's official pages say the v7.000 packages contain fonts and documentation and are redistributable under OFL 1.1. Exact official GitHub release asset IDs, package sizes and SHA-256 digests are pinned in `sources/sil-open-fonts.json`. The importer must validate the exact embedded licence, all font binaries, internal names, styles, weights, axes, glyph coverage, embedding flags and hashes before adding them. These v7.000 releases replace older Google Fonts snapshots of Andika 6.101, Charis SIL 6.101, Gentium Plus 6.200 and Gentium Book Plus 6.200 once the current packages pass validation; do not show old and new releases as duplicate picker entries.
4. **Commercial foundries and font distributors:** include fonts only where Brightdesk has a written licence or published licence terms that explicitly permit redistribution and application embedding in the Brightdesk installers. A free download or personal desktop licence is not enough.
5. **Microsoft and Office families:** maintain exact family/face compatibility records for Microsoft fonts and discover fonts already installed on each customer's computer. Acquire separate written extended rights before packaging proprietary Microsoft font files. Do not extract, copy, convert, mirror or repackage Windows fonts or Office cloud fonts without those rights. Microsoft states that Windows font redistribution and application embedding are generally not permitted by the standard Windows font licence; document embedding is a separate permission.
   - **Microsoft-authored open fonts are also collection candidates**, not merely compatibility records. The official Cascadia Code 2407.24 source and Selawik source repositories are now pinned as Git submodules for reproducible intake. Cascadia's source contains variable TrueType VTT files; Selawik's pinned repository contains UFO source rather than prebuilt font binaries and therefore needs a reproducible build. Import either only after exact binary metadata, face/style names, variable axes, glyph coverage, licence text and SHA-256 checks pass. Preserve Microsoft attribution and all reserved font-name conditions. Do not treat a Microsoft project name as automatic permission: verify each release's actual licence.
6. **Other legitimate sources:** accept any other source worldwide when the original rights holder, exact licence, provenance and redistribution/embedding rights can be verified.

A font's source country, website or download location does not determine its rights. Review the actual licence attached to the exact family, style and binary.

## Microsoft compatibility is part of the product

Microsoft font coverage therefore has two distinct tracks: (1) free/open Microsoft-authored projects that pass the same redistribution and embedding checks as every other bundled font, and (2) proprietary Windows/Office fonts that Brightdesk detects locally or licenses separately. Both appear in the same customer-facing picker when available; source/licence details remain metadata, not separate font lists.


Brightdesk must recognise and preserve exact Microsoft font family names when those fonts are installed locally. The compatibility inventory includes Office body/display families, legacy Office families, Windows UI families, code fonts, symbol/emoji fonts and international-script families. At minimum, test Aptos and its variants, Calibri, Cambria, Arial, Times New Roman, Courier New, Segoe UI, Segoe UI Variable, Bahnschrift, Candara, Corbel, Constantia, Consolas, Georgia, Franklin Gothic Medium, Trebuchet MS, Tahoma, Verdana, Palatino Linotype, Garamond, Rockwell, Cascadia Code and Cascadia Mono, plus the installed CJK, Arabic, Indic, Southeast Asian, Korean and other Windows language families.

Use native installed-font discovery on each platform. Keep system fonts in place; do not copy them into Brightdesk's own font store. If a requested family is absent, offer a clearly identified, properly licensed substitute and never silently claim it is the original font. Preserve document layout where possible and disclose substitutions.

## Collection size and no-duplicate policy

The delivery target is **at least 1,900 distinct, licence-approved Google Fonts families** from the pinned upstream snapshot, provided the exact family binaries and licence records pass intake. This is a minimum Google Fonts intake target, not a cap on the wider worldwide collection. After Google Fonts, continue adding eligible SIL, language-community, independent-foundry, public-institution and rights-cleared commercial families. The final total is the number of distinct typeface families actually approved and shipped, not the number of files, styles, weights, aliases or catalogue rows.

Do not inflate the collection by counting the same family more than once:

- Match exact family identity using normalized original family names, foundry/author identity, upstream family identifiers and font-internal name tables. Keep the original display name and attribution.
- When the same family is present in Google Fonts and another source, keep one canonical family entry and one approved copy of each exact face. Record the additional source as provenance, not as another family.
- Deduplicate byte-for-byte identical font binaries by SHA-256 before copying them, regardless of source folder or filename. The catalogue verifier rejects repeated binary hashes stored at different paths. Different binaries—including distinct styles and genuinely different designs with the same display name—are retained; a matching name or visual resemblance alone is not proof of duplication.
- Do not merge different typefaces merely because they look alike, have similar names, or serve the same role. Instead, connect them through a clearly labelled compatibility/substitution relationship. A substitute is not the original font and must never silently replace its identity.
- Microsoft fonts are primarily a compatibility inventory of exact names and installed faces. Detect and use a Microsoft font already installed on the customer's computer; do not copy it into the Brightdesk library. Where a legally redistributable alternative performs the same role, list it once as a substitute. Never bundle a proprietary Microsoft binary without written extended rights.
- A family can belong to many Brightdesk collections, product roles and compatibility groups while remaining one family and one set of binary assets.
- CI must report unique approved family count, unique face count, unique binary count, duplicate-family candidates, exact-binary duplicates, rejected families with reasons, and total installed size. Duplicate candidates must be resolved or explicitly explained before release.

The importer must not silently discard a duplicate candidate. It must report the canonical family, every source candidate and the reason for deduplication. Ambiguous identity is quarantined for review rather than automatically merged.

## Collection organisation

Brightdesk collections are navigation and discovery labels only; they do not alter font family names or licence terms. Provide useful groupings such as:

- Sans Serif
- Serif
- Slab Serif
- Monospace and Coding
- Display and Decorative
- Handwriting and Script
- Condensed and Expanded
- Variable Fonts
- International and Script-specific
- Symbols, Icons and Emoji
- Office and Microsoft Compatibility
- Recently Added and Complete Families

A family can appear in multiple collections without duplicating its binary files.

## Required family and face coverage

For each approved family, collect every available and licensed face and style, including regular, italic, oblique, bold, light, thin, black, condensed, expanded, narrow, display, text, mono and named instances where supplied. Do not invent missing styles.

Preserve and expose real OpenType variable axes and their exact ranges/defaults, including (where present) weight (wght), width (wdth), optical size (opsz), slant (slnt), italic (ital) and grade (GRAD). Preserve real OpenType features and language-specific shaping data. Only show controls/features the actual font supports.

Record real glyph/script coverage. Plan coverage and fallback tests for Latin, Greek, Cyrillic, Arabic, Hebrew, Devanagari, Bengali, Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam, Sinhala, Thai, Lao, Khmer, Myanmar, Tibetan, Ethiopic, Georgian, Armenian, Cherokee, Japanese, Simplified and Traditional Chinese, Korean, historic scripts and symbols. A language label alone is not proof that every required glyph is present.

## Binary and licence rules

- Preserve original font family names and the exact copyright and author notices.
- Store a complete, exact licence text for each family or clearly shared licence group.
- Record the original source URL, source revision/version, retrieval date, SPDX identifier where known, copyright, authors, reserved font name, modification terms, redistribution permission and application-embedding permission.
- Record SHA-256 for every binary and verify it before packaging.
- Never treat a document-embedding permission as permission to embed a font in the Brightdesk application.
- Never infer permission from a download button, a free price, a Google/Microsoft listing, an installed font, or another app's licence.
- Do not modify font binaries unless the licence permits it and all reserved-font-name conditions are respected.
- Keep licence and attribution notices accessible to customers in the installed product.
- Reject unknown, ambiguous, personal-use-only, non-commercial-only or redistribution-prohibited fonts from the bundled collection. Keep them in a separate research/compatibility register until rights are resolved.

The catalogue verifier must remain a hard packaging gate. A font binary cannot enter an installer until the exact file, checksum, provenance and licence evidence have been approved.

## Packaging and offline delivery

The approved library is one shared Brightdesk resource, not ten separately maintained copies. All ten products must consume the same catalogue and font assets. Installer/build design should avoid multiplying a very large font library by copying it into every product package; provide one shared installed resource that remains available to each independently launchable product, while preserving each product's installation and removal guarantees.

The complete offline font collection is expected to be large. Measure the real size before selecting compression, installer layout or optional components. Do not silently omit families to make installers smaller. Any split between a core set and an additional offline library must still make the complete collection available through the Brightdesk installation media/package set, without a network dependency or paid tier.

## Delivery stages

1. Expand the source inventory and automated upstream catalogue discovery.
2. Build a repeatable, pinned-source acquisition/import process that downloads font files and their exact licence/metadata, records provenance and hashes, and refuses unapproved licence classes.
3. Import the complete eligible open collection, beginning with Google Fonts and then other verified open-font publishers.
4. Build the proprietary-font rights register and Microsoft local-font compatibility tests; add proprietary binaries only after rights are obtained.
5. Complete cross-platform installed-font discovery, script coverage, variable-axis and OpenType-feature support.
6. Integrate the shared font catalogue/resource into all ten products and their Windows, macOS and Linux installers.
7. Verify offline operation, product isolation, document rendering/substitution, notices, checksums and installer size.

## Automatic collection growth after Brightdesk 0.1.0

After the Brightdesk 0.1.0 release is ready, font collection growth becomes part of the normal Brightdesk product-update pipeline. It must not depend on customers running a separate font downloader or visiting a font website.

- A scheduled engineering-side source check discovers new and changed families from the approved worldwide source register, including Google Fonts, Microsoft's published typography resources and original foundries, SIL projects, language communities, public institutions and other legitimate free-to-use sources.
- Microsoft fonts are handled in two ways: exact compatibility metadata and local installed-font discovery are refreshed; Microsoft font binaries are added to the shipped collection only when explicit redistribution and application-embedding rights are documented. Microsoft confirms that standard Windows font rights do not permit general redistribution or app embedding, and that document embedding is a separate permission. See [Microsoft's font redistribution FAQ](https://learn.microsoft.com/en-us/typography/fonts/font-faq).
- Each update uses pinned source revisions and a resumable intake manifest. New candidates are processed in bounded batches; exact SHA-256 duplicates are counted and skipped, while distinct binaries and genuinely different typefaces are retained. Ambiguous family identity or licence terms are quarantined rather than guessed.
- New or changed fonts pass the same licence, provenance, metadata, binary-integrity, malware/supply-chain and cross-platform validation gates as the initial release. Failed batches never replace the last known-good catalogue.
- Approved catalogue changes and font assets are packaged into the next ordinary Brightdesk update. The update is signed and versioned with the rest of Brightdesk, includes customer-visible licence notices and a change manifest, and installs atomically with rollback to the previous known-good font pack if validation or installation fails.
- The installed products continue to browse, preview, edit and export fonts offline. No product makes live requests to font publishers, Google, Microsoft or third-party font services. The update pipeline retrieves sources during Brightdesk's controlled build/release process, not while customers are using the products.
- The update process is free: no subscription, paid font tier, account, activation, telemetry or separate font service. A customer receives the expanded collection through the normal Brightdesk update they already choose to install.
- The source inventory and release manifest report added, updated, unchanged, deduplicated, quarantined and removed entries, including reasons and before/after counts. Existing documents retain their chosen family names; removals or substitutions require an explicit compatibility decision and must not silently change document appearance.

The first post-0.1.0 collection refresh is part of the next eligible Brightdesk update. The source-check cadence, signing, staged rollout and rollback behavior must be implemented and tested before this automatic-growth promise is enabled in a production release.

## Important current state

The checked-in `catalogue/fonts.json` remains a five-family seed; it is not the completed collection. The dedicated 0.1.0 release importer is wired for the pinned Google Fonts snapshot (at least 1,900 eligible families after exclusions), Microsoft Cascadia Code and Microsoft Skeena Indigenous. The broader SIL Global, supplemental Noto CJK, Selawik (excluded until its official archive digest and desktop binaries are independently verified), independent-foundry and specialist-font streams are separate later expansion work; they must not be counted as part of the 0.1.0 Google/Microsoft profile.

On 8 December 2026, the public Brightdesk-Assets run #47988802198 checked out PR #6 code baseline `46a1bae54a5f079b648c3b945918d52ea65727d9`; its combined Common Libraries and Fonts validation step completed successfully on GitHub-hosted Ubuntu. The subsequent changes in this review updated documentation only, not importers, tests or workflows. The latest private Fonts quality run after those documentation commits (#47989467435) failed before any job step executed. That run provides no test evidence, and no cause is inferred. The external validation result is for the preceding code baseline; the newest PR head has not been externally revalidated in the evidence reviewed here.

Neither result proves that the complete 0.1.0 package, actual accepted family/face/file counts, package size, generated manifest or uploaded package artifact has been produced. These remain unverified until the release build and generated-package verification pass on an exact head. The 0.1.0 PR remains draft and unmerged. Full worldwide source coverage, all-ten-product picker/resource integration, customer licence notices, signed update delivery, and Windows/macOS/Linux installation, offline and rendering acceptance remain unfinished. The overall Fonts programme is therefore incomplete.
