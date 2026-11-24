# Brightdesk Fonts: 0.1.0 release scope

## First release

Brightdesk 0.1.0 will ship a substantial, unified offline font collection focused on Google and Microsoft.

### Included in 0.1.0

- **Google Fonts:** at least 1,900 distinct families from the pinned official repository snapshot, subject to exact per-family licence, binary, metadata, embedding and integrity checks.
- **Microsoft Cascadia Code:** official Microsoft-authored OFL source, with its exact family name, faces, axes, credits and Reserved Font Name preserved.
- **Microsoft Skeena Indigenous:** official Microsoft release, with its exact family name, all validated static and variable faces, full licence and Reserved Font Name preserved.
- **Microsoft compatibility:** recognise compatible Windows and Office fonts already installed on the customer's computer. Proprietary system and Office binaries are not copied into Brightdesk.

All bundled fonts use the same master catalogue and font-picker experience. Include every approved face and available style for each selected family, retain real variable axes and script coverage, and deduplicate byte-identical binaries by SHA-256. Do not rename families or treat similar designs as duplicates.

### Held for the first post-0.1.0 font update

Keep the existing research, pinned source manifests, importers and tests for additional families in the repository. They are not part of the 0.1.0 installer pack or its release-blocking checks.

The deferred work includes SIL Global, additional Noto CJK, Selawik pending its reproducible binary intake, independent foundries and language communities, and specialist families such as Intel One Mono, Hack, Maple Mono, Monaspace and Iosevka. Continue investigating new free and open fonts for later updates. A free download is never treated as redistribution permission without the exact applicable licence.

### Release commands

From the repository root:

```sh
npm run check:release
npm run test:release
npm run import:release-0.1.0:dry-run
npm run import:release-0.1.0
```

The dry run validates pinned inputs and reports the resulting source/family/face counts without publishing a generated pack. The normal import stages the collection, verifies its catalogue and files, and only then atomically publishes it to `generated/google-fonts-0.1.0`.

### Later-source validation

The full expansion suite remains available through `npm run check`, `npm test` and `npm run import:full-font-library:dry-run`. The separate **Brightdesk future font expansion** workflow is manual-only and does not gate the 0.1.0 release.

## Non-negotiable boundaries

- No runtime font CDN, remote font API or customer font download service.
- No subscription, customer account or online dependency for normal font use.
- No bundling proprietary Microsoft or other third-party fonts without explicit redistribution and application-embedding rights.
- Preserve original copyright, authorship, licence text, Reserved Font Names, face metadata and exact binary checksums.
- Never silently discard a candidate family. Record whether it is included, deferred, duplicated by exact identity, or blocked by a specific rights or technical issue.
