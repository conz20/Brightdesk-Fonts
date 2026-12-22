#!/usr/bin/env node
/**
 * Build catalogue/download-index.json from the two verified packs.
 *
 * Run `npm run import:release-0.1.0`, then `npm run import:free-fonts`, first. Each entry is matched back to the
 * exact file at the pinned upstream commit by SHA-256, so an address is only
 * published when it is known to serve the reviewed bytes.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOWNLOAD_INDEX_FORMAT, canonicalFamilyName, validateDownloadIndex } from '../src/download-index.mjs';
import { OFFICIAL_FONT_SOURCES, officialFileUrl } from '../src/official-sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKS = ['google-fonts-0.1.0', 'free-fonts'].map(name => path.join(ROOT, 'generated', name));
const OUTPUT = path.join(ROOT, 'catalogue', 'download-index.json');
const LICENCE_FILES = /(?:^|\/)(?:OFL|UFL|LICEN[CS]E|COPYING)(?:\.txt)?$/i;
// These draw blanks, blocks or barcodes instead of letters, so they suit no language.
const NOT_FOR_READING = /^(?:Adobe Blank|Flow (?:Block|Circular|Rounded)|Redacted|Libre Barcode)/;
const VENDOR_FOLDERS = { 'sil-global': 'sil-font-library', 'maple-mono': 'maple-font' };
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function upstream(directory, repository) {
  const git = (...args) => execFileSync('git', ['-C', path.join(ROOT, 'vendor', directory), ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const revision = git('rev-parse', 'HEAD').trim();
  const byDigest = new Map();
  for (const file of git('ls-files', '-z').split('\0')) {
    if (!/\.(?:ttf|otf)$/i.test(file) && !LICENCE_FILES.test(file)) continue;
    const local = path.join(ROOT, 'vendor', directory, file);
    if (!fs.existsSync(local)) continue; // A large source may be checked out in part.
    const key = digest(fs.readFileSync(local));
    byDigest.set(key, [...(byDigest.get(key) ?? []), file]);
  }
  return {
    urlFor(key, preferredDirectory) {
      const matches = byDigest.get(key);
      const match = matches?.find(file => file.startsWith(preferredDirectory)) ?? matches?.[0];
      return match ? officialFileUrl(repository, revision, match) : null;
    }
  };
}

export function buildDownloadIndex({ catalogueVersion }) {
  const entries = PACKS.flatMap(pack => {
    const details = new Map(readJson(path.join(pack, 'catalogue', 'font-details.json')).families.map(item => [item.id, item]));
    return readJson(path.join(pack, 'catalogue', 'fonts.json')).fonts.map(font => ({ pack, font, detail: details.get(font.id) }));
  }).sort((a, b) => a.font.family.localeCompare(b.font.family, 'en'));
  const bundled = new Set(readJson(path.join(ROOT, 'catalogue', 'fonts.json')).fonts.map(font => canonicalFamilyName(font.family)));
  const sources = OFFICIAL_FONT_SOURCES.map(source => upstream(VENDOR_FOLDERS[source.id] ?? source.id, source.repository));
  const locate = (key, directory) => sources.map(source => source.urlFor(key, directory)).find(Boolean);
  const families = [];
  const unavailable = [];
  for (const { pack, font, detail } of entries) {
    if (bundled.has(canonicalFamilyName(font.family))) continue;
    const upstreamDirectory = font.source.url.split('/').slice(7).join('/') + '/';
    const licenceDigest = digest(fs.readFileSync(path.join(pack, font.license.textFile)));
    const textUrl = locate(licenceDigest, upstreamDirectory);
    const files = font.files.map(file => ({
      path: file.path, format: file.format, sha256: file.sha256,
      size: fs.statSync(path.join(pack, file.path)).size,
      url: locate(file.sha256, upstreamDirectory),
      fullName: detail.files.find(item => item.path === file.path)?.fullName || font.family,
      face: file.face
    }));
    if (!textUrl || files.some(file => !file.url)) {
      unavailable.push(font.family);
      continue;
    }
    families.push({
      id: font.id, family: font.family, version: font.version,
      category: detail.category ?? 'Other', collections: detail.collections ?? [], scripts: NOT_FOR_READING.test(font.family) ? ['Symbols'] : font.scripts,
      source: { name: font.source.name, url: font.source.url },
      license: {
        spdxId: font.license.spdxId, licenseUrl: font.license.licenseUrl, copyright: font.license.copyright, author: font.license.author,
        reservedFontName: font.license.reservedFontName, textUrl, textSha256: licenceDigest
      },
      files
    });
  }
  return { index: validateDownloadIndex({ format: DOWNLOAD_INDEX_FORMAT, schemaVersion: 1, catalogueVersion, families }), unavailable };
}

/** One family per line keeps the file small while leaving reviewable diffs. */
export function serialiseDownloadIndex({ families, ...header }) {
  return JSON.stringify(header).slice(0, -1) + ',"families":[\n' + families.map(family => JSON.stringify(family)).join(',\n') + '\n]}\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const catalogueVersion = Number(process.argv[2]);
  if (!Number.isSafeInteger(catalogueVersion) || catalogueVersion < 20260101) {
    console.error('Usage: build-download-index.mjs <catalogue version as YYYYMMDD>');
    process.exitCode = 1;
  } else {
    const { index, unavailable } = buildDownloadIndex({ catalogueVersion });
    fs.writeFileSync(OUTPUT, serialiseDownloadIndex(index));
    console.log(`Wrote ${index.families.length} families, ${index.families.reduce((sum, item) => sum + item.files.length, 0)} files, ${fs.statSync(OUTPUT).size} bytes.`);
    console.log('Not individually downloadable from a pinned address: ' + (unavailable.join(', ') || 'none'));
  }
}
