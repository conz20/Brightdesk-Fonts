#!/usr/bin/env node
/**
 * Build catalogue/download-index.json from the verified release pack.
 *
 * Run `npm run import:release-0.1.0` first. Each entry is matched back to the
 * exact file at the pinned upstream commit by SHA-256, so an address is only
 * published when it is known to serve the reviewed bytes.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOWNLOAD_INDEX_FORMAT, canonicalFamilyName, validateDownloadIndex } from '../src/download-index.mjs';
import { officialFileUrl } from '../src/official-sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACK = path.join(ROOT, 'generated', 'google-fonts-0.1.0');
const OUTPUT = path.join(ROOT, 'catalogue', 'download-index.json');
const LICENCE_FILES = /(?:^|\/)(?:OFL|UFL|LICENSE|COPYING)(?:\.txt)?$/i;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function upstream(directory, repository) {
  const git = (...args) => execFileSync('git', ['-C', path.join(ROOT, 'vendor', directory), ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const revision = git('rev-parse', 'HEAD').trim();
  const byDigest = new Map();
  for (const file of git('ls-files', '-z').split('\0')) {
    if (!/\.(?:ttf|otf)$/i.test(file) && !LICENCE_FILES.test(file)) continue;
    const key = digest(fs.readFileSync(path.join(ROOT, 'vendor', directory, file)));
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
  const fonts = readJson(path.join(PACK, 'catalogue', 'fonts.json')).fonts;
  const details = new Map(readJson(path.join(PACK, 'catalogue', 'font-details.json')).families.map(item => [item.id, item]));
  const bundled = new Set(readJson(path.join(ROOT, 'catalogue', 'fonts.json')).fonts.map(font => canonicalFamilyName(font.family)));
  const sources = [
    upstream('google-fonts', 'google/fonts'),
    upstream('microsoft-cascadia-code', 'microsoft/cascadia-code'),
    upstream('microsoft-skeena', 'microsoft/Skeena-Indigenous-Typeface')
  ];
  const locate = (key, directory) => sources.map(source => source.urlFor(key, directory)).find(Boolean);
  const families = [];
  const unavailable = [];
  for (const font of fonts) {
    if (bundled.has(canonicalFamilyName(font.family))) continue;
    const detail = details.get(font.id);
    const upstreamDirectory = font.source.url.split('/').slice(7).join('/') + '/';
    const licenceDigest = digest(fs.readFileSync(path.join(PACK, font.license.textFile)));
    const textUrl = locate(licenceDigest, upstreamDirectory);
    const files = font.files.map(file => ({
      path: file.path, format: file.format, sha256: file.sha256,
      size: fs.statSync(path.join(PACK, file.path)).size,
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
      category: detail.category ?? 'Other', collections: detail.collections ?? [], scripts: font.scripts,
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
