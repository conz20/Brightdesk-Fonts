# Brightdesk Fonts — font admission and distribution review

This document contains the detailed rights and source-review procedure for adding fonts to Brightdesk. It is intentionally separate from the repository README.

## Required source and permission evidence

For each font family and each file, record:

1. Original font publisher, source URL and retrieval date.
2. Exact font file names, face identifiers, version and SHA-256 checksums.
3. Full licence text, SPDX identifier where available, author and copyright statements.
4. Whether redistribution, embedding, subsetting, modification and offline packaging are explicitly permitted.
5. Reserved-font-name rules, attribution requirements and other restrictions.
6. Brightdesk product use, destination paths and provenance records.

Store the exact reviewed licence text under `licenses/`. A font being free to download does not prove that Brightdesk may redistribute, embed, modify or rebrand it. Do not package or publish a font unless its source and required permissions are verified.

## Validation and admission

The catalogue verifier checks required metadata, source URLs, exact non-empty licence text files, explicit redistribution and embedding permission, safe paths, supported formats, checksums and face/axis consistency. These automated checks do not replace human review or prove that a publisher's terms are authentic.

Keep unapproved font files out of product repositories and installers. Recheck the source, licence, file integrity and intended product use whenever a font version or file changes.
