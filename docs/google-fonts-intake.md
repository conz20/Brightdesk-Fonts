# Google Fonts full-catalogue intake

This is a developer-side research and acquisition workflow for Brightdesk-Fonts. It is not part of any customer application and has no network access at runtime.

## Source snapshot

Use the official Google Fonts repository, not a third-party mirror:

- Repository: https://github.com/google/fonts
- Upstream metadata reference: https://googlefonts.github.io/gf-guide/metadata.html
- Required immutable source revision: record the full 40-character commit SHA.
- Retrieval date: record the actual date the snapshot was fetched.

Clone or download the snapshot outside the Brightdesk customer applications. Keep the complete source snapshot available to the importer so it can calculate reproducible checksums. Never point the importer at a moving branch such as \`main\`.

## Run the inventory

From the Brightdesk-Fonts repository root:

\`\`\`sh
node scripts/inventory-google-fonts.mjs \\
  --source /absolute/path/to/google/fonts \\
  --revision FULL_40_CHARACTER_COMMIT_SHA \\
  --retrieved-at YYYY-MM-DD \\
  --out catalogue/google-fonts-candidates.json
\`\`\`

The tool scans the upstream \`ofl/\`, \`apache/\` and \`ufl/\` family directories. For each family it reads the original \`METADATA.pb\`, family-level licence text and original font files. It calculates SHA-256 checksums and inspects TrueType/OpenType SFNT tables, including:

- OS/2 weight class and \`fsType\` embedding flags.
- fvar variable-axis tags and exact min/default/max values.
- name-table family and typographic-family identity.

It compares file metadata with the binary evidence where both are available. Missing or inconsistent files, names, axes, weights, licence metadata or embedding flags are recorded as blockers.

## Approval boundary

**An inventory entry is not an approved font.** Every discovered family starts with redistribution, application embedding, document embedding, glyph coverage, platform rendering and packaging approvals set to false. A technically installable OS/2 embedding flag is not a licence and does not grant Brightdesk redistribution or application-embedding rights.

A human review must inspect the exact upstream licence text, its conditions, copyright notice and Reserved Font Name clauses. Review must explicitly determine whether the font may be bundled inside Brightdesk's free desktop software and whether any proposed modification is allowed. A document's ability to embed a font is a separate question from the right to bundle that font inside an application.

Do not copy an inventory candidate to \`catalogue/fonts.json\` or \`assets/fonts/\` until the source, licence, file checksums, exact family name, face data and redistribution/application embedding permissions have been independently reviewed and recorded. Keep unsupported or uncertain candidates in the research inventory, not the release catalogue.

## Known limitations and next validation gates

- This tool only inventories source files present in the pinned local clone. It does not fetch, alter, subset, convert or package files.
- The current inspector handles standalone TTF and OTF SFNT files. Collections (TTC), webfont binaries (WOFF/WOFF2), CFF-in-WOFF and other formats need a separately tested parser before import.
- OS/2 \`fsType\` is only a technical embedding restriction signal. It is not a licence review.
- The Google metadata subset labels are useful discovery metadata, not proof that every glyph for every language is present. Glyph coverage needs cmap/script/shaping validation and language-specific specimen tests.
- Rendering still needs acceptance on Windows, macOS and Linux with the installed application renderer and correct script shaping.
- Source families can mix static instances and variable fonts. The inventory must preserve static faces while reporting only actual fvar axes; it must not invent variable controls for static files.
- Google Fonts is the first large source. SIL International, language-community projects, independent foundries, public institutions and commercial rights-cleared sources remain separate intake streams with individual source and licence reviews.

## Privacy and runtime

The importer is executed only by repository maintainers or CI against a local source snapshot. Customer applications must never scan upstream repositories, send font requests to Google, contact a font CDN, or download fonts at runtime. The installed Brightdesk font resource must remain usable offline.
