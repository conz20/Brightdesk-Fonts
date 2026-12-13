# Microsoft Aptos font intake — inspected local-font compatibility

**Review date:** 14 December 2026  
**Status:** Binary inspection complete. Aptos is approved for local-installed-font recognition only; it is **not approved for redistribution, application bundling, installer inclusion or document font embedding**.

## Archive verification

The uploaded `Microsoft Aptos Fonts.zip` was opened and its ZIP integrity check passed. It contains 29 entries: 28 TrueType files and `Microsoft Aptos Fonts EULA.rtf`. The archive's compressed size is 2,979,784 bytes and the sum of all uncompressed entries is 5,891,777 bytes, matching the supplied inventory.

- Archive SHA-256: `6528fd120e719a9f985e94214eca6887d1653b88456916a792a630b02e95b025`
- EULA size: 65,713 bytes
- EULA SHA-256: `afe1eaf4b8a0efa142eb82c9156b4004b350e54a42c7b17a12ca8058f1f299cc`
- All 28 TTF files were parsed using fontTools 4.63.0. SHA-256 was calculated for every font and OpenType name, weight, italic and OS/2 embedding fields were inspected.
- All 28 files report `OS/2 fsType=8`, the Restricted License Embedding flag. None is a variable font in this archive.

The machine-readable record is [`sources/microsoft-aptos-local-fonts.json`](../sources/microsoft-aptos-local-fonts.json). It holds each original file name, byte length, SHA-256, full name, PostScript name, style and weight. No TTF binary has been copied into Brightdesk-Fonts.

## Family mapping

| Brightdesk family entry | Files | Faces |
| --- | ---: | --- |
| Aptos | 12 | Regular, Light, Light Italic, SemiBold, SemiBold Italic, Bold, Bold Italic, ExtraBold, ExtraBold Italic, Black, Black Italic and Italic |
| Aptos Display | 4 | Regular, Bold, Bold Italic, Italic |
| Aptos Mono | 4 | Regular, Bold, Bold Italic, Italic |
| Aptos Narrow | 4 | Regular, Bold, Bold Italic, Italic |
| Aptos Serif | 4 | Regular, Bold, Bold Italic, Italic |
| **Total** | **28** | **5 families** |

The grouping follows the actual OpenType family/subfamily metadata, not just a filename guess. The original family and face names are preserved.

## EULA review and Brightdesk decision

The included document is titled **Microsoft Software License Terms — Microsoft Aptos Fonts** (author metadata: Si Daniels; created/revised 29 May 2024).

The terms that determine Brightdesk's handling are:

- Section 1(a), Installation and Use, permits installation and use of any number of copies of the software on the user's devices.
- Section 1(b), **No Distribution Rights**, says the agreement does not grant a licence to distribute or sublicense all or part of the software to a third party.
- Section 3 also restricts publishing the software for others to copy and transferring the software or agreement to a third party.
- The font binaries' `fsType=8` flag independently reports Restricted License Embedding.

For Brightdesk, the safe implementation is therefore:

1. Never include these Aptos TTF files in the shared font catalogue's distributable assets, a Brightdesk application, installer, downloadable font package or updater payload.
2. Never embed these TTF files in DOCX or other exported documents. A document may retain an Aptos family/face reference, but the receiving computer must supply its own licensed installation.
3. Let the Windows DirectWrite, macOS Core Text or Linux Fontconfig system-font collector expose Aptos only when the user already has the font installed locally. Keep the exact OS-reported family and face names.
4. Do not copy, extract, relocate or install the supplied TTF files as part of Brightdesk. The user may manage their own licensed font installation outside Brightdesk.
5. If Aptos is missing, show the normal missing-font/fallback state. Do not offer a Brightdesk download for it and do not silently pretend a substitute is Aptos.

This records the terms present in the supplied EULA and the inspected OpenType flags; it is not a legal opinion about rights outside that text.

## Connection to the shared font system

Aptos belongs in the Microsoft local-system compatibility register, not the approved redistributable catalogue. The shared picker can select its installed faces once Type Preview receives those records from the native OS discovery adapter. It must not report Aptos as a Brightdesk-downloaded or Brightdesk-installed package.

Google Fonts and ArtCraft's separately licensed fonts remain in the shared redistributable catalogue subject to their per-family licences. Aptos does not inherit their permissions.
