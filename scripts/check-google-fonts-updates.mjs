#!/usr/bin/env node
/**
 * Says whether Google's font collection has families that the pinned snapshot does not.
 *
 * It fetches only the list of files (no font files) for the pinned revision and for google/fonts main,
 * compares them, and reads the names of any new families. It changes nothing in this repository: adding
 * new families to the catalogue stays a reviewed step (move GOOGLE_FONTS_REVISION, rebuild, test).
 *
 *   node scripts/check-google-fonts-updates.mjs [--markdown <file>]
 *
 * Prints a JSON summary. With --markdown, also writes an issue body listing what changed.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GOOGLE_FONTS_REVISION } from './import-google-fonts.mjs';

const REPOSITORY = 'https://github.com/google/fonts';
const LICENCE_FOLDERS = ['ofl', 'apache', 'ufl'];

/** Families added, removed and with changed font files, from `git diff --name-status --no-renames`. */
export function summariseChanges(nameStatus) {
  const added = [];
  const removed = [];
  const changed = new Set();
  for (const line of nameStatus.split('\n')) {
    const [status, file] = line.split('\t');
    if (!file) continue;
    const parts = file.split('/');
    if (parts.length !== 3 || !LICENCE_FOLDERS.includes(parts[0])) continue;
    const family = `${parts[0]}/${parts[1]}`;
    if (parts[2] === 'METADATA.pb' && status === 'A') added.push(family);
    else if (parts[2] === 'METADATA.pb' && status === 'D') removed.push(family);
    else if (/\.(?:ttf|otf)$/i.test(parts[2])) changed.add(family);
  }
  const newOrGone = new Set([...added, ...removed]);
  return { added: added.sort(), removed: removed.sort(), changed: [...changed].filter(family => !newOrGone.has(family)).sort() };
}

/** The family name in a METADATA.pb file, or null. */
export function familyName(metadata) {
  return /^name:\s*"([^"]+)"/m.exec(metadata)?.[1] ?? null;
}

/** An issue body a person can act on. */
export function issueBody({ pinned, latest, added, removed, changed }) {
  const list = items => items.map(item => `- ${item.name ? `${item.name} (\`${item.folder}\`)` : `\`${item.folder ?? item}\``}`).join('\n');
  return [
    `Google's font collection has changed since the version Brightdesk Fonts pins.`,
    '',
    `- Pinned: [\`${pinned.slice(0, 12)}\`](${REPOSITORY}/tree/${pinned})`,
    `- Latest: [\`${latest.slice(0, 12)}\`](${REPOSITORY}/tree/${latest})`,
    '',
    `**New families (${added.length})**`,
    '',
    added.length ? list(added) : 'None.',
    '',
    `**Families with newer font files (${changed.length})**`,
    '',
    changed.length ? list(changed) : 'None.',
    '',
    `**Families removed upstream (${removed.length})**`,
    '',
    removed.length ? list(removed) : 'None.',
    '',
    'To take them in, move `GOOGLE_FONTS_REVISION` in `scripts/import-google-fonts.mjs` and the `vendor/google-fonts` submodule to the latest revision, run `npm run import:release-0.1.0`, `npm run import:free-fonts` and `node scripts/build-download-index.mjs <YYYYMMDD>`, then `npm test` and `npm run verify`. This check changes nothing by itself.'
  ].join('\n');
}

function compare() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'google-fonts-check-'));
  const git = (...args) => execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  try {
    git('init', '-q');
    git('remote', 'add', 'origin', REPOSITORY);
    git('fetch', '-q', '--filter=blob:none', '--depth', '1', 'origin', GOOGLE_FONTS_REVISION);
    git('fetch', '-q', '--filter=blob:none', '--depth', '1', 'origin', 'main');
    const latest = git('rev-parse', 'FETCH_HEAD').trim();
    const summary = summariseChanges(git('diff', '--name-status', '--no-renames', GOOGLE_FONTS_REVISION, latest));
    // Only the small METADATA.pb files of new families are read, for their names.
    const named = summary.added.map(folder => ({ folder, name: familyName(git('show', `${latest}:${folder}/METADATA.pb`)) }));
    return { pinned: GOOGLE_FONTS_REVISION, latest, ...summary, added: named };
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--markdown');
  const result = compare();
  const hasChanges = result.added.length + result.removed.length + result.changed.length > 0;
  if (at >= 0 && args[at + 1] && hasChanges) fs.writeFileSync(args[at + 1], issueBody(result) + '\n');
  process.stdout.write(JSON.stringify({ hasChanges, pinned: result.pinned, latest: result.latest, added: result.added.length, changed: result.changed.length, removed: result.removed.length }) + '\n');
}
