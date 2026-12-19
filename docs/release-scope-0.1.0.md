# Brightdesk Fonts: 0.1.0 release scope

## First release

Brightdesk 0.1.0 will ship a substantial, unified offline font collection focused on Google and Microsoft.

### Included in 0.1.0

- **Google Fonts:** at least 1,900 distinct families from the pinned official repository snapshot, subject to exact per-family licence, binary, metadata, embedding and integrity checks.
- **Microsoft Cascadia Code:** official Microsoft-authored OFL source, with its exact family name, faces, axes, credits and Reserved Font Name preserved.
- **Microsoft Skeena Indigenous:** official Microsoft release, with its exact family name, all validated static and variable faces, full licence and Reserved Font Name preserved.
- **Microsoft compatibility:** recognise compatible Windows and Office fonts already installed on the customer's computer. Proprietary system and Office binaries are not copied into Brightdesk.

All bundled fonts use the same master catalogue and font-picker experience. Include every approved face and available style for each selected family, retain real variable axes and script coverage, and deduplicate byte-identical binaries by SHA-256. Do not rename families or treat similar designs as duplicates.

### Shared font system from 0.1.0 onwards

The shared font system is part of the first release, not a later add-on. All ten Brightdesk products use the same searchable, alphabetical catalogue, the same local font storage and the same download/install rules. The system must be ready with 0.1.0 and remain the supported path for every later font release and application update. New products or updates must extend this shared system rather than create separate font libraries.

The initial Brightdesk installation includes the complete approved 0.1.0 Google Fonts collection and every Microsoft font that Brightdesk has verified it may redistribute and embed. Those fonts are immediately ready to use. Proprietary Microsoft Windows and Office fonts are recognised when already installed locally; their protected binaries are not copied into Brightdesk.

### Download and availability rule for font updates

- New font families and updates may appear in the shared catalogue before their font files are present. Clearly label them as available to download, not ready to use.
- Customers must download and locally install an approved font package before using any new font that is not already included in their installed release.
- When online, users can download optional font packages through Brightdesk's official controlled product-update channel. Never connect directly to Google Fonts, Microsoft, a foundry or a third-party CDN at runtime. Verify the signed package manifest, licence records and SHA-256 hashes before activating fonts.
- When offline, all previously downloaded fonts remain ready to use; new, not-yet-downloaded fonts remain visible but unavailable until the next connection and download.
- Always recommend downloading font updates in advance for the fastest experience. Once downloaded, fonts load locally and work offline. Download duration depends on connection and package size; do not promise a fixed one-second download.
- The same download/install mechanism is used across all ten products and retained for future releases. It is part of the 0.1.0 shared-font foundation, not a separate paid service or a later replacement system.

### Held for the first post-0.1.0 font update

Keep the existing research, pinned source manifests, importers and tests for additional families in the repository. They are not part of the 0.1.0 installer pack or its release-blocking checks.

The deferred work includes SIL Global, additional Noto CJK, Selawik pending its reproducible binary intake, independent foundries and language communities, and specialist families such as Intel One Mono, Hack, Maple Mono, Monaspace and Iosevka. Continue investigating new free and open fonts for later updates. A free download is never treated as redistribution permission without the exact applicable licence.

Since 19 December 2026 the owner has approved some of these sources as optional customer downloads. They are listed in `catalogue/download-index.json` and described in `AGENTS.md`. They are still not part of the 0.1.0 installer pack.

### Release commands

From the repository root:

```sh
npm run check:release
npm run test:release
npm run import:release-0.1.0:dry-run
npm run import:release-0.1.0
```

The dry run validates pinned inputs and reports the resulting source/family/face counts without publishing a generated pack. The normal import stages the collection, verifies its catalogue and files, creates `font-package.json` with SHA-256 and size records for every generated file, and only then atomically publishes it to `generated/google-fonts-0.1.0`. The quality workflow uploads that verified directory as a commit-specific build artifact (without recompressing the font binaries). This artifact is an integrity-checked build output, not yet a signed customer update. Before customer distribution, the release process must sign the package manifest with Brightdesk's protected signing key and the host application must verify that signature before installing an update.

### Later-source validation

The full expansion suite remains available through `npm run check`, `npm test` and `npm run import:full-font-library:dry-run`. The separate **Brightdesk future font expansion** workflow is manual-only and does not gate the 0.1.0 release.

## Non-negotiable boundaries

- No third-party font CDN, direct upstream font API or third-party download service. Optional font packages are delivered only through Brightdesk's controlled product-update channel.
- No subscription or customer account. Normal font use after download has no online dependency.
- No bundling proprietary Microsoft or other third-party fonts without explicit redistribution and application-embedding rights.
- Preserve original copyright, authorship, licence text, Reserved Font Names, face metadata and exact binary checksums.
- Never silently discard a candidate family. Record whether it is included, deferred, duplicated by exact identity, or blocked by a specific rights or technical issue.
