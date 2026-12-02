# Brightdesk Security Policy

**Repository:** Brightdesk-Fonts  
**Owner model:** Owner-controlled; repository access requires explicit approval for this repository and task.

## Supported versions

The Brightdesk 0.1.0 font collection is in preparation. Security fixes are assessed against the default `main` branch and the exact affected commit. Every independently versioned font package must identify its exact source revision, release version and provenance.

## Reporting a vulnerability

Do not publish vulnerability details, exploit steps, credentials, private data or unreleased security information in public issues, pull requests, discussions or commits.

- **Public repositories:** Use GitHub's **Security → Report a vulnerability** option only when it is visible and enabled. A `SECURITY.md` file alone does not enable private vulnerability reporting.
- **If private reporting is unavailable:** Request a private reporting route without technical details, exploit code, secrets or sensitive material.
- **Private repositories:** Use an owner-approved private channel. Do not copy source material, private assets or build output to an unapproved external service.

No bug bounty or fixed response-time commitment is offered. Use synthetic examples and never attach personal information, tokens, signing keys or recovery codes.

## Scope and font asset handling

This policy covers source files, font binaries, family metadata, variable-font axes, upstream licence texts, attribution, provenance records, checksums, package assembly and release workflows.

Free availability for download does not by itself grant permission to redistribute, embed, subset, modify or repackage a font. Preserve each font's exact licence, notices, reserved-name conditions and SHA-256 evidence. Quarantine any item with incomplete provenance or unclear redistribution rights.

Customer-facing Brightdesk products must remain local-first and must not download fonts from unapproved third-party runtime sources.

## Response and handling

- Treat reports as confidential and share details only with people explicitly approved by the project owner.
- Preserve the minimum non-sensitive evidence needed to investigate.
- Revoke or rotate any exposed credential; removing it from a later commit is not sufficient.
- Record the affected asset/version, path, licence, fix commit and verification without retaining unnecessary personal data.
- Coordinate public disclosure only after the issue and fix have been assessed.

## Repository access

A report, issue, pull request, fork or contribution does not grant repository access. CODEOWNERS requests review but does not enforce it unless a matching branch rule requires code-owner approval.

## Release security

A distributed font bundle must retain the applicable licence and attribution notices and be traceable to its reviewed source revision and SHA-256 digest. Do not claim redistribution clearance until rights are verified item by item. Do not treat a successful import or CI artifact as a signed or customer-approved release.
