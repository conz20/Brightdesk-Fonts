# Brightdesk Fonts: deduplication and compatibility policy

**Applies to:** the shared font catalogue, importers, Type Preview, Design System, all ten Brightdesk products and release packaging.

## Collection target

- Import at least **1,900 distinct Google Fonts families** from the pinned source snapshot when each family passes the exact licence and binary gates.
- Continue beyond Google Fonts with other verified worldwide sources. There is no arbitrary upper ceiling.
- Count distinct approved families, not files, faces, weights, variable instances, aliases or collection memberships.
- Do not claim a family is included until its binaries, metadata, provenance, licence and checksums are present in the verified generated catalogue.

## What counts as a duplicate

### Same family from multiple sources

If Google Fonts and another publisher point to the same underlying typeface family, retain one canonical family record and one approved set of faces. Keep all verified upstream provenance references. Do not create a second family merely because it was discovered through another website or package registry.

Resolve identity using, in order:
1. Font-internal family and typographic family names (OpenType name IDs 1 and 16), PostScript names (ID 6), and full names (ID 4).
2. Rights holder, designer/foundry and copyright notices.
3. Original project/repository identity and release/version.
4. Exact face/style metadata and binary SHA-256.

A name match alone is not sufficient if the internal identities or rights holders conflict. Quarantine uncertain cases for review.

### Exact duplicate files

Identical bytes (same SHA-256) must not be stored twice. The catalogue/verifier must support a shared asset reference before one physical file is referenced by multiple family/face records. Until that support is implemented and tested, the importer must report the duplicate and avoid silently creating a second copy; it must not emit an invalid catalogue.

Different binaries are not exact duplicates even when their glyph outlines look similar.

### Similar designs and functional alternatives

Do not merge separate typefaces because they look similar or perform the same job. That would lose the author's work, family identity, styles, language coverage, metrics and licence conditions.

Instead, store a compatibility relationship such as:
- substituteFor: a Microsoft or other family this font can reasonably replace when the original is unavailable.
- compatibleWith: a family with similar intended role or document metrics.
- alternativeTo: another independently authored family in the same design/usage category.

Every relationship must identify the original family and the substitute explicitly. The UI must label substitutions and must never pretend a substitute is the original typeface.

## Microsoft compatibility

- Maintain an exact-name inventory for Microsoft Windows and Office fonts and their known faces/variants.
- Detect locally installed Microsoft fonts through the operating system's font APIs and use them in place without copying them to Brightdesk's store.
- Do not download or package proprietary Microsoft fonts from Windows, Office, cloud-font endpoints or third-party mirrors.
- Microsoft documentation distinguishes document embedding from application redistribution: standard Windows font rights do not generally allow redistributing the font with an application. Extended rights must be obtained from the actual rights holder before any Microsoft binary is bundled.
- Where the Microsoft font is not installed, suggest a separately licensed substitute and label it clearly.

## Google Fonts and source overlap

- Google Fonts is the first large-scale import source because its official repository provides family-level metadata, binaries and licence files.
- The importer must enumerate every source family in the pinned revision, record accepted and rejected outcomes, and produce a deterministic report.
- Google Fonts families discovered through other sources (for example, a foundry repository or package registry) are not imported again as a second family.
- The source repository's own metadata and licence files remain authoritative; a listing or download from an aggregator is not proof of rights.

## Required release report

The generated manifest must report:
- unique approved family count (target: at least 1,900 Google Fonts families before wider-source expansion);
- unique face count;
- unique binary count and total bytes;
- duplicate family candidates and the canonical record selected;
- exact binary duplicates and SHA-256;
- rejected/quarantined candidates with specific reasons;
- source revision, retrieval date, licence distribution and script coverage summary.

A build below the target fails the Google Fonts intake gate unless a documented upstream change or legal exclusion explains the shortfall. A count of 1,000+ is the minimum historical ambition, not the current implementation target.

## Safety rule

Never trade away font identity or licence compliance to inflate the count. Never count the same family twice to reach the target. The final approved total is evidence-based.
