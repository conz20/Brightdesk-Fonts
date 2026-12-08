# Brightdesk complete font-library programme

**Purpose:** Build the shared, offline font library and typography foundation for all ten Brightdesk desktop products on Windows, macOS and Linux.

This is an engineering delivery specification. A family listed as a candidate below is not yet approved, downloaded or bundled. The catalogue and its exact licence evidence remain the authority.

## Product scope

The library is shared by exactly these customer products:

- Pages
- Sheets
- Decks
- Notes
- Database
- Forms
- Lists
- Planner
- To Do
- Workspace

Brightdesk-Fonts and Brightdesk-Type-Preview are engineering components, not additional customer products. Do not introduce Outlook, OneDrive, Teams or other products.

## User-visible requirements

- Preserve each font's real family name exactly as supplied by its author. Inter remains Inter; Roboto remains Roboto; Playfair Display remains Playfair Display. Brightdesk may add collection names, tags, descriptions and categories, but must never rename a family.
- Include every available style and weight that the approved source distributes: thin through black where present, regular, italic, oblique, condensed, expanded, display and other genuine family variants.
- Prefer complete variable-font files where supplied, and retain all declared axes and their real ranges/defaults. Support weight, width, optical size, slant, grade and any other axes actually present. Never invent an axis or expose a feature a face does not support.
- Retain real OpenType capabilities when present, including ligatures, small caps, numeral styles, stylistic sets, superscript and subscript.
- Cover international scripts and language subsets. Do not label a family as supporting a script unless the actual font files and metadata support it.
- Provide family browsing, search, category/collection filters, downloaded/not-downloaded status, style/weight selection, variable-axis controls and a local specimen preview. Families may remain visible in the catalogue before their font files are downloaded, but an unavailable face must never be silently substituted or treated as usable.
- **A font update is not usable until its font package has been downloaded and installed locally.** Catalogue metadata may make new families visible before their binaries are present. Show a clear Download action and distinguish Available from Downloaded/Ready; disable selection for unavailable faces until download and integrity verification finish.
- When online, allow users to download an approved font package through Brightdesk's official, controlled product-update channel. Verify its signed manifest, licence metadata, file hashes and compatibility before activating it. Do not fetch font binaries from Google, Microsoft, foundries or third-party CDNs at runtime.
- When offline, previously downloaded fonts remain available. New or not-yet-downloaded fonts remain visible but unavailable until the user reconnects and downloads them.
- **Always recommend downloading the approved font updates in advance** (or using the pre-downloaded full font pack) for the fastest, most reliable experience. Local, already-downloaded fonts should load immediately and work offline; online download time depends on connection and package size, so never promise a fixed one-second download.
- No font marketplace, remote preview, telemetry or document upload. Normal font use after download must have no network dependency.
- Make the same approved library available to all ten products through shared packaging/resource contracts, not ten independently maintained font collections.

## Source and licensing policy

The Google Fonts repository is a major candidate source because it provides family directories containing font files, metadata and per-family licence files. It contains OFL, Apache-2.0 and Ubuntu Font Licence families; the repository itself warns that the licence must be checked for each family. The official repository and metadata guide are the starting points:

- https://github.com/google/fonts
- https://googlefonts.github.io/gf-guide/googlefonts.html
- https://googlefonts.github.io/gf-guide/metadata.html
- https://openfontlicense.org

For every family, capture and review the exact upstream licence file and copyright notice. Do not treat the source repository's general description as a substitute for the individual family licence. Record redistribution, embedding, modification and reserved-name terms separately. Keep the licence text with the font assets and preserve embedded copyright/foundry metadata.

The SIL Open Font Licence permits bundling and redistribution with software subject to its conditions, including retaining the copyright and licence and respecting Reserved Font Names. Apache-2.0 and Ubuntu Font Licence families require their own exact licence handling. A free download is not proof of permission.

Do not copy Microsoft or Adobe proprietary font binaries into Brightdesk. Discover and use fonts already installed locally when permitted by the operating system licence. Keep the original system family and face names. Open alternatives are separate families and must never silently replace an installed requested font.

## Candidate discovery catalogue

The following names are an initial discovery checklist, not a promise that every named family has a current redistributable release. Each one must be matched to its authoritative upstream, exact current files and exact licence before entering the approved catalogue.

### Sans serif and everyday interface
Inter, Roboto, Open Sans, Lato, Source Sans 3, Work Sans, Manrope, Figtree, Public Sans, Libre Franklin, Nunito Sans, DM Sans, Montserrat, Poppins, Raleway, Ubuntu, Arimo, Carlito, Selawik.

