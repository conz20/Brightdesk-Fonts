# Microsoft font compatibility and local font support

**Status:** compatibility requirements and reference inventory. This document does not approve, bundle, copy, convert or redistribute Microsoft font files.

## Goal

Brightdesk should support the Microsoft typography users already have on their computers and preserve the appearance of Microsoft Office documents as closely as the available font and licence allow. This is a compatibility goal, not a requirement to ship Microsoft's proprietary font binaries.

The implementation must work offline, without Microsoft 365 sign-in, cloud-font downloads, subscriptions, remote font APIs or a font-preview service.

## Microsoft reference inventories

Use these official Microsoft inventories as the source of truth and re-check them when updating compatibility data:

- [Windows 11 font list](https://learn.microsoft.com/en-us/typography/fonts/windows_11_font_list) — families and faces supplied with Windows 11. Windows versions and optional language features can change what is installed.
- [Office cloud fonts](https://support.microsoft.com/en-us/office/fonts/cloud-fonts-in-office) — fonts available to supported Microsoft 365 / Office versions. The list includes families that are not necessarily installed on every computer, and Microsoft says cloud fonts require internet access and Microsoft 365 eligibility.
- [Microsoft font redistribution FAQ](https://learn.microsoft.com/en-us/typography/fonts/font-faq) — permitted use and important restrictions.
- [Microsoft font embedding guidance](https://learn.microsoft.com/en-us/windows/win32/gdi/embedded-fonts) — document embedding is different from embedding fonts inside an application.

The Windows list and Office cloud list are separate inventories. Do not assume that a font in one is installed on every platform or included in the other.

## Aptos archive review — 14 December 2026

The supplied `Microsoft Aptos Fonts.zip` was inspected in full and has its own [Aptos local-font compatibility record](microsoft-aptos-font-compatibility-2026-12-14.md). It contains 28 TTF files across five families: Aptos (12 faces), Aptos Display (4), Aptos Mono (4), Aptos Narrow (4) and Aptos Serif (4).

The supplied Microsoft Aptos EULA says the user may install and use copies on their own devices, but Section 1(b) expressly grants **no right to distribute or sublicense** any part of the fonts to a third party. Every inspected TTF also reports `OS/2 fsType=8` (Restricted License Embedding). Brightdesk therefore treats Aptos as a local-installed compatibility font only: no font binaries in Brightdesk bundles, installers, font packages or embedded exports. Brightdesk may select an Aptos family/face only when the operating system reports that face installed locally.

The per-file archive SHA-256 and OpenType metadata are recorded in [`sources/microsoft-aptos-local-fonts.json`](../sources/microsoft-aptos-local-fonts.json). Those records are for inspection and local-font recognition; they are not a downloadable font catalogue.

## Compatibility coverage

The font picker, document importer/exporter and preview engine should recognise Microsoft family names, styles and variable faces when those fonts are installed locally.

The first compatibility test set must include (where present on the host):

### Core Office and document families

- Aptos, Aptos Display, Aptos Narrow, Aptos Mono, Aptos Serif
- Calibri, Calibri Light
- Cambria, Cambria Math
- Arial, Arial Black, Arial Narrow, Arial Nova
- Times New Roman
- Courier New
- Segoe UI, Segoe UI Variable
- Bahnschrift
- Candara, Corbel, Constantia, Consolas
- Georgia, Georgia Pro
- Franklin Gothic Medium
- Trebuchet MS, Tahoma, Verdana
- Palatino Linotype, Garamond, Rockwell, Book Antiqua where installed

### Microsoft interface, symbol and code families

- Segoe UI, Segoe UI Variable
- Segoe Fluent Icons, Segoe MDL2 Assets
- Segoe UI Emoji, Segoe UI Symbol, Segoe UI Historic
- Cascadia Code, Cascadia Mono
- Consolas, Lucida Console

Icon and emoji fonts must be handled as symbol resources, not treated as ordinary text faces. Their glyph coverage and fallback need separate tests.

### International and script-specific families

The compatibility matrix must include Windows-supplied families for scripts and locales, including (where installed): Microsoft YaHei, Microsoft JhengHei, SimSun, NSimSun, MingLiU, PMingLiU, Meiryo, Yu Gothic / Yu Mincho, MS Gothic / MS Mincho, Malgun Gothic, Batang, Gulim, Nirmala UI, Nirmala Text, Myanmar Text, Ebrima, Gadugi, Leelawadee UI, Tunga, Khmer UI and relevant supplemental script fonts.

This is a test inventory, not a promise that every family is installed on every Windows edition or language configuration. Discover actual installed fonts on each machine rather than assuming availability from the operating system name alone.

## Required runtime behaviour

1. Enumerate installed fonts using the platform's native font APIs (DirectWrite on Windows, CoreText on macOS, and Fontconfig on Linux).
2. Keep family names and PostScript names exactly as reported by the operating system. Do not translate or localise font family names.
3. Detect face style, weight, width, optical-size and other OpenType variation axes where available. Do not infer variable axes from a family name.
4. Check actual glyph coverage for the text/script being rendered. A family name or language label is not proof of complete glyph coverage.
5. Use an explicit, deterministic fallback chain per script and text role. Report when the requested face is unavailable or a substitute is being used.
6. Never silently substitute a metrically different font when preserving document layout. Expose the substitution and let the document engine measure and reflow text.
7. Keep locally installed Microsoft fonts available to Brightdesk for local rendering. Do not copy them into Brightdesk's repository, installer, application bundle, web assets, generated font service or another machine.
8. For document export, inspect the font's embedding permissions and obey the relevant OpenType embedding flags and licence. Document embedding is not application embedding.
9. Keep the catalogue and preview useful offline. Do not fetch missing Microsoft fonts, Office cloud fonts, or font binaries from the network.

## Open alternatives for Office document compatibility

Where the requested Microsoft font is not installed, Brightdesk may offer a clearly labelled open substitute, subject to the substitute's own licence and verified metrics:

| Requested Microsoft family | Candidate open substitute | Compatibility note |
|---|---|---|
| Calibri | Carlito | Designed for metric compatibility; verify metrics and line breaks in Brightdesk's own document engine |
| Cambria | Caladea | Designed for metric compatibility; verify metrics and line breaks |
| Arial | Liberation Sans | Metric-compatible family; verify actual face coverage and metrics |
| Times New Roman | Liberation Serif | Metric-compatible family; verify actual face coverage and metrics |
| Courier New | Liberation Mono | Metric-compatible family; verify actual face coverage and metrics |

These are fallback options, not replacements that should override an installed requested font. Do not claim pixel-identical rendering without tests against representative documents.

Aptos, Segoe UI, Segoe UI Variable, Bahnschrift, Cascadia Code and other Microsoft-specific families do not receive a guessed substitute. Choose an openly licensed alternative only after visual, metric, script-coverage and licence review.

## Relationship to the supplied reference repositories

### `storytold/craft-fonts`

Useful ideas to evaluate:
- Keep font assets separate from application source.
- Pin upstream source revisions and verify SHA-256 checksums.
- Store exact per-family licence text and attribution.
- Keep default, opt-in and platform-specific font sets separate.
- Test script coverage, outlines, variable axes and vertical writing explicitly.
- Use optional build inputs so a project can still build without an optional font set.

Brightdesk must independently review every font and licence. The repository's README identifies Adobe-authored Source Sans 3 and Source Serif 4 in its Latin catalogue; Brightdesk will not adopt those families. No third-party code, font files, licences or manifests are copied automatically.

### `storytold/font-preview-service`

Useful ideas to evaluate:
- Content-addressed font storage and checksum verification.
- Explicit face/instance identifiers.
- Bounded codepoint subsets and precomputed specimen subsets.
- Cache limits, request limits and defensive resource controls.

The service is a network server that synchronises large font generations, serves font/licence files over HTTP and creates WOFF2 subsets on demand. That architecture is **not** adopted: Brightdesk is offline-first and must not depend on a hosted preview service, cloud storage, remote font fetching or network font APIs. Any required preview/subsetting functionality must run locally within Brightdesk's desktop process or local libraries, with no listening server.

## Licence and asset policy

- Windows-supplied fonts generally may be used by applications on the licensed Windows installation, but Microsoft says the font files themselves may not be redistributed, converted or embedded in applications without extended rights.
- Microsoft distinguishes document embedding from application/device embedding. Brightdesk must inspect the font's embedding flags and the applicable licence before embedding a face into a document.
- Office cloud fonts are not a source of permission for Brightdesk to download, mirror or bundle their files.
- A font being visible in a font menu, available to a Microsoft 365 subscriber, downloadable, or described as free does not establish redistribution or application-embedding rights.
- Only independently verified, explicitly approved font assets may enter `catalogue/fonts.json` and `assets/fonts/`. Keep the Microsoft compatibility inventory separate from the approved redistributable asset catalogue.

## Acceptance tests to add

- Enumerate installed fonts on Windows, macOS and Linux without network access.
- Confirm Microsoft family names are discoverable when installed and absent when not installed.
- Test face selection for regular, italic, bold, bold italic, semilight, condensed, variable and named instances where available.
- Test `wght`, `wdth`, `opsz` and other axes from actual font metadata, not hard-coded assumptions.
- Verify script-specific glyph coverage and fallback across Latin, Greek, Cyrillic, Arabic, Hebrew, Devanagari, Thai, Hangul, Japanese, Simplified/Traditional Chinese and symbol/emoji text.
- Test Office document import and export with common Microsoft font names, including layout/reflow checks and embedding-permission enforcement.
- Confirm missing Microsoft fonts never trigger a network request or automatic download.
- Confirm preview specimens and face selection continue to work in airplane mode.
