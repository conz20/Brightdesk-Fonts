# Brightdesk Fonts — connection-safe continuation checkpoint

**Updated:** 8 December 2026  
**Canonical work branch:** `work/complete-font-library-scope`  
**Primary pull request:** [#6 — font-library programme](https://github.com/conz20/Brightdesk-Fonts/pull/6)  
**Reviewed PR #6 baseline:** `46a1bae54a5f079b648c3b945918d52ea65727d9` (this branch advances when the checkpoint is committed)
**Main base at review:** `2a1abd5a7aca9183b71c8ab7df507514be3b1137`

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

The 0.1.0 quality workflow runs on the GitHub-hosted `ubuntu-latest` runner with Node.js 26.14.0 and read-only repository contents permission. It checks out only the three pinned release sources: Google Fonts, Microsoft Cascadia Code and Microsoft Skeena. It does not recursively fetch the deferred SIL, Noto CJK and independent-project sources. The manual future-font expansion workflow separately checks out the broader source set.

The public GitHub-hosted Brightdesk-Assets run #47988802198 checked out PR #6 code baseline `46a1bae54a5f079b648c3b945918d52ea65727d9` on 8 December 2026. Its combined Common Libraries and Fonts validation step completed successfully on Ubuntu. This is positive code-validation evidence for that baseline. The subsequent PR #6 commits in this checkpoint refresh documentation only; they do not alter the font importers, tests or workflow. The newest private Fonts quality run after those documentation updates (#47989467435) nevertheless ended before any job step was recorded. GitHub returned a failed job with no executed steps. This is not evidence of a code-test failure or a test pass, and no cause is inferred. The exact newest PR head has not been revalidated by the external Assets workflow in the evidence reviewed here.

The successful external validation step does not by itself prove the complete 0.1.0 package build, actual accepted family/face/file counts, generated package size, package manifest or uploaded package artifact. Those remain unverified until the release build and generated-package verification complete on an exact head.

The quality workflow uses bounded retries for its three required source checkouts. The Skeena official-release archive downloader likewise retries only transient network failures and selected temporary HTTP responses. Source-host allowlisting, pinned content length, archive size, ZIP validation and the exact SHA-256 digest remain mandatory. Permanent HTTP errors and integrity failures are not retried. These measures reduce avoidable repeat network work; they do not guarantee GitHub runner allocation.
## Existing implementation to preserve

The existing PR branch already contains the shared catalogue schema/verifier and the source intake foundations for:

- Google Fonts, pinned at `06bfe0d62a98375cb09c942fa18e68bd32cff057`, with the 1,900-family minimum as a gate and a strict per-family licence/binary validation process.
- Microsoft Cascadia Code and the Microsoft open-font project intake; Microsoft Skeena Indigenous; and Selawik, whose official release archive has since been hashed, inspected and bundled (see `sources/microsoft-selawik.json`).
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

1. Re-check PR #6's current head before each continuation. The reviewed baseline above is `46a1bae54a5f079b648c3b945918d52ea65727d9`; later documentation or code commits will advance it.
2. Complete the exact-head 0.1.0 quality workflow when GitHub allocates a hosted runner. Required evidence is pinned-source checkout, locked dependency installation, release syntax checks, release tests, the full Google/Microsoft package build, generated-catalogue verification, package-manifest verification and the commit-specific uploaded artifact. A source-validation step alone is not the full release build.
3. Record actual accepted Google family count after exclusions, Microsoft family counts, total family/face/file counts, binary bytes, complete package bytes and artifact identity from the generated manifest. Do not substitute source-directory counts or the 1,900-family minimum for measured output.
4. Preserve item-level licence and provenance review. Keep Selawik excluded until its official archive digest and binaries are independently verified. Merge Microsoft-origin provenance into existing Google records where the family already exists; do not create duplicates.
5. Continue the deferred-source programme, including SIL Global, supplemental Noto CJK, independent foundries, specialist projects, Mona Sans Mono, LXGW WenKai Lite and the current official OpenDyslexic source. Pin exact revisions, inspect every desktop face and licence, and retain explicit deferrals/rejections. Do not silently add these later sources to the 0.1.0 profile.
6. Finish shared catalogue/picker and controlled update integration across all ten products. Then verify signed update handling, licence notices, offline use, installation size, rendering and accessibility on Windows, macOS and Linux. The overall Fonts programme remains incomplete until those acceptance gates pass.
## Verification commands

Use this repository's pinned Node.js **26.14.0 LTS** toolchain.

For the 0.1.0 release candidate, run from the repository root:

```sh
npm ci --no-audit --no-fund
npm run check:node
npm run check:release
npm run test:release
npm run import:release-0.1.0:dry-run
npm run import:release-0.1.0
npm run verify:release-generated
npm run verify
```

The release import builds the staged package; the generated verifier checks the final catalogue and package manifest. Exact-head GitHub CI remains the required release evidence. For the separate deferred-source programme, run `npm run check`, `npm test` and `npm run import:full-font-library:dry-run`. Run large source streams such as Iosevka separately and record their actual package-size impact. Record Windows, macOS and Linux installation/rendering checks independently.
## Connection interruption advice

There is no assistant-side switch that can guarantee a continuous ChatGPT connection. The practical protection is to keep GitHub as the source of truth, save verified work in small commits, and resume by checking the current branch head. The current OpenAI status page should be checked before attributing a single interruption to service-wide problems. If interruptions persist, follow the current OpenAI troubleshooting guidance: refresh, try a private window or another browser, disable interfering extensions and VPN/proxy/security filters temporarily, or switch network; provide timestamps and browser console/HAR evidence to Support if the problem persists across browsers and networks.
