# Font-family discovery seeds from the approved Brightdesk brief

This is a research checklist, not an approval catalogue. No family below is approved merely because it appears in this list or has a free download.

The original family names must be preserved in the font catalogue and user interface. Brightdesk may organise families into its own collections, but must not rename or misattribute them.

## Professional and everyday sans serif

Inter; Roboto; Open Sans; Lato; Source Sans 3; Work Sans; Manrope; Figtree; Public Sans; Libre Franklin; Nunito Sans; DM Sans; Montserrat; Poppins; Raleway; Ubuntu; Arimo; Carlito; Selawik.

## Serif and traditional

Playfair Display; Libre Baskerville; Cormorant; Lora; Merriweather; Crimson Pro; Source Serif 4; Literata; Fraunces; Bitter; Roboto Slab; Zilla Slab; Caladea; Tinos.

## Geometric, futuristic and modern display

Space Grotesk; Orbitron; Outfit; Audiowide; Exo 2; Michroma; Oxanium; Rajdhani; Sora; Urbanist; Chakra Petch; Barlow; Archivo.

## Handwriting and calligraphy

Dancing Script; Pacifico; Caveat; Satisfy; Great Vibes; Allura; Sacramento; Kaushan Script; Kalam; Patrick Hand; Indie Flower; Shadows Into Light; Permanent Marker; Caveat Brush.

## Display, bold and decorative

Bebas Neue; Anton; Bungee; Archivo Black; Alfa Slab One; Lilita One; Bowlby One SC; Black Ops One; Abril Fatface; Bungee Shade; Rubik Mono One; Oswald; Staatliches; Ultra; Fredoka.

## Monospaced and coding

JetBrains Mono; Fira Code; Source Code Pro; IBM Plex Mono; Inconsolata; Space Mono; Cousine; Roboto Mono; Ubuntu Mono; Azeret Mono.

## International and specialist script discovery

Include dedicated font projects for Arabic, Hebrew, Devanagari, Bengali, Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam, Sinhala, Thai, Lao, Khmer, Myanmar, Tibetan, Ethiopic, Georgian, Armenian, Cherokee, Japanese, Simplified Chinese, Traditional Chinese, Korean, historic scripts, mathematical symbols and language-community orthographies.

Candidate source families for individual review include Andika, Charis SIL, Doulos SIL, Gentium Plus and Scheherazade New. Their exact current releases, file sets and licences must be checked before any are approved.

## Microsoft compatibility

Keep a separate compatibility inventory for Aptos and its variants, Calibri, Cambria, Arial, Times New Roman, Courier New, Segoe UI, Segoe UI Variable, Bahnschrift, Candara, Corbel, Constantia, Consolas, Georgia, Franklin Gothic Medium, Trebuchet MS, Tahoma, Verdana, Palatino Linotype, Garamond, Rockwell, Cascadia Code and Cascadia Mono.

Recognise these names only when corresponding system fonts are locally installed. Do not copy, convert, mirror or bundle Microsoft proprietary font files without express extended redistribution and application embedding rights. Clearly identify an open substitute rather than pretending it is the original family.

## Additional global candidates (not limited to Google or Microsoft)

The following are additional families and original projects to review. Some may already be present in Google Fonts or the pinned SIL collection; in that case, merge their original designer/foundry provenance and verify that all current styles and faces are already represented rather than importing a duplicate.

- **Independent and open-source foundries:** Source Sans 3, Source Serif 4, Fira Sans, Fira Mono, Literata, Zilla Slab, Spectral, Cooper Hewitt, Libertinus Serif, Libertinus Sans and Libertinus Mono.
- **Arabic and specialist language typography:** Amiri, Harmattan, Scheherazade New, Padauk, Abyssinica SIL, Annapurna SIL, Awami Nastaliq, Lisu Bosa, Nuosu SIL, Tai Heritage Pro, Indigo and BC Sans.
- **Scientific, mathematical and technical:** STIX Two Text, STIX Two Math, Bravura (music notation), and specialist symbol/math families where the licence permits bundling.
- **Multilingual and regional projects:** Yrsa, Rasa, David Libre, Bungee and additional language-community families discovered through SIL Global, public institutions and regional type programmes.
- **Further source channels:** The League of Moveable Type, Velvetyne, Collletttivo, Fontshare / Indian Type Foundry, Open Foundry, V-Fonts, university typography projects, museum/public-institution type projects and original independent designer repositories.

The live machine-readable source and family queue is [`sources/additional-open-font-sources.json`](../sources/additional-open-font-sources.json). It records each source, candidate, provenance target and review status. Continue adding candidates as new legitimate sources are discovered; this list is not a ceiling.

**Important:** These names are research targets, not automatic bundle approvals. For each one, verify the exact original publisher, current release, complete licence, Reserved Font Names, every available face, script coverage, checksum and application redistribution rights. A Google Fonts copy or third-party package does not replace the original rights holder's evidence. If the same family is already represented, do not create a duplicate customer-facing entry; merge the additional provenance and fill any missing styles/faces.

## Additional regional CJK monospace families

