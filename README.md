# Brightdesk Fonts

Shared font discovery, licensing and typography support for Brightdesk.

<badge>Bootstrap repository — implementation not yet present</badge>

## Purpose

Provide a trustworthy catalogue of fonts that Brightdesk may use, with clear licence records, previews and consistent integration guidance for all products.

## Current status

The verified repository currently contains only this README. No font catalogue, metadata schema, preview generator, font files, package manifest or automated licence checks have been confirmed.

## Planned foundations

- Font family and file metadata, including version and source.
- Exact licence text, author, source URL and redistribution permissions.
- Script and language coverage, weights, styles and variable-font axes.
- Preview specimens and fallback stacks.
- Font loading and rendering guidance for Electron and native Rust components.
- Automated checks that every bundled font has a matching licence record.

## Licensing rules

Never assume a font is free to redistribute because it is free to download. Check the actual licence, reserved font names, embedding permissions and modification rules. Do not copy font files from reference projects or commercial products without a verified redistribution licence.

## Initial acceptance gate

Start with a metadata schema and licence verifier, not an unreviewed font bundle. Add tests for missing, mismatched and incomplete licence records. Integrate one approved font through the existing Brightdesk product pipeline before distributing a shared font package.

The repository does not currently prove that any font is approved or bundled.