### Serif and editorial
Playfair Display, Libre Baskerville, Cormorant, Lora, Merriweather, Crimson Pro, Source Serif 4, Literata, Fraunces, Bitter, Roboto Slab, Zilla Slab, Caladea, Tinos.

### Geometric, futuristic and technical display
Space Grotesk, Orbitron, Outfit, Audiowide, Exo 2, Michroma, Oxanium, Rajdhani, Sora, Urbanist, Chakra Petch, Barlow, Archivo.

### Handwriting and script
Dancing Script, Pacifico, Caveat, Satisfy, Great Vibes, Allura, Sacramento, Kaushan Script, Kalam, Patrick Hand, Indie Flower, Shadows Into Light, Permanent Marker, Caveat Brush.

### Display and decorative
Bebas Neue, Anton, Bungee, Archivo Black, Alfa Slab One, Lilita One, Bowlby One SC, Black Ops One, Abril Fatface, Bungee Shade, Rubik Mono One, Oswald, Staatliches, Ultra, Fredoka.

### Monospaced and coding
JetBrains Mono, Fira Code, Source Code Pro, IBM Plex Mono, Inconsolata, Space Mono, Cousine, Roboto Mono, Ubuntu Mono, Azeret Mono.

Discovery must continue beyond this starter list. The goal is a broad, carefully licensed library, not a hard cap at the names above. Include suitable families from every supported source catalogue, including regional and script-specific typefaces, symbols and specialist families.

## Brightdesk browsing collections

Collections are Brightdesk presentation labels only. They do not alter the real family name or licence identity.

- Sans Serif
- Serif
- Monospace
- Display
- Handwriting
- Condensed
- Variable Fonts
- International Scripts
- Symbols and Specialist
- Microsoft Compatibility

A family may appear in more than one collection. Store categories, tags and script coverage as metadata rather than duplicating its files.

## Shared architecture and packaging

1. Brightdesk-Fonts is the single source of truth for family identity, exact upstream provenance, licence text, approved binary files, checksums, styles, scripts and variable axes.
2. Brightdesk-Type-Preview resolves a concrete local face and prepares preview settings. It must not download fonts or infer unsupported faces.
3. Brightdesk-Design-System owns the shared accessible font picker and typography controls. It consumes the approved local catalogue plus locally discovered operating-system fonts.
4. Each product consumes the same versioned local font resource contract. Product repositories must not maintain divergent copies of the catalogue.
5. Package the common font payload once per installed Brightdesk distribution where the installer architecture permits, and make it available to each product. If individual product installers must be independently usable, include the same approved payload in each relevant installer build. Do not introduce a network dependency or make one product depend on another product being installed.
6. Keep font files separate from application code and keep their individual licence notices accessible in the installed distribution. Generate a human-readable notices index and a machine-readable manifest with source, version, licence and SHA-256.
7. Build-time acquisition is a controlled engineering/release operation from pinned upstream revisions. Customer applications may download only Brightdesk-prepared, signed font-update packages through the official Brightdesk product-update channel; they must never fetch font binaries directly from upstream font sites or third-party CDNs. Downloaded packages are verified and installed locally before use. Release builds and update packages must be reproducible from pinned upstream revisions and reviewed checksums.

## Required metadata for each approved family

- Stable internal catalogue ID and exact family name.
- Original publisher/designer, official source URL, immutable upstream revision or release, and retrieval date.
- Exact SPDX identifier where one exists, full licence text, copyright notice, author, Reserved Font Name information and reviewed permissions.
- Every actual font file, exact filename, format, byte size and SHA-256 checksum.
- Every concrete face: original face/PostScript name, style, weight, italic/oblique flags and all supported axes with exact min/default/max.
- Script and language coverage derived from upstream metadata and verified font character coverage.
- Supported OpenType features only where confirmed from the actual font.
- Collection/category tags and a short factual family description.
- Source status: candidate, reviewed, approved, rejected, superseded. Only approved records may be packaged.

## Delivery gates

### Gate 1 — complete source inventory
Enumerate the selected upstream catalogues and every family, preserving source IDs and family names. Produce a review queue; do not silently discard families because they are not in the starter list.

### Gate 2 — licence review
Read each family's exact licence and record permissions. Exclude restricted, unclear, missing or conflicting licences from bundled assets. Keep excluded families discoverable as local-system-only or unbundled references only when that is useful and not misleading.

