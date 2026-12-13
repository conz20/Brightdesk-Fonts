# Microsoft Aptos font intake — pending source archive and EULA review

**Record date:** 14 December 2026  
**Status:** Pending. This is an inventory record only, not licence approval or font admission.

## What has been supplied

The user supplied a list describing `Microsoft Aptos Fonts.zip`, said to contain 28 TrueType font files and one EULA document. The listed archive metadata is 2,979,784 compressed bytes and 5,891,777 uncompressed bytes across 29 entries.

The family counts from the supplied filenames are:

| Family | Listed faces |
| --- | ---: |
| Aptos | 12 |
| Aptos Display | 4 |
| Aptos Mono | 4 |
| Aptos Narrow | 4 |
| Aptos Serif | 4 |
| **Total** | **28** |

The 12 Aptos faces are Regular, Black, Black Italic, Bold, Bold Italic, ExtraBold, ExtraBold Italic, Italic, Light, Light Italic, SemiBold and SemiBold Italic. Each other family has Regular, Bold, Bold Italic and Italic.

**Count correction:** an earlier conversational summary called Aptos 14 files. That was incorrect. Recounting the supplied filename list gives 12 Aptos faces and 28 font files overall.

## What is not yet verified

The archive itself has not been attached to the repository intake workflow. The actual TTF bytes and the RTF EULA are therefore not available for inspection. The file names, sizes and archive totals in `sources/microsoft-aptos-pending.json` are transcribed from the user's message and must not be treated as independently verified.

No claim is made about the EULA's redistribution, application-embedding, modification, installation or document-embedding permissions. Do not add Aptos binaries to `catalogue/fonts.json`, generated packages, product repositories, installers or customer-facing font pickers as a bundled/available font until the original EULA has been read and the exact intended distribution rights are documented.

## Intended Brightdesk treatment

- Keep the Aptos family names available in the local-system-font compatibility matrix. On a device where Aptos is already installed, Brightdesk may discover and use that local installation under the applicable system-font and user licence conditions; this does not authorise copying it to another device.
- Retain the complete original EULA with the intake record if the terms require notice retention. Do not replace it with a summary or convert it into another licence.
- Inspect all 28 TTF files individually: internal family/full/PostScript names, style, weight, axes, script coverage, OpenType layout tables, OS/2 embedding flags and SHA-256.
- Admit only faces and files whose exact licence evidence supports the specific Brightdesk use. If redistribution or application embedding is not permitted, leave the binaries out and retain local installed-font compatibility only.
- Preserve Microsoft's original names and notices. Do not rebrand, rename, subset or modify the fonts without explicit permission.

## Next action

Attach the original `Microsoft Aptos Fonts.zip` to the conversation. After the archive is available, compare all 29 entries with this inventory, inspect the actual EULA and binary metadata, then update the catalogue only for uses the licence clearly permits.

The machine-readable inventory is `sources/microsoft-aptos-pending.json`. It is deliberately separate from the approved font catalogue.
