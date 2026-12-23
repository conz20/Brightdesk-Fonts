# Brightdesk Fonts — font admission and distribution review

This document is the detailed source, rights and verification procedure for every font family proposed for Brightdesk.

## Required evidence for each family and file

Record the following before a font can enter the approved catalogue or a customer installer:

1. Original font publisher, official source URL, exact repository commit or release tag, and retrieval date.
2. Exact source file name and relative path, font family and internal binary names, version, face/style, weight, italic/oblique flags, variable axes, script coverage and SHA-256 checksum.
3. Complete original licence text, SPDX identifier where supported, copyright statement, author and contributor credits.
4. Explicit permission for redistribution, application embedding, offline installation, modification and subsetting. Record any permission that is not granted rather than assuming it.
5. Reserved Font Names, attribution requirements, notice-retention requirements and every other licence restriction.
6. Intended Brightdesk product scope, destination path, package manifest entry and the evidence used for the approval decision.

Store the exact reviewed licence text under `licenses/`. Never replace it with a summary, a hyperlink, a truncated header or generated text.

For SIL Open Font Licence 1.1, preserve the source's Reserved Font Name status exactly. Use the SPDX identifier `OFL-1.1-no-RFN` only when the original licence explicitly has no Reserved Font Name and the catalogue contains no reserved names. This source variant may omit the Reserved Font Name condition; the verifier must still validate the complete remaining licence terms. Reject an `OFL-1.1-no-RFN` record if its licence header or catalogue metadata declares a Reserved Font Name. All other OFL 1.1 records retain the complete Reserved Font Name condition check. See the [SPDX OFL 1.1 no-RFN entry](https://spdx.org/licenses/OFL-1.1-no-RFN.html) and the [official OFL guidance on optional Reserved Font Names](https://openfontlicense.org/ofl-reserved-font-names/).

A font being free to download does not prove that Brightdesk may redistribute, embed, modify, subset or rebrand it. A source-code licence does not automatically license font binaries or model/data assets in the repository. Similar family names do not establish binary identity or permission to combine sources.

## Source and binary verification

- Use official publisher repositories or release assets and pin the exact commit or immutable release.
- Verify the publisher, redirect destination, archive integrity, file count and file size before extraction.
- Inspect every supported font binary, not only the first face in a family.
- Confirm internal family names, PostScript/full names, styles, weights, variable axes, Unicode/scripts and OpenType embedding flags.
- Calculate SHA-256 on the exact bytes to be packaged. Recalculate the digest after any copy or transformation.
- Reject symlinked source files, unsafe or cross-platform-invalid paths, unregistered binaries, unsupported formats, duplicate face IDs and checksum mismatches.
- Preserve distinct files and styles. Remove a file only when byte-for-byte SHA-256 identity and source/rights evidence justify it; do not collapse similar typefaces.

## Admission and release review

The catalogue schema and verifier provide machine-checkable controls for metadata, paths, licences, binary hashes and face/axis consistency. Automated checks do not replace human review and do not prove a publisher's terms are authentic or applicable.

A font family is eligible for customer packaging only after its item-level rights evidence and exact binary have been reviewed and approved. Keep uncertain families quarantined or deferred. Record an explicit reason for every deferral or rejection.

Before a font package is accepted for 0.1.0:
- the exact pinned source import must complete;
- every imported family and file must have complete source, licence and face evidence;
- the generated catalogue and package manifest must verify;
- all binary SHA-256 digests and sizes must match;
- all required licence and attribution texts must be present;
- the minimum Google Fonts count must be met after exclusions and all separately imported Microsoft families must be included;
- the repository catalogue verifier and release-critical tests must pass on the exact commit.

A workflow failure at source checkout, test, import, package build or verification means the collection is not release-verified. A workflow that never allocates a runner provides no test evidence.

## Distribution and customer runtime

Keep font files in local packages installed on the customer's device. Do not introduce public font hosting, third-party CDN links, streaming, or direct Google/Microsoft/foundry fetches from customer applications.

Future font updates must travel through the official Brightdesk-controlled product-update channel and must verify the signed package manifest, source/licence notices and SHA-256 digests before activation. A generated CI artifact is not a signed release or proof of customer-installer approval.

## Customer downloads (owner direction, 18 December 2026)

This section replaces any earlier statement in this repository's documents that limits customers to the Brightdesk product-update channel.

Once online, customers may download an approved font from its official source, but only when they ask for that font. Each address is pinned to an exact upstream commit, and the size, SHA-256 and full licence are checked before the font can be used. This applies only to families that passed the rights review above. Aptos and other proprietary Microsoft fonts are never downloaded or supplied; Brightdesk links to the publisher and recognises installed copies.