### Gate 3 — complete assets and metadata
Acquire all permitted font files, including variable and static styles actually published. Preserve original filenames and metadata. Generate checksums and validate every record. Do not use specimen screenshots or webfont-only files as a substitute for the full desktop font files.

### Gate 4 — catalogue and preview
Populate the catalogue with verified families and connect it to Type Preview. Verify family search, exact names, all faces, weights, axes, scripts, glyph coverage and offline specimen rendering.

### Gate 5 — product integration
Integrate the shared picker and catalogue into Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace. Check editing controls and document-format round trips in each product. Verify local fonts remain available when offline and after restart. The shared catalogue, storage and delivery mechanism must ship with 0.1.0 and remain the same supported system for later releases.

### Gate 6 — font update delivery
The 0.1.0 installers must include the complete approved initial Google and redistributable Microsoft collections, ready to use immediately after installation. New families and updates may appear in the catalogue before their files are present, but must be clearly marked as not installed and unavailable for use. Verify that users can download them through Brightdesk's controlled product-update channel, that signed package metadata, licences and SHA-256 hashes are checked, and that the package is installed locally before use. Previously installed fonts must remain usable offline. Recommend downloading updates in advance for the fastest local use. Exercise the same flow through all ten products and across a future-version update.

### Gate 7 — platform and release verification
Verify font discovery, rendering, packaging, licensing notices, installer size and offline behaviour on Windows, macOS and Linux. Test international shaping and fallback with representative scripts. Test large catalogues for search and picker responsiveness. No release claim until exact-head CI and real platform acceptance pass.

## Acceptance checklist

- [ ] The approved catalogue is populated with a broad source-backed inventory, not a hand-picked handful.
- [ ] Every bundled family has an individually reviewed licence and retained licence notice.
- [ ] Every bundled binary is present, checksum-verified and traceable to an immutable upstream revision.
- [ ] Original family, face and PostScript names are preserved.
- [ ] All published styles, weights, variable axes and supported OpenType features are represented accurately.
- [ ] International script coverage is based on actual font support.
- [ ] The same shared catalogue, local storage and font payload contract is used by all ten products from 0.1.0 onwards.
- [ ] The first-install package includes all approved 0.1.0 Google and redistributable Microsoft fonts, ready to use.
- [ ] New fonts can appear in the catalogue before download but cannot be used until locally installed and verified.
- [ ] Brightdesk-controlled online downloads verify their signed manifest, licence records and SHA-256 hashes before activation.
- [ ] Previously downloaded fonts remain usable offline, and downloading updates in advance is recommended for fastest use.
- [ ] The same download/install path supports future font releases without creating separate product-specific libraries.
- [ ] The font picker, search, filters and preview work offline.
- [ ] Locally installed proprietary Microsoft fonts remain discoverable without being copied into Brightdesk.
- [ ] No Adobe dependency, direct third-party runtime download, remote preview, telemetry or customer-text upload is introduced.
- [ ] Windows, macOS and Linux packaging, rendering and accessibility checks pass.

## Current implementation status

The catalogue schema, verifier, per-file face metadata contract and Design System picker are foundations. The checked-in `catalogue/fonts.json` is a five-family seed catalogue used for fixtures and Type Preview; it is not the completed 0.1.0 collection. The dedicated 0.1.0 release importer is wired for the pinned Google Fonts snapshot (minimum 1,900 eligible Google families after exclusions), Microsoft Cascadia Code and Microsoft Skeena Indigenous. The generated package must still pass the complete exact-head release build, catalogue verification and package-manifest verification before its real family, face, file and byte counts can be claimed.

The public GitHub-hosted Brightdesk-Assets run #47988802198 checked out PR #6 code baseline `46a1bae54a5f079b648c3b945918d52ea65727d9` on 8 December 2026; its combined Common Libraries and Fonts validation step completed successfully on Ubuntu. The commits in this review after that validation are documentation-only and do not change importer code, tests or workflow configuration. The newest private Fonts quality run after those documentation commits (#47989467435) ended before any step executed. It supplies no test evidence; no cause is inferred. The newest PR head has not been externally revalidated in the evidence reviewed here.

The successful external validation step is not proof that the full 0.1.0 package or artifact was generated. Actual accepted family/face/file counts, generated package size and manifest remain unverified. The complete font programme also requires processing deferred sources under item-level rights and binary review, then completing the shared library/picker/resource integration across all ten products, signed Brightdesk-controlled font updates, notices, offline behaviour and Windows/macOS/Linux installation, shaping/rendering and accessibility acceptance. The overall work is complete only when these gates pass; the current PR remains draft and unmerged.
