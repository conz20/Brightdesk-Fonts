# Brightdesk Fonts contributor instructions

## Repository identity and portfolio scope

Brightdesk Fonts is shared font discovery, provenance, licence verification and typography metadata for the Brightdesk desktop products. It is supporting infrastructure, not a customer product, remote font service or runtime asset server.

The customer portfolio contains exactly ten products: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace. Brightdesk Office Suite is their shared desktop experience, not an eleventh product. Brightdesk-AI is private internal engineering tooling. Do not add Outlook, OneDrive, Teams or other unapproved products.

## Current toolchain

Use Node.js **26.14.0 LTS** for this repository's scripts, importers, tests and CI. This repository does not use Rust, Electron or electron-builder; do not add them merely to match other repositories.

Keep `package.json`, `package-lock.json`, `.node-version` where present, CI and documentation aligned. Verify future updates against official upstream stable releases. Use stable versions only; exclude Alpha, Beta, Release Candidate, Nightly and other prereleases.

## Font source and rights requirements

A font's availability for download, source repository presence, open-source code licence or successful automated import does not by itself prove that Brightdesk may redistribute or embed the font.

For every family and every font file, preserve and verify:
- original publisher, repository/source URL and exact pinned source revision or release tag;
- exact file path, face/style, font version, axes, script/Unicode coverage and SHA-256 checksum;
- complete original licence text, SPDX identifier where supported, copyright, author and contributor credits;
- explicit redistribution, embedding, modification and subsetting rights;
- all Reserved Font Names, attribution and other licence conditions; and
- the Brightdesk destination path, intended product use and exact provenance evidence.

Keep the complete reviewed source licence text under `licenses/`. Never replace it with a summary, link or generated approximation. Never assume that similar family names mean the same font, that a matching binary makes different licence records interchangeable, or that an upstream page proves the current exact binary has matching rights.

Keep the catalogue empty when no font has passed review. When an approved catalogue is prepared, include only files with full provenance and rights evidence. The verifier must reject unregistered binaries, unsafe paths, symbolic links, unsupported formats, duplicate IDs/faces and SHA-256 mismatches. Human rights review remains necessary; automated validation is not legal approval.

## 0.1.0 source boundaries

The current release candidate is limited to the reviewed Google Fonts snapshot and the individually reviewed Microsoft open-font sources explicitly named by the 0.1.0 release profile. Additional source projects remain deferred until separately reviewed and approved.

- Google Fonts is pinned to an exact commit; do not update that source pointer without reviewing the full diff and rerunning all import, licence, metadata and binary checks.
- Microsoft Cascadia Code is imported from its exact pinned Microsoft repository and complete OFL notice. Do not substitute a same-named Google snapshot when its source revision or licence evidence differs.
- Microsoft Skeena Indigenous is imported only from its exact verified Microsoft release and pinned licence/asset evidence.
- Proprietary Windows and Office fonts are recognised when already installed locally; do not copy their binaries into Brightdesk.
- The 0.1.0 pack itself still excludes SIL Global, Noto CJK supplements and independent foundries. As directed by the owner on 19 December 2026, customers may download free fonts from further publishers. These are built separately by `scripts/import-free-fonts.mjs` from pinned sources and pass the same checks: Tinos, SIL Global, Noto Sans Mono CJK, Maple Mono and Sunghyun Sans.
- Not yet accepted: Selawik and Iosevka (published only as release archives, with no pinned per-file address), Monaspace (its variable files carry no embedded copyright notice) and Hack (its combined licence is not covered by the verifier).
- Do not silently discard, rename or combine candidate families. Record each import, deferral, duplicate, or rejection and its reason.

The 1,900-family minimum is a release gate, not a verified count until the exact pinned sources are imported, the generated package is checked, and CI completes successfully.

## Customer and runtime boundaries

Brightdesk is free forever. Do not add subscriptions, trials, paid tiers, billing, customer accounts, sign-in, passwords, activation, licence servers or cloud services.

Customer fonts are installed and used locally. Previously installed fonts must remain available offline. As directed by the owner on 18 December 2026, customers may download an approved font from its official source, but only when they ask for that font. Downloads must use the approved, commit-pinned addresses in `src/official-sources.mjs` and pass size, SHA-256 and licence checks before use. Catalogue refreshes are also user-requested. Everything else must work offline. Never download or supply Aptos or other proprietary Microsoft fonts: link to the publisher and recognise installed copies. Do not stream fonts, use font CDNs or add remote font-serving dependencies.

