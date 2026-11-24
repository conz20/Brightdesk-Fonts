# Brightdesk Fonts — connection-safe continuation checkpoint

**Updated:** 24 November 2026  
**Canonical work branch:** `work/complete-font-library-scope`  
**Primary pull request:** [#6 — font-library programme](https://github.com/conz20/Brightdesk-Fonts/pull/6)  
**Starting parent for this checkpoint commit:** `899aebc32870676bfba1dc4193e984862951ddb8`

## Non-negotiable direction

1. **Google Fonts and Microsoft are the two primary source programmes.** Keep both ahead of the supplementary queue.
2. Continue worldwide discovery beyond those two: independent designers and foundries, public institutions, universities, language communities, cultural projects and other legitimate original publishers. Free fonts are welcome.
3. Free download does not itself grant redistribution or application-embedding rights. Verify the exact file, current licence, authorship, copyright, reserved font names, notices and binary before approval.
4. Keep one canonical family entry. Deduplicate byte-identical files by SHA-256 only. Never collapse genuinely distinct families, styles, weights, widths, axes or script variants.
5. Preserve original font names, source attribution and licence terms. Proprietary Microsoft Windows/Office font files stay local-only unless written extended rights are obtained. No Adobe application, service, SDK or runtime dependency is allowed.
6. The customer product scope remains the existing ten Brightdesk products. Brightdesk Fonts is a shared engineering repository, not another customer product.

## Repository recovery rule

The GitHub branch and its commits are the durable source of truth—not the chat transcript. Before doing more work after a conversation interruption, fetch the current head of `work/complete-font-library-scope` and inspect PR #6. Do not assume an earlier head SHA is still current, and do not repeat a commit or import until its state has been checked.

Keep each work package small and independently verifiable. Commit source research, an importer, its tests, and the related documentation in bounded steps. Let exact-head CI record what passed. Never claim tests, imports or release readiness unless the exact current commit has completed those checks. If the chat connection breaks, resume from the latest branch head and this checkpoint; no uncommitted chat-only task state should be required.

This repository strategy protects completed engineering work from a lost chat connection. It cannot itself prevent the ChatGPT connection from dropping.

## Release workflow connection resilience

The 0.1.0 quality workflow runs on the established self-hosted macOS ARM64 runner used by the successful main-branch quality build. It checks out only the three pinned source submodules required by its release profile: Google Fonts, Microsoft Cascadia Code and Microsoft Skeena. It does not recursively fetch the deferred SIL, Noto CJK and independent-project sources. The manual future-font expansion workflow continues to fetch the complete source set.

The three required source checkouts use a bounded three-attempt retry with short increasing delays. The Skeena official-release archive downloader likewise retries only transient network failures and selected temporary HTTP responses. Each retry starts a fresh request; source-host allowlisting, pinned content length, archive size, ZIP validation and the exact SHA-256 digest remain mandatory. Permanent HTTP errors and integrity failures are not retried. These measures reduce unnecessary network work and recover from brief source-download interruptions; they do not guarantee that ChatGPT's own browser connection stays online.

## Existing implementation to preserve

The existing PR branch already contains the shared catalogue schema/verifier and the source intake foundations for:

- Google Fonts, pinned at `06bfe0d62a98375cb09c942fa18e68bd32cff057`, with the 1,900-family minimum as a gate and a strict per-family licence/binary validation process.
- Microsoft Cascadia Code and the Microsoft open-font project intake; Microsoft Skeena Indigenous; and the Selawik source/release candidate, which remains blocked until its archive is independently hashed and inspected.
- SIL current releases and the broader pinned SIL Global font library.
- Noto CJK's five regional Mono variants, without duplicating Noto Sans/Serif CJK already in Google Fonts.
- Sunghyun Sans, Monaspace and Iosevka pinned source importers and regression suites.

These remain candidates until the PR's actual dry-run, CI and package measurements pass. The current PR body identifies full-source validation, generated pack counts, package size, full ten-product integration and OS installer acceptance as unfinished. Do not mark the catalogue or 0.1.0 release as complete prematurely.

## Latest source findings

- Microsoft ADLaM Display is an official Microsoft open-font project and already has a canonical Google Fonts family entry. Merge provenance; do not duplicate the font.
- GitHub Mona Sans and Hubot Sans are in the pinned Google Fonts source. Only Mona Sans Mono is a separate candidate. Its upstream contains two OFL notice files with different Reserved Font Name headers; resolve the applicable notice before import.
- Vercel Geist Sans, Geist Mono, Geist Pixel and Geist Serif are already present in the pinned Google Fonts snapshot. Merge original provenance; do not duplicate.
- STIX Two Text and STIX Two Math are already separate Google Fonts families. Merge the STIX project provenance and preserve its mathematical-font coverage.
- LXGW WenKai Lite and LXGW WenKai Mono Lite are pinned candidates with three weights each and a specific OFL additional permission. Validate the six desktop binaries and preserve all Klee Project credits.
- OpenDyslexic's official website confirms its newest release uses SIL OFL and points to a Forgejo source repository. The current revision, full licence and desktop binaries still need to be pinned directly from that source.

Exact source revisions, paths, file sizes, Git blob IDs, licence blockers and deduplication decisions are recorded in `sources/additional-open-font-sources.json` and `docs/source-register.md`.

## Next work, in order

1. Re-check PR #6 and its exact-head CI status; do not treat the current connection issue as a repository test result.
2. Resolve the Microsoft items first: verify the Skeena v1.04 family faces and licence; hash and inspect Selawik's official release; merge ADLaM's Microsoft provenance into the existing Google record.
3. Complete the Google pinned-snapshot dry run and report the actual accepted family/face/file counts and generated size. Do not report the source directory count as an approved-family count.
4. Resolve Mona Sans Mono's exact licence-to-file mapping, then add its importer and tests.
5. Add the two LXGW WenKai Lite families with exact file-level tests and installer-size measurements.
6. Pin OpenDyslexic's current official Forgejo revision, then inspect/import only after exact licence and binary checks.
7. Continue source discovery without a hard stop at the current candidate list. For every new source, check Google/Microsoft overlap before adding a family.
8. Finish integration across all ten products and offline installer acceptance only after the shared font pack is validated.

## Verification commands

Run from the repository with the pinned Node.js **24.22.2** toolchain:

```sh
npm run check:node
npm run check
npm test
npm run verify
npm run import:google-fonts:dry-run
```

Run the Iosevka/full-library dry run separately because its source archives and package-size impact are substantial. A local result does not replace exact-head GitHub CI. Record OS-specific checks separately for Windows, macOS and Linux.

## Connection interruption advice

There is no assistant-side switch that can guarantee a continuous ChatGPT connection. The practical protection is to keep GitHub as the source of truth, save verified work in small commits, and resume by checking the current branch head. The current OpenAI status page should be checked before attributing a single interruption to service-wide problems. If interruptions persist, follow the current OpenAI troubleshooting guidance: refresh, try a private window or another browser, disable interfering extensions and VPN/proxy/security filters temporarily, or switch network; provide timestamps and browser console/HAR evidence to Support if the problem persists across browsers and networks.
