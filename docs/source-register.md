# Brightdesk Fonts: source register

**Purpose:** Record the source channels Brightdesk will evaluate for its shared offline font collection. A source being listed here is not blanket permission to bundle every font it publishes.

## Approved acquisition principles

- Prefer the original publisher, foundry or maintainer repository over mirrors.
- Pin every source to an immutable commit, release or version and record the retrieval date.
- Review the exact licence and font files for each family and face.
- Bundle only when both redistribution and application embedding are explicitly permitted.
- Preserve the exact family, face, author and copyright names. Brightdesk collection labels never rename typefaces.
- Record the exact licence text, SPDX identifier where available, reserved font names, modification conditions, checksums and glyph/axis evidence.
- Do not use a package registry, font CDN, mirror or search result as a substitute for the rights holder's licence.

## Source channels

## Completeness rule: keep expanding the collection

The source names below are starting points, not a closed list. Continue discovering free and open font families from legitimate sources worldwide, including additional Microsoft-created open projects, independent designers, foundries, universities, public institutions, national and regional language programmes, cultural and linguistic communities, public-domain archives and other original rights holders. Add every family that is not already represented when its exact font files and licence permit Brightdesk to redistribute and embed it in commercial desktop software.

Do not stop when the current named sources have been exhausted. Keep a resumable source-discovery register with the source URL, rights holder, licence, candidate families, review status and reason for acceptance or rejection. If a family exists but is missing from the master catalogue, bring it through the same evidence and validation process. If it is not legally bundleable, retain its compatibility/provenance record and seek an eligible alternative; never copy it without permission.

The collection has no arbitrary maximum size. More distinct, useful, rights-cleared families are preferred, while exact duplicate binaries are stored once and genuinely different typefaces remain separate.

**Missing-family rule:** If a real font family exists and is not yet in `catalogue/fonts.json`, add it to the intake queue even when it was not in the original seed list. Identify the original rights holder and exact current release, retrieve the complete licence and all available faces, check whether the family is already represented under another source/name, then import it if redistribution and application embedding are permitted. If the exact font cannot be obtained or its rights cannot be verified, record that specific blocker and keep looking for an authorised source or a genuinely distinct eligible alternative. Never invent a font, fabricate a download, or silently substitute a different family.


### Google Fonts

