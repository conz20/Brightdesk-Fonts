# Google Fonts full-catalogue intake

Brightdesk Fonts uses the official Google Fonts Git submodule pinned to the immutable commit declared in \`scripts/import-google-fonts.mjs\`. The source is only read during repository maintenance and CI. Customer applications do not contact Google or any font service.

## Audit the pinned source

The Git submodule path is \`vendor/google-fonts\`. Check the pin before running the importer:

\`\`\`sh
git -C vendor/google-fonts rev-parse HEAD
npm run import:google-fonts:dry-run
\`\`\`

The dry run verifies the checked-out source commit exactly matches the importer pin. It scans the OFL, Apache 2.0 and Ubuntu Font Licence family directories and skips families with missing or inconsistent metadata, licence text, family names or font files. The import workflow requires at least 1,900 complete families to pass; a smaller result is a failure, not a silently reduced collection.

For each candidate, the importer retains original family names and licence notices; inventories each supported TTF/OTF face; calculates SHA-256; reads OS/2 weight and document-embedding flags; reads fvar variable-axis ranges; records GSUB/GPOS features; and derives Unicode coverage from actual cmap glyph mappings. It records the exact upstream revision, family path, author/copyright, licence identifier, Reserved Font Name statements, face metadata and script coverage.

## Generate and verify the offline pack

To create the full generated pack locally:

\`\`\`sh
npm run import:google-fonts
npm run verify:generated
\`\`\`

The generated output is placed under \`generated/google-fonts/\` and is ignored by Git because the complete upstream font binaries are a large build output. It contains the font files, per-family licence notices, a family catalogue, detailed metadata, local CSS and a pinned-source manifest. Do not commit a second copy of the generated pack to the source repository.

The full generation path deletes and recreates only the configured generated output directory beneath the repository. Do not change the path guard or make the output path point outside the repository.

## Legal and technical approval are separate

Google Fonts family directories are not one blanket licence. The importer accepts only a family whose metadata token and exact family-level licence text agree with one of these reviewed licence classes: SIL Open Font License 1.1, Apache License 2.0 or Ubuntu Font Licence 1.0. The complete text is copied into each generated family’s licence folder.

Those licences permit font redistribution and software embedding subject to their conditions. The importer preserves every Reserved Font Name clause and copyright notice, including unquoted names and clauses that list multiple quoted reserved names. Matching families to another pinned upstream requires identical upstream revision and complete licence text; similar family names alone are never sufficient. A font’s OS/2 \`fsType\` flag describes technical embedding restrictions for documents; it does not replace the licence and does not independently grant application redistribution rights. Brightdesk must retain the complete applicable licence notice with every distributed copy.

The generated catalogue is still subject to Brightdesk's legal review and product acceptance. No candidate enters a release simply because an automated import passed.

## Known boundaries and release gates

- The importer supports standalone TrueType and OpenType SFNT files (\`.ttf\` and \`.otf\`). TTC collections and WOFF/WOFF2 need a separately tested parser before inclusion.
- Unicode coverage is derived from the font's cmap glyph mapping, not just Google subset labels. Script-block detection is an inventory aid; language-specific shaping, combining marks, variation selectors and real specimen rendering still need platform acceptance tests.
- The current importer reads GSUB/GPOS feature tags and records the exact variable axes available in each face. A user interface must only expose axes/features actually present in that face.
- Test every script and representative font on Windows, macOS and Linux. Confirm layout and fallback behaviour, especially for Arabic, Indic scripts, Thai, Khmer, Myanmar, CJK, Korean and emoji.
- Microsoft proprietary fonts are compatibility targets only. Discover them locally through platform font services, never copy or repackage their files without express extended rights. Document embedding is separate from application embedding.
- SIL, language-community projects, independent foundries and commercial rights-cleared families remain additional sourcing streams. They must pass their own provenance and licence intake; they are not automatically included by the Google Fonts importer.
- Do not add runtime network font fetching, a font CDN, third-party font API, customer account or subscription requirement.

## Relevant official documentation

- Google Fonts metadata: https://googlefonts.github.io/gf-guide/metadata.html
- Google Fonts repository: https://github.com/google/fonts
- SIL Open Font License: https://openfontlicense.org/open-font-license-official-text/
- Microsoft font redistribution: https://learn.microsoft.com/en-us/typography/fonts/font-faq
