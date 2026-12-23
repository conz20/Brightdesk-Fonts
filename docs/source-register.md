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

- **Selawik** — Microsoft's open-source Segoe UI replacement, designed by Aaron Bell. Its official repository is pinned in `vendor/microsoft-selawik` at `89362e84731d1f5777fa078fd4d5ebbd339e4378` and includes the exact SIL OFL 1.1 licence with Reserved Font Name **Selawik**. The official 1.01 release also provides the five desktop TTF files (Light 300, Semilight 350, Regular 400, Semibold 600 and Bold 700). Its 530,652-byte release archive is pinned by asset ID `1109590` and SHA-256 `3f62c51e05e3b5a1e6241cf92a371f0be2ea1183aa87b30718bbd40832a8d423`; the digest is independently corroborated by the Homebrew Cask and FreeBSD ports distinfo records. The archive still needs to be downloaded from Microsoft's official GitHub release and checked against that exact size/digest, then every TTF's internal names, weights, glyph coverage and embedding flags must pass before bundling. Preserve the licence, copyright, trademark and reserved name; test the known kerning and hinting gaps before catalogue approval. Source: [Microsoft/Selawik](https://github.com/microsoft/Selawik); [Microsoft's font specification](https://learn.microsoft.com/en-us/typography/font-list/selawik); [exact licence](https://github.com/microsoft/Selawik/blob/master/LICENSE.txt).
- **Cascadia Code** — Microsoft's coding typeface. Its official repository publishes the SIL OFL 1.1 licence with the Reserved Font Name **Cascadia Code**. The official source is now pinned in `vendor/microsoft-cascadia-code` at release 2407.24 commit `56bcca3f2c1e4cb19458954f0e2bb4635960df91`. The pinned source contains `sources/vtt_data/CascadiaCode_VTT.ttf` and `CascadiaCodeItalic_VTT.ttf`; these are intake candidates, not yet approved catalogue assets. The manifest `sources/microsoft-open-fonts.json` records the source revision, licence and Code/Mono/Powerline release variants that still need binary-level review. The importer must verify actual internal family names, axes, styles, glyph coverage, checksums and duplicate hashes before adding them. Source: [Microsoft/cascadia-code](https://github.com/microsoft/cascadia-code); [exact licence](https://github.com/microsoft/cascadia-code/blob/main/LICENSE).

These are **Microsoft-created open-source font projects**, not the proprietary Segoe UI, Aptos, Calibri or other Windows/Office binaries. Their OFL licences permit bundling with software when the full conditions and notices are followed. Each release still needs exact binary, family, face, script, checksum and licence verification before entering the approved catalogue. References: [Microsoft's Selawik font information](https://learn.microsoft.com/en-us/typography/font-list/selawik) and [Cascadia Code documentation](https://learn.microsoft.com/en-us/windows/terminal/cascadia-code).

**Symbols candidate — rights check pending:** Microsoft's [open-source fonts repository](https://github.com/microsoft/fonts) identifies Symbols as an icon-font fallback for Segoe UI Symbol and Segoe MDL2 Assets. The repository tree inspected for this intake did not expose a dedicated font licence file alongside the font binaries. Keep Symbols in the research register only until the exact rights holder's redistribution and application-embedding terms are obtained and verified. Do not infer permission from the repository description alone. Discovery commit: `01812f2d29372171b8622a43e4d961d9a814a88e`.

The proprietary Microsoft system and Office inventories remain in the compatibility list. Detect them locally and show them in the same font picker when present, but do not copy their binaries into Brightdesk without written extended rights. Microsoft's Windows font FAQ expressly distinguishes permitted document embedding from application embedding and generally prohibits redistribution of Windows font files.

### Microsoft Skeena Indigenous — open-source Microsoft language typeface

**Pinned upstream:** [Microsoft/Skeena-Indigenous-Typeface](https://github.com/microsoft/Skeena-Indigenous-Typeface), official release v1.04, pinned to commit `7d6ea003cd729cc1c54441d2c0406b587dee32da`.

Skeena Indigenous is a Microsoft-created typeface project designed to support Indigenous North American language orthographies. Its source documentation describes a set of 12 static TrueType faces and two variable TrueType faces (upright and italic), with extensive language coverage documented by the project. The official release archive `fonts.zip` is pinned by asset ID `286457400`, size `2,221,878` bytes and SHA-256 `42277a7d18624931bad2e207cc383d55fd3edd34cc2e95ae52b2f462c20ce2a6`.

The exact source `LICENSE` states © 2020 & 2024 Microsoft Corporation and reserves the font name **Skeena** under SIL OFL 1.1. Preserve the complete licence and Reserved Font Name. Keep the exact family name; do not rename the typeface. The importer verifies the official archive hash, ZIP paths/CRC, all 14 TTF faces, internal family names, copyright metadata, styles/weights, variable axes, actual cmap and OpenType feature metadata, and embedding flags. It is part of the primary Microsoft intake alongside Cascadia Code. Binary validation and CI are still pending.

Implementation: `scripts/import-microsoft-skeena.mjs`; source evidence: `sources/microsoft-skeena.json`; tests: `test/microsoft-skeena-import.test.mjs`.

### SIL Global and language-community type projects

SIL's official font programme is a valuable worldwide source for Latin, Cyrillic, Greek and specialist language support. Its current v7.000 release pages state that the packages contain font files and documentation and that the font software may be used, modified and redistributed under the SIL Open Font License 1.1. The current package releases are pinned by exact GitHub release asset ID, byte size and SHA-256 digest in `sources/sil-open-fonts.json`.

| Family | Pinned release | Exact package SHA-256 | Intake note |
|---|---|---|---|
| Andika | 7.000 | `88ba6ea41ef4a8e5214b090df8fa2983be1babe4843efaa99cdb6078b0e2c070` | Newer release supersedes the Google Fonts Andika 6.101 snapshot |
| Charis | 7.000 | `e3237b1303c5d31af8f59b1d1914886c5e873b77c71390e4742fb3bc1c187666` | Current family name replaces the older Google Fonts Charis SIL 6.101 snapshot |
| Doulos SIL | 7.000 | `3d63296575f1f834f785f4a9426a9da6bc3b9083fcc304a5490704f4398bf639` | Additional SIL family not present in the pinned Google Fonts source |
| Gentium | 7.000 | `313e64963ba27851356060a725d36ce01680e5c5c63f46e4b40f15741c043e21` | Current family replaces older Gentium Plus 6.200 snapshot |
| Gentium Book | 7.000 | `fa4e35bcea62dd68befabf4bb7c2765aacd2691f51ec8ae008f5f913ef49f419` | Current family replaces older Gentium Book Plus 6.200 snapshot |

The importer must download only the pinned official release archives, verify both archive size and SHA-256 before extraction, reject unsafe ZIP paths and verify the exact `OFL.txt` shipped inside each archive. It must inspect every font binary's internal family name, style, weight, axes, glyph coverage and embedding flags; keep all distinct current weights/styles; and deduplicate only exact binary matches. The old Google Fonts releases are superseded by the latest SIL v7 family packages and must not be presented as duplicate customer-facing families once the current SIL package passes validation. If a SIL current binary fails, retain the prior catalogue entry until the replacement is fully validated.

Useful official references: [SIL font catalogue](https://software.sil.org/fonts/), [Andika downloads and licence](https://software.sil.org/andika/download/), [Charis downloads and licence](https://software.sil.org/charis/download/), [Doulos SIL](https://software.sil.org/doulos/), [Gentium downloads and licence](https://software.sil.org/gentium/download/) and [SIL font developer licence/build notes](https://software.sil.org/charis/developer/). Current release-package evidence and SHA-256 values are tracked in `sources/sil-open-fonts.json`; these remain intake candidates until the archive importer verifies the actual embedded files.


### SIL Global maintained font collection (broader multilingual snapshot)

**Pinned source:** [silnrsi/fonts](https://github.com/silnrsi/fonts), revision `1d947c300c1936956c9443fb8b44713defda239d`, recorded in `sources/sil-library.json` and checked out as `vendor/sil-font-library`.

The pinned tree contains 97 family directories with desktop TTF/OTF files. Initial tree checks found 68 with a family manifest, 94 with a family-local `OFL.txt`, and 65 with all three (desktop binaries, manifest and OFL text). That 65 is an intake pool, not a blanket approval. The build importer also requires the matching `basefiles/*_base.json` record to mark the family `distributable: true`, `license: OFL` and `status: current`. Each exact family licence must classify as OFL 1.1; each TTF/OTF must pass internal OpenType, embedding, checksum, script and Unicode inspection.

Only manifest-declared desktop TTF/OTF files are imported. Web-only WOFF/WOFF2 files are not copied. The importer retains different weights/styles, stores byte-identical binaries once by SHA-256, and merges distinct faces into a same-named existing OFL family where rights are compatible. Incompatible or incomplete families are recorded with a skip reason for further review. No remote SIL font service is used by Brightdesk.

The pinned snapshot includes families supporting many writing systems beyond mainstream Latin fonts—for example Abyssinica SIL, Akatab, Alkalami, Andika Six, Annapurna SIL, Awami Nastaliq, Busra, Dai Banna SIL, Harmattan, Kay Pho Du, Lisu Bosa, Mingzat, Nuosu SIL, Padauk, Scheherazade New and Tai Heritage Pro. Each family still passes the per-folder checks before shipping.
### Expanded global discovery register (active workstream)

The machine-readable queue at [`sources/additional-open-font-sources.json`](../sources/additional-open-font-sources.json) records original publishers, candidate families, rights-review status and the next evidence required. It deliberately includes sources beyond Google and Microsoft.

Current candidates include Source Sans 3 and Source Serif 4 (Adobe's independently open-source font projects only; no Adobe application/service dependency), Fira Sans (Mozilla), Literata (TypeTogether), Amiri (Aliftype), Harmattan and Padauk (SIL Global), Indigo (Tiro Typeworks), BC Sans (British Columbia public-sector language support), STIX Two (scientific publishing), Bravura (music notation), Cooper Hewitt (museum/design), Libertinus, Zilla Slab, Spectral, David Libre, Bungee, Yrsa and Rasa. Some families may also appear in Google Fonts or the pinned SIL collection: preserve one canonical family entry and merge provenance rather than creating duplicates.

These are research candidates, not pre-approved assets. The exact current release, all family faces, complete licence and rights holder must be checked individually. For families already present in Google Fonts, the queue is a prompt to improve provenance and confirm completeness, not a reason to import a second copy. Fontshare is included as a discovery source only; its free-use terms must not be mistaken for permission to redistribute font binaries inside Brightdesk installers.

The queue is intentionally extendable. Continue adding original sources and families discovered through foundries, universities, public institutions, national language programmes, cultural and linguistic communities, public-domain archives and independent designers. Do not stop after processing the current candidates.

### Noto CJK and regional monospace families

**Pinned supplemental source:** [notofonts/noto-cjk](https://github.com/notofonts/noto-cjk), official release tag `Sans2.004`, pinned to tag commit `523d033d6cb47f4a80c58a35753646f5c3608a78`.

The pinned source contains five variable TTF mono variants for Japanese, Korean, Simplified Chinese, Traditional Chinese (Taiwan) and Traditional Chinese (Hong Kong). The upstream Noto Sans CJK documentation describes these language-specific variable fonts and their half-width mono variants. The exact SIL OFL 1.1 text is at the source root `LICENSE`; the importer retains the complete licence and reads the exact copyright/Reserved Font Name data from each font's OpenType name table.

The five source files are listed individually in `sources/noto-cjk.json` and imported through `scripts/import-noto-cjk.mjs`. This source is supplemental to, not a replacement for, Google Fonts: the Google snapshot already includes many Noto Sans and Noto Serif CJK language families, so those existing families must be merged by canonical identity and not duplicated. The regional CJK mono families are separate additions when their exact binary metadata confirms the family identity.

The source tree also has separate static regular/bold OTFs for all five regional mono variants. Keep these available for platform fallback and rendering evaluation; the current importer prioritises the complete variable TTF per region and will not discard different static binaries merely because they belong to the same family. TTC/OTC collections remain out of the desktop pack until collection parsing and packaging are separately tested.

### Sunghyun Sans — independent multilingual font project

**Pinned upstream:** [anaclumos/sunghyun-sans](https://github.com/anaclumos/sunghyun-sans), immutable commit `068baca3972cc211f3e606cd2cfca3ec60bba982`, release line v1.1.0.

The project publishes five distinct family names: **Sunghyun Sans**, **Sunghyun Sans KR**, **Sunghyun Sans KR Hanja**, **Sunghyun Sans JP** and **Sunghyun Sans Disambiguated**. Each family has nine static weights: Thin, ExtraLight, Light, Regular, Medium, SemiBold, Bold, ExtraBold and Black. The pinned source manifest records all 45 exact OTF paths, upstream Git blob SHA-1 values and byte sizes. The importer independently calculates SHA-256 from each downloaded binary and checks the internal family name and embedded weight.

The current desktop intake uses the 45 OTF files, one file per weight. The repository also publishes TTF versions, but those are alternate-format copies of the same family/weight set and are not duplicated in this first pack. The collection retains the complete upstream `LICENSE`, `AUTHORS.txt` and `CONTRIBUTORS.txt` notices. The licence is SIL OFL 1.1 and includes Reserved Font Names for Pretendard, Source, Inter and M PLUS 1. Those names and copyright credits must remain intact; the five Sunghyun Sans family names must remain exact.

The project describes its typefaces as based on Pretendard, Inter, Adobe Source Han Sans and M PLUS 1. Keep that provenance visible and do not present these as those upstream families or use their reserved names. The import adds only the standalone licensed font binaries and notices; it does not add Adobe applications, services, SDKs, APIs or runtime dependencies. Individual binary/face checks and the CI run still need to pass before release approval.

The source manifest is `sources/sunghyun-sans.json`; implementation is `scripts/import-sunghyun-sans.mjs`; the import runs as part of the shared offline catalogue build.

### Public-institution fonts and Indigenous-language coverage

**BC Sans** is an additional public-sector font project maintained by the Government of British Columbia. Its pinned official repository contains `packages/bc-sans/LICENSE_OFL.txt`, which provides SIL OFL 1.1, and identifies six styles: Light, Light Italic, Regular, Italic, Bold and Bold Italic. It is a modified Noto Sans family with additional Indigenous language support. The exact current source was inspected at commit `66fe4ec39a97943e57b3f1beff9bd684761b3e13`.

The GitHub npm package snapshot contains WOFF/WOFF2 files, not desktop TTF/OTF. The upstream README links a separate print archive which claims to include TTF/OTF. Keep BC Sans in the rights-verified, desktop-binaries-pending queue until that exact official print archive is acquired, independently hashed, unpacked safely and every face is inspected. Do not bundle the WOFF package as though its desktop intake has passed.

### Intel One Mono — Intel and Frere-Jones Type

**Pinned upstream:** [intel/intel-one-mono](https://github.com/intel/intel-one-mono), official release V1.5.0 (4 November 2026), pinned commit `40cd758a4a4f0178ef22d1f98837734325c4ab07`.

Intel One Mono is a separate family not present in the pinned Google Fonts snapshot. The official release provides both desktop OTF and TTF archives. Each format contains eight styles: Light, Light Italic, Regular, Italic, Medium, Medium Italic, Bold and Bold Italic. The two formats are preserved as alternate binaries for the same eight face identities, not counted as separate families.

Both archives are pinned with GitHub asset IDs, byte sizes and SHA-256 values in `sources/intel-one-mono.json`. The importer verifies the archive hashes, ZIP contents, exact family names, all eight style/weight pairs in each format, internal copyright, and OS/2 embedding flags. It retains the full SIL OFL 1.1 licence and Reserved Font Name **Intel**, plus `AUTHORS.txt` (Intel Corp. and Frere-Jones Type) and `CONTRIBUTORS.txt`.

The V1.5.0 release adds Braille and additional symbol coverage. The importer records the actual glyph and OpenType feature data from the binaries; support is not inferred from the release description alone. This is an independent-source addition to the main Google and Microsoft collections.

Implementation: `scripts/import-intel-one-mono.mjs`; tests: `test/intel-one-mono-import.test.mjs`.

### Hack — independent programming typeface

**Pinned upstream:** [source-foundry/Hack](https://github.com/source-foundry/Hack), pinned commit `a737c121cabb337fdfe655d8c7304729f351e30f`.

Hack is not in the pinned Google Fonts snapshot, so it is an additional family. The official source contains four desktop TTF faces: Regular, Italic, Bold and Bold Italic. Each exact file is pinned with Git blob SHA-1 and byte size in `sources/hack.json`; the importer computes SHA-256 and inspects actual internal family/style/weight names, copyright, glyph coverage and embedding flags.

**Licence note:** Hack has a composite notice, not a blanket OFL. Its project work is under MIT; it also preserves the Bitstream Vera License for underlying font components and identifies a DejaVu public-domain contribution. The full original `LICENSE.md` is retained. The Bitstream Vera terms permit distribution with a larger software package, prohibit selling the font by itself, and require modified versions to avoid the reserved words **Bitstream** and **Vera** in the font name. Brightdesk must retain these conditions and must not rename the original Hack family.

Implementation: `scripts/import-hack.mjs`; tests: `test/hack-import.test.mjs`. The four-face import is wired into the shared offline pack; binary/CI validation is still pending.

### Maple Mono — independent variable monospace family

**Pinned upstream:** [subframe7536/maple-font](https://github.com/subframe7536/maple-font), v7.9, pinned commit `4d847729cbfc5b5d8cbae5795fd2348c70112648`.

The pinned source contains an upright and an italic variable TTF for the **Maple Mono** family. Both exact files are pinned by Git blob SHA-1 and byte size in `sources/maple-mono.json`; the importer calculates SHA-256 and verifies internal names, italic metadata, the actual weight axis, copyright and embedding flags. They are one family with two faces, not two family records.

The original SIL OFL 1.1 notice is retained at `licenses/maple-mono/OFL.txt`. Maple Mono NL, CN, NF and Normal variants are not silently mixed into this import: each must be assessed against the exact internal family name, file overlap and licence before it becomes an additional variant or family.

Implementation: `scripts/import-maple-mono.mjs`; tests: `test/maple-mono-import.test.mjs`.

### Monaspace — GitHub Next variable monospace family

**Pinned upstream:** [githubnext/monaspace](https://github.com/githubnext/monaspace), official v1.400 release, pinned commit `f31794b6e9e65698a062262e2f826f679dcb7070`.

The project publishes five distinct variable families: **Monaspace Argon**, **Monaspace Krypton**, **Monaspace Neon**, **Monaspace Radon** and **Monaspace Xenon**. The initial desktop intake uses one variable TTF per family and retains every axis/feature read from the binary. Exact source Git blob IDs and file sizes are pinned in `sources/monaspace.json`; the importer also calculates SHA-256 and checks internal family names, copyright, embedding flags and the actual variable axes.

The full SIL OFL 1.1 licence and its Reserved Font Names are retained, including the parent name Monaspace and the subfamily names Argon, Neon, Xenon, Radon and Krypton. Original contributor notices are preserved. Static, Frozen and Nerd Font distributions are separate builds/variants and remain subject to separate review; the current intake does not claim they are already included.

Implementation: `scripts/import-monaspace.mjs`, with tests in `test/monaspace-import.test.mjs`. It is wired into the same offline pack as the Google, Microsoft-open, SIL and other approved sources. Binary validation and CI are still pending; no imported-family count is claimed yet.

### Iosevka — independent type family and companion variants

**Rights and release evidence:** [be5invis/Iosevka](https://github.com/be5invis/Iosevka), v34.9.1 release published 24 October 2026. The root `LICENSE.md` identifies the copyright holder as Renzhi Li (Belleve Invis) and includes SIL OFL 1.1. The official GitHub release publishes TTF archives with asset IDs, exact byte sizes and SHA-256 digests. Fourteen official TTF package archives are recorded in `sources/iosevka.json` and `sources/additional-open-font-sources.json`, including Iosevka, Aile, Etoile, Term, Fixed, Slab and Curly variants.

The release assets total approximately 2.21 GB of compressed downloads. The importer is implemented and the archive/face tests are in place, but this large set is staged separately pending a complete CI run, extracted package-size measurement and review of the impact on the 0.1.0 offline installers. Do not silently remove these families; retain the pinned source and keep the full intake resumable. The importer verifies each complete ZIP hash, inspects the archive safely, enumerates every TTF family/face, preserves real static styles and weights, and compares exact SHA-256 files across package variants. Packages for stylistic-set variants must not inflate family counts or create duplicate customer-facing families where they simply provide alternate glyph designs. Add only genuine distinct families and all of their useful faces. TTC support is not assumed by this TTF workflow.

**Full offline build command:** use `npm run import:full-font-library` to add all pinned Iosevka TTF package faces to the same generated master catalogue. `npm run import:full-font-library:dry-run` performs the source and binary checks without publishing generated files. The smaller `npm run import:google-fonts` command imports the Google/Microsoft/SIL/Noto/Sunghyun/Monaspace core but deliberately leaves the 2.21 GB Iosevka source packages out. This separation is for build and installer-size control only; it does not remove the Iosevka records or narrow the source register. The full command is the complete source intake path. Do not use runtime downloads in customer products.

### Existing Google Fonts entries discovered in separate upstream projects

**Atkinson Hyperlegible Mono** and **Anonymous Pro** already exist in the pinned Google Fonts snapshot. They must come through the main Google Fonts importer, not be added again as separate source families. For Atkinson Hyperlegible Mono, the pinned Google entry includes both upright and italic variable TTF files and its family-level OFL. The original project credits the Braille Institute and states that the Mono design is a newly drawn family inspired by Atkinson Hyperlegible; preserve that provenance when metadata is present.

### Kurinto Font Folio — multilingual collection

**Official collection:** [kurinto.com](https://kurinto.com/).

Add Kurinto to the worldwide discovery programme, especially for writing systems that are less well served by the major font catalogues. Treat the folio as a collection of separate typefaces, not a single font family. For every individual typeface, record the exact family name, designer/rights holder, source release, complete licence, Reserved Font Names, every TTF/OTF face, variable axes, script coverage, SHA-256 and redistribution/application-embedding decision.

The collection has been added to `sources/additional-open-font-sources.json` as an active research stream. The exact current family inventory, font-by-font licence evidence and package size still need checking before any binaries are imported. Do not assume that every file in one folio has the same licence or that the full download should be included in the standard 0.1.0 installer without measuring the impact.

### Sarasa Gothic — regional CJK families

**Official upstream:** [be5invis/Sarasa-Gothic](https://github.com/be5invis/Sarasa-Gothic), release v1.0.43 identified for review.

Review the regional CJK family variants and preserve each genuine family/face that adds distinct glyph forms or script support. Compare exact files with the pinned Google Noto Sans CJK families, the supplemental Noto Sans Mono CJK families and other CJK families before importing. Related ancestry is not by itself a reason to remove a genuinely different face.

The release archive format and complete licence chain need to be verified. If the current release uses TTC/OTC collections, add tested collection parsing before import; if it uses 7z archives, add a safe, pinned archive extraction path first. Do not pretend these files are covered by the existing ZIP/TTC handling until that work is implemented and tested. The current status is research-only, not bundled.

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
| Microsoft Typography / Office | Microsoft-created open fonts plus exact-name compatibility and local system discovery | Cascadia Code importer is wired into the combined catalogue build using pinned source and OFL evidence; exact binary validation and full build are awaiting CI. Selawik 1.01 is bundled: the official release archive matched its pinned size (530,652 bytes) and SHA-256 (3f62c51e…a423), and `scripts/bundle-selawik.mjs` checks both, the licence and every font before adding Light, Regular, Semibold and Bold. Semilight is left out because its file says weight 300, the same as Light. Symbols rights remain pending; proprietary Windows/Office binaries remain local-only unless extended rights are obtained |
| SIL Global / language communities | Script coverage and specialist families | Five official v7.000 release packages are pinned with asset IDs, byte sizes and SHA-256 digests. An archive-safe importer checks ZIP integrity, exact OFL text, internal OpenType metadata and embedding flags; it is wired into the combined build, but the actual package import still awaits a successful full source audit and CI run |
| Independent open foundries | Display, handwriting, text, serif, mono and specialist families | Candidate source channel; individual family review outstanding |
| Commercial foundries | Families with written extended redistribution rights | Rights register required; no blanket approval |
| Other global public and community sources | Additional scripts and regional typefaces | Individual provenance and licence review required |

This register is a sourcing plan, not a claim that all families have been acquired or approved. The live catalogue and its verifier remain the authority for which exact binaries Brightdesk may distribute.


**Initial Google Fonts batch:** The four additional families in this batch are unchanged source binaries. All eight TrueType files were inspected at the OpenType table level: each has a valid TrueType signature, an OS/2 fsType value of 0 (installable embedding), and the variable-axis ranges/defaults in the catalogue were read from the actual fvar tables. IBM Plex Sans has Reserved Font Name Plex; Playfair Display has Reserved Font Name Playfair Display. Neither binary family has been modified. This table-level check supplements, and does not replace, the exact OFL licence review.


## Source verification additions — 24 November 2026

Google Fonts and Microsoft remain the two primary intake programmes. The additional projects below expand coverage; they do not replace those priorities, and discovery status is not bundle approval.

### Microsoft: ADLaM Display provenance

The official [Microsoft ADLaM Display project](https://github.com/microsoft/ADLaM-Display) is an important Microsoft-created font for the Adlam writing system. Its original repository is pinned at `879176243e9f7161a8aefdab8c36a4a7318ebe15`. The family is already present in the pinned Google Fonts snapshot as `ofl/adlamdisplay`; use one canonical family record and merge the Microsoft origin, attribution and release provenance. Do not add a second binary copy. Cascadia Code and Skeena remain in the existing Microsoft importer work. Selawik is bundled (see above). Proprietary Windows and Office font binaries remain local-only unless written extended rights are obtained.

### Publisher provenance and duplicate reconciliation

The latest pinned-tree comparison found that these projects already have canonical family entries in Google Fonts:

- GitHub's **Mona Sans** and **Hubot Sans**.
- Vercel's **Geist Sans**, **Geist Mono**, **Geist Pixel** and **Geist Serif**.
- Microsoft-origin **ADLaM Display**.
- **STIX Two Text** and **STIX Two Math** from the STIX Fonts Project.

Keep each family once. Merge the original creator, publisher and project provenance into the existing Google record, retain the Google source's exact licence and binary evidence, and do not copy duplicate files. The Geist Serif variable file was confirmed byte-for-byte identical at the Git blob level between the Vercel source and Google snapshot.

### New candidate: Mona Sans Mono

The official [GitHub Mona Sans project](https://github.com/github/mona-sans) is pinned at `4bc6ba8b354c36b4fb66d32cd67b4c1f2beb0a06`. Its repository contains four variable Mona Sans Mono TTF source variants. No matching `ofl/monasansmono` directory was found in the pinned Google Fonts tree.

This is a candidate, not an approved asset. The upstream root contains both `LICENSE` and `OFL.txt`, each stating OFL 1.1 but with differing Reserved Font Name headers. The exact notice applying to each Mono file must be resolved first. The machine-readable source register records each exact path, byte size and Git blob SHA-1. Those SHA-1 values are not Brightdesk's final file hashes; the importer must calculate SHA-256 and inspect every file's actual family name, axes, glyph map, features and embedding flags.

### New candidates: LXGW WenKai Lite

The official [LXGW WenKai Lite repository](https://github.com/lxgw/LxgwWenKai-Lite) is pinned at `f87f49eb22d8c87d48982c2a19414e21a0b3ce0b`. It contains two distinct desktop-font candidates: **LXGW WenKai Lite** and **LXGW WenKai Mono Lite**, each with Light, Regular and Medium TTF files.

The exact upstream `OFL.txt` states SIL OFL 1.1 and includes an additional permission about reserved names, as well as Klee Project attribution. Preserve the complete text and credits. The six TTFs total approximately 86 MB before packaging. They remain outside the approved catalogue until their internal family/face names, checksum, scripts, glyph coverage, shaping behaviour and embedding flags are inspected and the installed-size impact is measured.

### New candidate: OpenDyslexic

The [official OpenDyslexic website](https://opendyslexic.org/) says the newest release uses SIL OFL and links the project's source to [its Forgejo repository](https://forge.hackers.town/antijingoist/opendyslexic). The project has moved away from its archived GitHub repository.

Keep **OpenDyslexic** and the separately mentioned **OpenDyslexic Mono** in the candidate queue. Do not obtain binaries from archived GitHub copies, Fontsource, CDNs or third-party mirrors. Pin the current official Forgejo revision, retrieve the exact current licence and font files from the rights holder, and validate every face before import.

The machine-readable queue `sources/additional-open-font-sources.json` records all new source pins, exact candidate files and current review blockers. None of these additions is marked approved or release-ready.

### ArtCraft v0.41.1 font snapshot (Archivo and Geist Mono)

Two font files were copied from the immutable `storytold/artcraft` tag `artcraft-v0.41.1` (commit `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`). The font family copyright holders and their complete SIL Open Font License 1.1 text are retained. This is a source location, not a claim that ArtCraft owns either typeface.

- **Archivo** — `artcraft-native/assets/fonts/Archivo-Variable.ttf`; original copyright: The Archivo Project Authors; version 2.001; variable `wght` and `wdth` axes; cmap coverage identified for Latin and Greek; `OS/2 fsType=0`; SHA-256 `0e094a7d3c7c4c25cf1310c4b30014f1dae9332220b1c2c88f4fa996f0b05053`.
- **Geist Mono** — `artcraft-native/assets/fonts/GeistMono-Variable.ttf`; original copyright: The Geist Project Authors; version 1.701; variable `wght` axis; cmap coverage identified for Latin, Greek and Cyrillic; `OS/2 fsType=0`; SHA-256 `d00e590b8eb3a59acc329b2d044fd143ae935090b7da33199ebee27cc7de8196`.

Each family has its exact source-provided OFL 1.1 text under `licenses/`. Neither family licence declares a specific Reserved Font Name. The binaries are preserved unchanged. See [the intake evidence](artcraft-font-intake-2026-12-14.md) for source paths, attribution and checksums. Catalogue admission does not alone approve a release; the exact commit's verifier, tests and release checks remain mandatory.


### Carter One — Google Fonts pinned snapshot

Carter One is also bundled by ArtCraft as a Three.js typeface JSON, but Brightdesk uses the original font binary from the already-pinned official Google Fonts snapshot rather than importing that generated JSON representation.

- Source: `google/fonts` revision `06bfe0d62a98375cb09c942fa18e68bd32cff057`, family `ofl/carterone`; upstream build source `googlefonts/carterone` commit `7055fdb03b89cff87481cd41dfee324ab89b5a7d`.
- Binary: `CarterOne.ttf`, 66,532 bytes; SHA-256 `9267b32e571924b5977a3bfb068726603a1eecf2af8dadbc4262e943b53959c8`.
- Copyright: Vernon Adams, 2011. Style Regular, weight 400; Latin coverage; `OS/2 fsType=0`.
- Licence: SIL Open Font License 1.1. The exact source text is stored as `licenses/carter-one-OFL.txt`.
- Reserved Font Names: `Carter` and `Carter One`. The original, unmodified face is kept under the exact family name. Do not rename or modify this binary while using either reserved name; any future modified font would require a name change in accordance with the OFL.
- The original font is bundled in software under OFL conditions; the binary is not sold as a standalone font. This catalogue entry does not approve a customer release by itself.
