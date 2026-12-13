# Third-party font licensing review

**Review date:** 14 December 2026  
**Reviewed source:** `storytold/artcraft`, tag `artcraft-v0.41.1`, pinned commit `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.

This is a source-provenance and licence record. It does not make the upstream product identity, interface, logos or other third-party material part of Brightdesk.

## Variable-font binary verification

The three variable fonts bundled by the source release already exist in Brightdesk-Fonts. I read the binary Git blobs from the pinned source tag and from this repository's `main`; every pair has the same Git blob ID.

| Family | Pinned source path | Brightdesk path | Source and destination Git blob |
|---|---|---|---|
| Archivo | `artcraft-native/assets/fonts/Archivo-Variable.ttf` | `assets/fonts/archivo/Archivo-Variable.ttf` | `cc64253d36665a5ca0d6719cdf1e32b3de453b51` |
| Geist Mono | `artcraft-native/assets/fonts/GeistMono-Variable.ttf` | `assets/fonts/geist-mono/GeistMono-Variable.ttf` | `173867dce0580ea751e4b9c558740d34f20ce549` |
| Inter | `artcraft-native/assets/fonts/Inter-Variable.ttf` | `assets/fonts/inter/Inter[opsz,wght].ttf` | `047c92f6e2212473dc436020afed689527076d44` |

No duplicate font binary was added in this pass: the destination files are already byte-for-byte identical to the source files.

## Exact OFL notices

The source's individual SIL Open Font License 1.1 texts were fetched from the pinned tag and compared with the licence files already present in Brightdesk-Fonts. All three source and destination licence Git blob IDs match:

| Family | Source licence path | Brightdesk licence path | Licence Git blob |
|---|---|---|---|
| Archivo | `artcraft-native/assets/fonts/OFL-Archivo.txt` | `licenses/archivo-OFL.txt` | `8597481ebc941863ab228e79ea4305507cd73cc6` |
| Geist Mono | `artcraft-native/assets/fonts/OFL-GeistMono.txt` | `licenses/geist-mono-OFL.txt` | `61f6f4b7853081236aec6407f2dd3c7170997f84` |
| Inter | `artcraft-native/assets/fonts/OFL-Inter.txt` | `licenses/inter-artcraft-source-OFL.txt` | `9b2ca37b3ffc77391d8b2ebef4a974ef32bf46ea` |

The existing copyright notices and complete licence texts are therefore preserved. Do not replace them with a generic Brightdesk notice or omit them from a distribution package.

## Redistribution and naming requirements

The reviewed OFL 1.1 texts permit use, copying, embedding, modification and redistribution subject to the licence conditions. In particular:

- Font software must not be sold by itself.
- Each distributed copy must carry the relevant copyright notice and complete OFL text, either as a separate text file or an acceptable machine-readable notice.
- Modified versions must not use any Reserved Font Name declared by the applicable font copyright holders.
- The fonts must remain distributed under the OFL; they must not be relicensed under Brightdesk's application licence.
- Copyright-holder and author names may be used for acknowledgement, not to imply endorsement or to promote a modified font.

The three reviewed notice files begin with their respective copyright lines and do not declare an additional Reserved Font Name. Preserve the original family names and metadata. Brightdesk's own product branding must remain separate from the font publishers' identities.

## Other font-related material found in the source notice

- **Carter One:** the source notice identifies an OFL 1.1 glyph-outline JSON resource, not an additional TTF/OTF/WOFF font binary. Brightdesk-Fonts already has the Carter One TTF and its own OFL text. No duplicate font was imported.
- **egui default fonts:** the source build references a separate bundle of third-party font notices used by the egui native application. Those framework-bundled fonts are not needed by Brightdesk's Electron applications and were not imported. Any future consideration requires its own file-by-file licence and compatibility review.
- **Font Awesome service/brand icons:** the source notice identifies these separately as CC BY 4.0 material and service marks. They are not font binaries and are excluded from this font transfer.

## Source boundary

Only the three OFL font families listed above are included in this font comparison. The ArtCraft name, wordmark, logos, service marks, application styles and unrelated image/audio assets are not font resources and are not imported. This document records the upstream project solely to identify the immutable source and retain provenance.

## Existing Brightdesk records

- [ArtCraft font intake record](artcraft-font-intake-2026-12-14.md) records the original file metadata, SHA-256 values, source history and font-family review.
- [Font library programme](font-library-program.md) remains the controlling Brightdesk policy for font admission, packaging and release approval.
- [Font source register](source-register.md) remains the general inventory for approved source channels.

**Release status:** presence on `main` and exact blob identity do not by themselves approve a font pack or product release. Continue to require the repository's exact-commit verification, complete package checks and the existing release gates.