The pinned Noto CJK source adds five separate regional monospace variants for review and import: **Noto Sans Mono CJK HK**, **Noto Sans Mono CJK JP**, **Noto Sans Mono CJK KR**, **Noto Sans Mono CJK SC** and **Noto Sans Mono CJK TC**. Keep them distinct because their regional glyph forms and script coverage differ. Preserve their variable axes and the static Regular/Bold variants as separate files where those files provide distinct faces. These are supplemental to the Noto Sans and Noto Serif CJK families already represented in Google Fonts; do not duplicate the latter.

BC Sans is another important additional candidate for Indigenous-language coverage in Canada. Its OFL 1.1 source licence is verified, but the official desktop TTF/OTF archive still needs a pinned checksum and binary inspection before bundling.

## Independent multilingual families beyond Google Fonts

Add and retain the following distinct Sunghyun Sans families from the pinned source: **Sunghyun Sans**, **Sunghyun Sans KR**, **Sunghyun Sans KR Hanja**, **Sunghyun Sans JP** and **Sunghyun Sans Disambiguated**. Each has nine weights from Thin through Black. Keep every weight and each family name; do not collapse the regional or disambiguated variants as visual duplicates.

The upstream project credits Pretendard, Inter, Adobe Source Han Sans and M PLUS 1. Preserve the full OFL 1.1 licence and Reserved Font Name clauses, plus its AUTHORS and CONTRIBUTORS notices. These are derivative families with their own names, not replacements for the upstream families. The current import uses all 45 static OTF face files; the equivalent TTF copies remain a platform fallback source, not additional customer-facing families.

The source manifest and per-file upstream hashes are recorded in [`sources/sunghyun-sans.json`](../sources/sunghyun-sans.json). The list remains open to more legitimate independent designers and foundries.

## Hack

Include the separate **Hack** monospace family with Regular, Italic, Bold and Bold Italic TTF faces. It is not part of the pinned Google Fonts source. Preserve the full composite MIT, Bitstream Vera and DejaVu notices. The Bitstream Vera conditions require renamed modified versions to avoid the reserved words Bitstream and Vera, and prohibit selling the font by itself; bundling within Brightdesk software is permitted by the upstream terms. Keep the original Hack family name and do not discard the underlying attribution.

## Intel One Mono

Include **Intel One Mono** as an independent family. Keep all eight styles (Light, Light Italic, Regular, Italic, Medium, Medium Italic, Bold and Bold Italic) in both original desktop formats: OTF and TTF. These are two binaries per style for one family, not 16 family entries. Keep the exact Intel Reserved Font Name condition and the full OFL licence, authors and contributor notices. The v1.5.0 source adds Braille and additional symbols; use actual glyph/feature inspection to record supported coverage.

## Maple Mono

Include **Maple Mono** with both its upright and italic variable TTF faces. Keep the actual weight axis and original family name. The two files belong to one family. Assess Maple Mono NL, CN, NF and Normal variants separately; retain them only when the exact family metadata and glyph coverage prove they add a distinct face or family, and keep their original notices.

## Additional specialist monospace families

Keep the five Monaspace families as distinct choices: **Monaspace Argon**, **Monaspace Krypton**, **Monaspace Neon**, **Monaspace Radon** and **Monaspace Xenon**. They are separate variable designs, not one generic Monaspace family. Preserve every axis and feature from each real font binary, plus the upstream Reserved Font Names and credits. The first source package pins one variable TTF per family; static, Frozen and Nerd Font variants remain additional review work.

Add the Iosevka family system to the research queue: **Iosevka**, **Iosevka Aile**, **Iosevka Etoile**, **Iosevka Term**, **Iosevka Fixed**, **Iosevka Slab**, **Iosevka Curly** and the published combined variants. Review the exact v34.9.1 TTF packages and identify the real family names and styles within each archive before importing. Preserve distinct designs and static weights, but do not count stylistic-set package variants as new families unless the embedded family metadata confirms a distinct family. The archive assets and checksums are recorded in `sources/additional-open-font-sources.json`.

Atkinson Hyperlegible Mono and Anonymous Pro are already in the pinned Google Fonts collection. Do not create duplicate catalogue entries or separate copies for them.

## Additional global font collections still under review

- **Kurinto Font Folio:** inventory every actual family separately. Prioritise its multilingual and underserved-script coverage, but verify each exact font's rights, all weights/styles, glyph and shaping support, file format and installer size. Do not count a whole folio as one family.
- **Sarasa Gothic:** review the official regional CJK families individually. Preserve genuine SC/TC/JP/KR/HK differences, but compare exact binaries and glyph coverage against Noto CJK first. Add TTC/OTC or 7z support only after the extraction and parser tests are in place.

Both sources are tracked in `sources/additional-open-font-sources.json`. They are research candidates until exact binaries and complete redistribution/application-embedding rights are verified.

## Candidate review fields

For every discovered family record: exact upstream version and source commit; original family, designer and copyright; licence identifier and complete exact licence text; Reserved Font Name clauses; all normal/italic/oblique/static/variable files; weight and width metadata; actual fvar axes; OS/2 fsType; SHA-256 for every binary; language/glyph evidence; rendering tests; redistribution decision; application-embedding decision; document-embedding decision; platform verification; and the final packaging approval.

A family remains research-only until every required gate is supported by evidence.