Do not introduce telemetry, analytics, advertising, crash reporting, customer-content uploads, cloud storage, cloud sync, hosted collaboration or remote processing of documents or text. Do not require Brightdesk-Services. Adobe may be a capability reference only; never install, bundle, depend on or integrate with Adobe software or services.

## Development and verification

- Start from current `main` and work on a dedicated feature branch.
- Read the README, catalogue schema, source manifests, rights guidance and relevant importer before changing any font record.
- Keep upstream submodules pinned. Fetch only the exact source projects required by the relevant workflow; do not initialise every future source for the 0.1.0 package build.
- Do not weaken licence, source, path, face-metadata, checksum or package verification to make an import pass.
- Add regression tests for every new import path, exclusion, family collision, licence condition or release-scope change.
- Build in a temporary staging directory and preserve the prior verified package if an import fails.
- Run the complete release-critical tests, package build, generated package verifier and repository catalogue verifier on the exact commit.
- A green syntax/test run alone does not prove the full font collection built successfully. The actual family/file counts and package contents must be taken from the generated verification result.
- Do not claim the 0.1.0 font family count, redistribution clearance, installer inclusion or customer availability until exact evidence exists.
- Keep CI read-only. Do not add workflows that push formatted files or generated packages back into branches.
- Do not change repository permissions, branch protection, runner billing, Actions spending settings, secrets or publication settings without owner approval.
- Do not publish, sign or distribute font packages as a result of this repository workflow. A CI artifact is not a customer release.

## Brand and third-party requirements

Use original Brightdesk identity and product artwork. Preserve upstream font names, copyright, licence notices, author/contributor credits and reserved names. Do not imply Microsoft, Google or another foundry endorses Brightdesk.


## Mandatory Brightdesk portfolio isolation

This repository belongs only to the Brightdesk portfolio. The complete cross-repository allowlist is this exact set of 29 repositories owned by `conz20`:

- `conz20/Brightdesk-suite`
- `conz20/Brightdesk-Pages`
- `conz20/Brightdesk-Sheets`
- `conz20/Brightdesk-Decks`
- `conz20/Brightdesk-Notes`
- `conz20/Brightdesk-Database`
- `conz20/Brightdesk-Forms`
- `conz20/Brightdesk-AI`
- `conz20/Brightdesk-Lists`
- `conz20/Brightdesk-Planner`
- `conz20/Brightdesk-To-Do`
- `conz20/Brightdesk-Workspace`
- `conz20/Brightdesk-Fonts`
- `conz20/Brightdesk-Localization`
- `conz20/Brightdesk-Engine`
- `conz20/Brightdesk-Design-System`
- `conz20/Brightdesk-Common-Libs`
- `conz20/Brightdesk-Common-Actions`
- `conz20/Brightdesk-Developer-Tools`
- `conz20/Brightdesk-Extensions`
- `conz20/Brightdesk-Wiki`
- `conz20/Brightdesk-Release-Tools`
- `conz20/Brightdesk-Services`
- `conz20/Brightdesk-Type-Preview`
- `conz20/Brightdesk-Assets`
- `conz20/Brightdesk-Printing`
- `conz20/Brightdesk-Voice`
- `conz20/Brightdesk-Archives`
- `conz20/Brightdesk-Resource-Delivery`

Rules for every contributor, AI agent, workflow, scheduled job, event forwarder, audit, backup, restore, scan, report and Project #4 operation:

1. Treat the list above as a strict allowlist, not a naming convention. A `Brightdesk-` prefix, search result, installed-app entry or repository-owner match is not sufficient.
2. Validate the exact owner and full repository name against the allowlist before reading repository contents or processing issues, pull requests, branches, commits, workflow runs or metadata.
3. Never clone, fetch, inspect, back up, restore, scan, build, report on, dispatch events for, or track a repository outside this allowlist.
4. Project #4 may contain and reconcile work only from these 29 repositories. Never create a Project #4 card from an unapproved source or an unverified source marker.
5. Scope GitHub App tokens, checkouts, API calls and automation fan-out to the exact allowed repositories. Do not use owner-wide or prefix-based fallbacks.
6. If an inventory is incomplete or a source cannot be matched exactly, fail closed and make no board changes. Do not silently widen the scope.
7. Adding a repository to the allowlist requires a separate, explicit owner instruction and coordinated updates to the monitor, event receiver, token scopes, tests and repository instructions.

No unrelated repository or project is part of Brightdesk. Keep all Brightdesk work, automation, credentials, tracking, documentation and artifacts inside the allowlist above. Read this rule together with `.github/skills/brightdesk-portfolio-boundaries/SKILL.md` where that skill exists.