**Primary catalogue source:** [google/fonts](https://github.com/google/fonts).

**Intake target:** at least 1,900 distinct, licence-approved Google Fonts families from the pinned snapshot, then expand beyond Google Fonts. Count unique typeface families only; never count files, styles, weights, aliases or source mirrors as additional families. If the same family appears in another source, retain one canonical family record and preserve the additional provenance. Exact binary duplicates are identified by SHA-256; visually similar but independently authored typefaces remain separate families and may be linked as substitutes/alternatives. See [deduplication and compatibility policy](deduplication-and-compatibility-policy.md).

Use the official family directories, their `METADATA.pb`, original font binaries and per-family licence files. Google documents that the repository contains family metadata, font files and licence files. Most families use SIL Open Font License 1.1; legacy families may use Apache 2.0 or Ubuntu Font License 1.0. Review each family independently, including Reserved Font Name terms and the actual `OS/2 fsType` embedding flags.

Google Fonts' current contributor guide says new submissions are expected to be wholly licensed under OFL 1.1. That policy does not erase the licences on older repository families. Do not treat the whole repository as one licence.

Useful references:
- [Google Fonts repository guide](https://googlefonts.github.io/gf-guide/googlefonts.html)
- [Licence-file requirements](https://googlefonts.github.io/gf-guide/license-file)
- [Metadata reference](https://googlefonts.github.io/gf-guide/metadata.html)
- [Embedding and font-file requirements](https://googlefonts.github.io/gf-guide/requirements.html)

### Microsoft Typography and Office fonts

**Compatibility sources:** [Microsoft Windows font lists](https://learn.microsoft.com/en-us/typography/fonts/windows_11_font_list), [Office cloud fonts](https://support.microsoft.com/en-us/office/fonts/cloud-fonts-in-office), and the [Microsoft font redistribution FAQ](https://learn.microsoft.com/en-us/typography/fonts/font-faq).

Keep exact family and face compatibility data, discover fonts installed locally through DirectWrite/CoreText/Fontconfig, and test document embedding flags separately. The standard Windows font licence generally does not permit redistribution or application embedding. Do not extract, copy, convert, mirror or package proprietary Microsoft fonts. A family enters the bundled library only after Brightdesk obtains written extended rights from the rights holder. Document embedding is not application embedding.

### Microsoft-created open-source font families

Microsoft fonts are included in this project in two ways: proprietary Windows/Office families are recognised when installed locally, and Microsoft-created open-source font projects are separately evaluated for lawful bundling in the master catalogue.

**Bundle candidates with a published OFL 1.1 licence:**

- **Selawik** — Microsoft's open-source Segoe UI replacement. Its official repository is pinned in `vendor/microsoft-selawik` at `89362e84731d1f5777fa078fd4d5ebbd339e4378` and includes its exact OFL 1.1 text with Reserved Font Name **Selawik**. The pinned tree contains UFO/Glyphs source projects, not prebuilt TTF/OTF files. Treat it as a source-build candidate, not as a bundled font yet. A reproducible, toolchain-pinned build must generate the font files, retain the original licence, verify family names/axes/glyph coverage/checksums, and test the known kerning and hinting gaps before catalogue approval. Source: [Microsoft/Selawik](https://github.com/microsoft/Selawik); [exact licence](https://github.com/microsoft/Selawik/blob/master/LICENSE.txt).
- **Cascadia Code** — Microsoft's coding typeface. Its official repository publishes the SIL OFL 1.1 licence with the Reserved Font Name **Cascadia Code**. The official source is now pinned in `vendor/microsoft-cascadia-code` at release 2407.24 commit `56bcca3f2c1e4cb19458954f0e2bb4635960df91`. The pinned source contains `sources/vtt_data/CascadiaCode_VTT.ttf` and `CascadiaCodeItalic_VTT.ttf`; these are intake candidates, not yet approved catalogue assets. The manifest `sources/microsoft-open-fonts.json` records the source revision, licence and Code/Mono/Powerline release variants that still need binary-level review. The importer must verify actual internal family names, axes, styles, glyph coverage, checksums and duplicate hashes before adding them. Source: [Microsoft/cascadia-code](https://github.com/microsoft/cascadia-code); [exact licence](https://github.com/microsoft/cascadia-code/blob/main/LICENSE).

These are **Microsoft-created open-source font projects**, not the proprietary Segoe UI, Aptos, Calibri or other Windows/Office binaries. Their OFL licences permit bundling with software when the full conditions and notices are followed. Each release still needs exact binary, family, face, script, checksum and licence verification before entering the approved catalogue. References: [Microsoft's Selawik font information](https://learn.microsoft.com/en-us/typography/font-list/selawik) and [Cascadia Code documentation](https://learn.microsoft.com/en-us/windows/terminal/cascadia-code).

**Symbols candidate — rights check pending:** Microsoft's [open-source fonts repository](https://github.com/microsoft/fonts) identifies Symbols as an icon-font fallback for Segoe UI Symbol and Segoe MDL2 Assets. The repository tree inspected for this intake did not expose a dedicated font licence file alongside the font binaries. Keep Symbols in the research register only until the exact rights holder's redistribution and application-embedding terms are obtained and verified. Do not infer permission from the repository description alone. Discovery commit: `01812f2d29372171b8622a43e4d961d9a814a88e`.

The proprietary Microsoft system and Office inventories remain in the compatibility list. Detect them locally and show them in the same font picker when present, but do not copy their binaries into Brightdesk without written extended rights. Microsoft's Windows font FAQ expressly distinguishes permitted document embedding from application embedding and generally prohibits redistribution of Windows font files.

### SIL International and language-community type projects

Evaluate original SIL International and language-community projects for broad script support, including families such as Andika, Charis SIL, Doulos SIL, Gentium Plus and Scheherazade New where the exact current release and licence permit Brightdesk's use. These are candidates for review, not blanket approvals. Check the family repository's own licence, source files, language coverage and Reserved Font Name clauses.

### Open-source foundries and independent designers

Evaluate original projects and releases from independent type foundries and open-font communities, including The League of Moveable Type, Velvetyne, Collletttivo, Fontshare / Indian Type Foundry and other independent designers. Each family must have a discoverable rights holder and an explicit licence that permits commercial software redistribution and application embedding. “Free”, “open source”, “personal use” and “free for commercial use” are not sufficient descriptions by themselves.

### Other legitimate global sources

Accept suitable fonts from universities, public institutions, national language programmes, cultural and linguistic communities, public-domain collections, and other independent foundries worldwide when the original rights holder and complete rights chain can be verified. Verify public-domain status in the relevant jurisdictions rather than assuming that an old design means a modern digital font file is public domain.

### Commercial foundries and rights-cleared fonts

Maintain a separate rights register for paid or commercial fonts. A desktop-user licence, webfont licence, document embedding permission or one-seat licence is not enough. Require written permission that covers Brightdesk's distribution of the font in its installers, application embedding, offline use, all ten products and the intended customer base.

### Fontsource and other package registries

Fontsource and similar registries may be useful as packaging or discovery conveniences, but they are not the original rights holder and do not replace the original family licence. Resolve each package back to its upstream family, exact source version and licence before importing it. Do not add runtime network fetching or a third-party font API to Brightdesk.

## Explicit exclusions

- No Adobe Fonts, Creative Cloud, Adobe services, SDKs, APIs or runtime dependencies.
- No copying or redistribution of Microsoft proprietary binaries without extended written rights.
- No fonts with unknown, ambiguous, personal-use-only, non-commercial-only or incompatible licences.
- No font downloads from third-party services at runtime. The complete approved collection must be available offline.

## Current intake status

| Source channel | Intended role | Intake status |
|---|---|---|
| Google Fonts | Large open-font catalogue and multilingual families | Inter 4.1, Roboto, Open Sans, IBM Plex Sans and Playfair Display are imported from pinned snapshot `06bfe0d62a98375cb09c942fa18e68bd32cff057` on the open PR, with per-family OFL text and checksums; full eligible catalogue intake remains outstanding |
| Microsoft Typography / Office | Microsoft-created open fonts plus exact-name compatibility and local system discovery | Cascadia Code 2407.24 and Selawik source repositories are now pinned as submodules; Cascadia variable TTF files are queued for binary-level import validation, Selawik requires a reproducible source build; Symbols rights pending; proprietary Windows/Office binaries remain local-only unless extended rights are obtained |
| SIL International / language communities | Script coverage and specialist families | Candidate source channel; individual family review outstanding |
| Independent open foundries | Display, handwriting, text, serif, mono and specialist families | Candidate source channel; individual family review outstanding |
| Commercial foundries | Families with written extended redistribution rights | Rights register required; no blanket approval |
| Other global public and community sources | Additional scripts and regional typefaces | Individual provenance and licence review required |

This register is a sourcing plan, not a claim that all families have been acquired or approved. The live catalogue and its verifier remain the authority for which exact binaries Brightdesk may distribute.


**Initial Google Fonts batch:** The four additional families in this batch are unchanged source binaries. All eight TrueType files were inspected at the OpenType table level: each has a valid TrueType signature, an OS/2 fsType value of 0 (installable embedding), and the variable-axis ranges/defaults in the catalogue were read from the actual fvar tables. IBM Plex Sans has Reserved Font Name Plex; Playfair Display has Reserved Font Name Playfair Display. Neither binary family has been modified. This table-level check supplements, and does not replace, the exact OFL licence review.
