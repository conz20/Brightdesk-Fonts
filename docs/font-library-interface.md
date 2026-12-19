# Font library interface

This is the contract between Brightdesk-Fonts, Brightdesk-Type-Preview and the Brightdesk applications. Applications should use it instead of reading catalogue files or managing fonts themselves.

```js
import { createFontLibrary } from 'brightdesk-fonts';

const library = createFontLibrary({ storeDir }); // absolute path shared by every Brightdesk app
const snapshot = await library.snapshot({ systemFonts });
```

`systemFonts` is optional. It is the collection returned by `discoverSystemFonts()` in Brightdesk-Type-Preview.

## Operations

| Call | What it does | Needs internet |
| --- | --- | --- |
| `snapshot({ systemFonts })` | One list of every font | No |
| `download(id, { signal, onProgress })` | Downloads a family, checks it, and adds it to Brightdesk | Yes |
| `readFace(id, faceId)` | Checked bytes for one face | No |
| `useFace(id, faceId)` | The same, and for a font that is not on this computer, loads the face from its official source, checks it and keeps it in memory only | Only for a font that is not downloaded |
| `licenseText(id)` | Full licence for a ready font | No |
| `remove(id)` | Removes a downloaded family from Brightdesk | No |
| `installToSystem(id)` / `uninstallFromSystem(id)` | Adds or removes a ready font for the current computer user | No |
| `refreshCatalogue({ signal })` | Looks for a newer catalogue | Yes |

See [online and offline fonts](online-and-offline.md) for what needs a connection.

Errors carry a stable `code`: `FONT_OFFLINE`, `FONT_INTEGRITY`, `FONT_NOT_READY`, `FONT_UNKNOWN`, `FONT_DOWNLOAD_FAILED`, `FONT_DOWNLOAD_CANCELLED` or `FONT_CATALOGUE_INVALID`.

## Snapshot, version 1

```text
{ contract: "brightdesk-font-library", contractVersion: 1, catalogueVersion, platform, languages: [...], families: [...] }
```

Each family has `id`, `family`, `origin`, `distribution`, `status`, `downloadBytes`, `version`, `category`, `collections`, `scripts`, `license`, `source`, `alternative`, `files`, `installedOnSystem` and `systemFaces`.

| `distribution` | Meaning |
| --- | --- |
| `bundled` | Ships with Brightdesk under a licence that allows it |
| `official-download` | The customer can download it from the publisher's pinned official source |
| `official-source-only` | Brightdesk may not supply it. It links to the publisher and recognises an installed copy |
| `system` | Found on this computer and not in the catalogue |

| `status` | Meaning |
| --- | --- |
| `ready` | Usable now, offline |
| `download-required` | Approved, not downloaded yet |
| `get-from-publisher` | Must be obtained from its publisher |

`installedOnSystem` is separate from `status`, so a catalogue font that is also installed on the computer keeps its catalogue licence and source. `files[]` uses the [font-face metadata](font-face-metadata.md) that Type Preview resolves. A snapshot never contains a local file path. Adding a field is a compatible change; removing or redefining one needs a new `contractVersion`.

## Finding fonts by language

`languages[]` lists the languages a person can search by. Each has a `tag`, an English `name`, the language's `nativeName` and the `writingSystems` a font needs. A font suits a language when its `scripts` include every one of those writing systems.

`scripts` lists a writing system only when the font has its core letters, so a Latin font with the Thai baht sign is not offered for Thai. `Latin Extended`, `African Latin`, `Vietnamese`, `Cyrillic Extended` and `Arabic Extended` show the extra letters many languages need. The rules are in `src/writing-systems.mjs`.

This says that a font has the letters. It does not promise that every application shapes complex text correctly.

## Download safety

- A download happens only when a person asks for that font.
- Addresses must be on the approved list in `src/official-sources.mjs` and point to an exact upstream commit. Redirects are refused.
- Every file must match its reviewed size and SHA-256. The full licence is checked and saved with the font.
- A family appears only when complete. A failed update keeps the previous copy.
- A refreshed catalogue goes through the same checks as the shipped one and can never replace a newer one. It is protected by HTTPS and these checks, but is not yet signed with a Brightdesk release key.

## Updating the catalogue

```sh
npm run import:release-0.1.0
npm run verify:release-generated
npm run import:free-fonts
npm run build:download-index -- 20261219   # use today's date
npm test
```
