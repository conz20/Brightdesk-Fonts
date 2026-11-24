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
| Microsoft Typography / Office | Exact-name compatibility and local system discovery | Compatibility requirements documented; no proprietary binaries approved |
| SIL International / language communities | Script coverage and specialist families | Candidate source channel; individual family review outstanding |
| Independent open foundries | Display, handwriting, text, serif, mono and specialist families | Candidate source channel; individual family review outstanding |
| Commercial foundries | Families with written extended redistribution rights | Rights register required; no blanket approval |
| Other global public and community sources | Additional scripts and regional typefaces | Individual provenance and licence review required |

This register is a sourcing plan, not a claim that all families have been acquired or approved. The live catalogue and its verifier remain the authority for which exact binaries Brightdesk may distribute.


**Initial Google Fonts batch:** The four additional families in this batch are unchanged source binaries. All eight TrueType files were inspected at the OpenType table level: each has a valid TrueType signature, an OS/2 fsType value of 0 (installable embedding), and the variable-axis ranges/defaults in the catalogue were read from the actual fvar tables. IBM Plex Sans has Reserved Font Name Plex; Playfair Display has Reserved Font Name Playfair Display. Neither binary family has been modified. This table-level check supplements, and does not replace, the exact OFL licence review.
