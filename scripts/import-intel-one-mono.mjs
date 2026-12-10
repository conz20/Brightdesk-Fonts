#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';
import { readZipEntries, verifyArchiveDigest } from './import-sil-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE_ROOT = path.join(ROOT, 'vendor', 'intel-one-mono');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'intel-one-mono.json');
const MAX_ARCHIVE_BYTES = 16 * 1024 * 1024;
const ALLOWED_REDIRECT_HOSTS = new Set([
  'github.com',
  'release-assets.githubusercontent.com',
  'objects.githubusercontent.com'
]);

function fail(message) {
  throw new Error('Intel One Mono import: ' + message);
}

function slug(value) {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unnamed';
}

function readManifest(manifestPath, { allowUnpinned = false } = {}) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read source manifest: ' + error.message); }
  if (manifest?.schemaVersion !== 1 ||
      manifest.source?.repository !== 'https://github.com/intel/intel-one-mono' ||
      !/^[a-f0-9]{40}$/.test(String(manifest.source.revision || '')) ||
      manifest.source?.releaseTag !== 'V1.5.0' ||
      manifest.source?.licensePath !== 'OFL.txt' ||
      manifest.source?.authorsPath !== 'AUTHORS.txt' ||
      manifest.source?.contributorsPath !== 'CONTRIBUTORS.txt' ||
      manifest.source?.spdxId !== 'OFL-1.1' ||
      !Array.isArray(manifest.source.reservedFontNames) ||
      !Array.isArray(manifest.expected?.families) || manifest.expected.families.join(',') !== 'Intel One Mono' ||
      manifest.expected?.faceCountPerFormat !== 8 ||
      manifest.expected?.totalFileCount !== 16 ||
      !Array.isArray(manifest.releaseAssets) || manifest.releaseAssets.length !== 2) {
    fail('source manifest is incomplete or unsupported.');
  }
  const expectedFormats = new Set(['otf', 'ttf']);
  for (const asset of manifest.releaseAssets) {
    if (!asset || !expectedFormats.has(asset.format) ||
        asset.assetName !== 'intel-one-mono-' + asset.format + '.zip' ||
        !Number.isSafeInteger(asset.assetId) || asset.assetId <= 0 ||
        !Number.isSafeInteger(asset.assetSize) || asset.assetSize <= 0 ||
        asset.assetSize > MAX_ARCHIVE_BYTES ||
        !/^[a-f0-9]{64}$/.test(String(asset.sha256 || ''))) {
      fail('invalid pinned Intel One Mono release asset.');
    }
    const url = new URL(asset.assetUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' ||
        url.pathname !== '/intel/intel-one-mono/releases/download/V1.5.0/' + asset.assetName) {
      fail('release assets must use the exact official Intel One Mono GitHub release URLs.');
    }
  }
  if (new Set(manifest.releaseAssets.map(asset => asset.format)).size !== 2) {
    fail('both official desktop formats must be present exactly once.');
  }
  if (!allowUnpinned) {
    const pinned = new Map([
      ['otf', { id: 710412836, size: 658858, sha: '6ec64d4fdbaef33f81fe270566368ff0c926bb021f72ac148f2cdec604bd1283' }],
      ['ttf', { id: 710412887, size: 576167, sha: '56b3e208cc3ed1f49a878782a6b1112c88c5b7b5505928ebfd6f7eeabab2ecdc' }]
    ]);
    for (const asset of manifest.releaseAssets) {
      const expected = pinned.get(asset.format);
      if (asset.assetId !== expected.id || asset.assetSize !== expected.size || asset.sha256 !== expected.sha) {
        fail('release manifest differs from the official pinned Intel One Mono V1.5.0 package.');
      }
    }
  }
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned Intel One Mono source directory is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify Intel One Mono source revision: ' + error.message); }
  if (actual !== revision) fail('source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

async function fetchReleaseArchive(asset, fetchImpl) {
  if (typeof fetchImpl !== 'function') fail('a fetch implementation is required for official Intel release archives.');
  const response = await fetchImpl(asset.assetUrl, { redirect: 'follow' });
  if (!response || !response.ok) {
    fail('official Intel release download failed for ' + asset.assetName + ' (HTTP ' + (response?.status ?? 'unknown') + ').');
  }
  let finalUrl;
  try { finalUrl = new URL(response.url || asset.assetUrl); }
  catch { fail('Intel release download ended at an invalid URL.'); }
  if (finalUrl.protocol !== 'https:' || !ALLOWED_REDIRECT_HOSTS.has(finalUrl.hostname)) {
    fail('Intel release download redirected to an unapproved host: ' + finalUrl.hostname);
  }
  const declaredLength = response.headers?.get?.('content-length');
  if (declaredLength && Number(declaredLength) !== asset.assetSize) {
    fail('Intel release content-length does not match the pinned size for ' + asset.assetName + '.');
  }
  let bytes;
  if (response.body?.getReader) {
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > asset.assetSize || received > MAX_ARCHIVE_BYTES) {
        await reader.cancel();
        fail('Intel One Mono archive exceeded its pinned size limit.');
      }
      chunks.push(Buffer.from(value));
    }
    bytes = Buffer.concat(chunks, received);
  } else {
    bytes = Buffer.from(await response.arrayBuffer());
  }
  verifyArchiveDigest(bytes, asset);
  return bytes;
}

function licenseInfo(text, source) {
  if (classifyFontLicense(text) !== 'OFL-1.1' ||
      !['PERMISSION & CONDITIONS', 'TERMINATION', 'DISCLAIMER'].every(section => text.toUpperCase().includes(section))) {
    fail('Intel One Mono source does not contain the complete SIL OFL 1.1 licence.');
  }
  const grant = text.search(/This Font Software is licensed under the SIL Open Font License/i);
  if (grant < 0) fail('Intel One Mono licence is missing its OFL grant.');
  const header = text.slice(0, grant).trim();
  if (!/The Intel One Mono Project Authors/i.test(header)) {
    fail('Intel One Mono licence is missing the original project copyright notice.');
  }
  const names = [];
  const pattern = /Reserved Font Names?\s*([^\r\n]*)/ig;
  let match;
  while ((match = pattern.exec(header))) {
    const line = match[1] || '';
    const quoted = [...line.matchAll(/["']([^"']+)["']/g)].map(item => item[1]);
    if (quoted.length) names.push(...quoted);
    else {
      const plain = line.replace(/[.]\s*$/, '').trim();
      if (plain) names.push(plain);
    }
  }
  const reserved = [...new Set(names)];
  if (source.reservedFontNames.some(name => !reserved.includes(name))) {
    fail('Intel One Mono licence does not match the pinned Reserved Font Name list.');
  }
  return { copyright: header, reserved };
}

function portablePath(value) {
  return value.split('/').every(segment => segment && segment !== '.' && segment !== '..' &&
    !/[\\%?#:"<>|*\x00-\x1f\x7f]/.test(segment) && !/[ .]$/.test(segment) &&
    !/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\..*)?$/i.test(segment));
}

export async function importIntelOneMono({
  sourceRoot = DEFAULT_SOURCE_ROOT,
  manifestPath = DEFAULT_MANIFEST,
  outputRoot,
  catalogueFonts = [],
  dryRun = false,
  fetchImpl = globalThis.fetch,
  requireAll = false,
  allowUnpinned = false
} = {}) {
  if (!outputRoot) fail('an output directory is required.');
  const manifest = readManifest(manifestPath, { allowUnpinned });
  if (!allowUnpinned) verifyPinnedSource(sourceRoot, manifest.source.revision);

  const licenseText = fs.readFileSync(path.join(sourceRoot, manifest.source.licensePath), 'utf8');
  const authorsText = fs.readFileSync(path.join(sourceRoot, manifest.source.authorsPath), 'utf8');
  const contributorsText = fs.readFileSync(path.join(sourceRoot, manifest.source.contributorsPath), 'utf8');
  const license = licenseInfo(licenseText, manifest.source);
  if (!/Intel Corp\./.test(authorsText) || !/Frere-Jones Type/.test(authorsText) || !contributorsText.trim()) {
    fail('Intel One Mono authors or contributors notices are incomplete.');
  }

  const files = [];
  const details = [];
  const seenDigests = new Map();
  for (const font of catalogueFonts) {
    for (const file of font.files || []) seenDigests.set(file.sha256, { family: font.family, file });
  }
  const styleKeysByFormat = new Map([['otf', new Set()], ['ttf', new Set()]]);
  let binaryBytes = 0;

  for (const asset of manifest.releaseAssets) {
    const archive = await fetchReleaseArchive(asset, fetchImpl);
    const entries = readZipEntries(archive);
    const fontEntries = entries.filter(entry => path.posix.extname(entry.name).toLowerCase() === '.' + asset.format);
    if (fontEntries.length !== manifest.expected.faceCountPerFormat) {
      fail(asset.assetName + ' contains ' + fontEntries.length + ' font faces; expected ' + manifest.expected.faceCountPerFormat + '.');
    }
    const archiveKeys = new Set();
    for (const entry of fontEntries) {
      const inspected = inspectFontBinary(entry.data);
      if (!manifest.expected.families.includes(inspected.family)) {
        fail('unexpected internal family "' + inspected.family + '" in ' + entry.name + '.');
      }
      if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
        fail(inspected.postScriptName + ' has restricted or preview/print-only embedding flags.');
      }
      if (!inspected.copyright || !/Intel One Mono Project Authors/i.test(inspected.copyright)) {
        fail(inspected.postScriptName + ' is missing the original Intel One Mono OpenType copyright notice.');
      }
      const styleKey = inspected.style + ':' + inspected.weight;
      if (archiveKeys.has(styleKey)) fail(asset.assetName + ' repeats the same style/weight face.');
      archiveKeys.add(styleKey);
      styleKeysByFormat.get(asset.format).add(styleKey);

      const digest = createHash('sha256').update(entry.data).digest('hex');
      const duplicate = seenDigests.get(digest);
      if (duplicate) {
        if (duplicate.family !== inspected.family) fail('an exact duplicate binary has conflicting family names.');
        fail('an exact duplicate file unexpectedly occurs in the Intel One Mono format packages.');
      }
      const pathName = path.posix.join(
        'assets/fonts',
        'intel-one-mono',
        asset.format,
        digest.slice(0, 12) + '.' + asset.format
      );
      if (!portablePath(pathName)) fail('unsafe font output path for ' + entry.name + '.');
      const faceId = 'intel-one-mono-' + slug(inspected.style) + '-' + inspected.weight;
      const face = {
        id: faceId,
        style: inspected.style,
        weight: inspected.weight,
        italic: inspected.italic,
        oblique: inspected.oblique,
        axes: inspected.axes
      };
      files.push({ path: pathName, format: asset.format, sha256: digest, face });
      details.push({
        path: pathName,
        fullName: inspected.fullName,
        postScriptName: inspected.postScriptName,
        fontVersion: inspected.version,
        copyright: inspected.copyright,
        features: inspected.features,
        layoutFeatures: inspected.layoutFeatures,
        scripts: inspected.scripts,
        unicodeCoverage: inspected.unicodeCoverage,
        documentEmbeddingFlags: inspected.documentEmbeddingFlags,
        axes: inspected.axes,
        styleWeightKey: styleKey,
        sourceArchive: asset.assetName,
        sourceArchivePath: entry.name
      });
      seenDigests.set(digest, { family: inspected.family, file: files.at(-1) });
      binaryBytes += entry.data.length;
    }
  }

  for (const format of ['otf', 'ttf']) {
    const keys = styleKeysByFormat.get(format);
    if (keys.size !== manifest.expected.faceCountPerFormat) fail(format.toUpperCase() + ' package does not contain all unique style/weight pairs.');
    for (const style of ['normal', 'italic']) {
      for (const weight of [300, 400, 500, 700]) {
        if (!keys.has(style + ':' + weight)) fail(format.toUpperCase() + ' package is missing ' + style + ' weight ' + weight + '.');
      }
    }
  }
  if (files.length !== manifest.expected.totalFileCount) {
    fail('Intel One Mono import did not retain all pinned OTF and TTF faces.');
  }

  const id = 'intel-one-mono';
  const family = manifest.expected.families[0];
  const axes = files.flatMap(file => file.face.axes);
  const uniqueAxes = [...new Map(axes.map(axis => [axis.tag, axis])).values()];
  const font = {
    id,
    family,
    version: 'intel-one-mono-' + manifest.source.releaseTag,
    source: {
      name: 'Intel One Mono official release ' + manifest.source.releaseTag,
      url: manifest.source.repository + '/releases/tag/' + manifest.source.releaseTag,
      retrievedAt: manifest.source.retrievedAt
    },
    license: {
      spdxId: 'OFL-1.1',
      textFile: 'licenses/intel-one-mono/OFL.txt',
      licenseUrl: manifest.source.repository + '/blob/' + manifest.source.releaseTag + '/OFL.txt',
      copyright: license.copyright,
      author: 'Intel Corp. and Frere-Jones Type; see retained AUTHORS.txt and CONTRIBUTORS.txt.',
      redistributionAllowed: true,
      embeddingAllowed: true,
      modificationAllowed: true,
      reservedFontName: license.reserved.length > 0
    },
    styles: [...new Set(files.map(file => file.face.style))].sort(),
    scripts: [...new Set(details.flatMap(item => item.scripts))].sort(),
    files
  };
  const detail = {
    id,
    family,
    category: 'Monospace',
    collections: makeCollections(family, 'Monospace', uniqueAxes, font.scripts),
    sourceRelease: manifest.source.releaseTag,
    sourceRevision: manifest.source.revision,
    reservedFontNames: license.reserved,
    authors: authorsText,
    contributors: contributorsText,
    files: details
  };

  if (!dryRun) {
    const entryByDigest = new Map();
    for (const asset of manifest.releaseAssets) {
      const archive = await fetchReleaseArchive(asset, fetchImpl);
      const entries = readZipEntries(archive);
      for (const entry of entries) {
        if (path.posix.extname(entry.name).toLowerCase() !== '.' + asset.format) continue;
        const digest = createHash('sha256').update(entry.data).digest('hex');
        entryByDigest.set(digest, entry.data);
      }
    }
    for (const file of files) {
      const destination = path.join(outputRoot, ...file.path.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, entryByDigest.get(file.sha256), { flag: 'wx' });
    }
    const notices = [
      { name: 'OFL.txt', content: licenseText },
      { name: 'AUTHORS.txt', content: authorsText },
      { name: 'CONTRIBUTORS.txt', content: contributorsText }
    ];
    for (const notice of notices) {
      const destination = path.join(outputRoot, 'licenses', 'intel-one-mono', notice.name);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      if (fs.existsSync(destination)) {
        if (fs.readFileSync(destination, 'utf8') !== notice.content) fail('existing Intel One Mono notice differs from the pinned source: ' + notice.name);
      } else fs.writeFileSync(destination, notice.content, { flag: 'wx' });
    }
  }
  return {
    fonts: [font],
    details: [detail],
    imported: [{ family, fileCount: files.length, formats: ['otf', 'ttf'], version: manifest.source.releaseTag }],
    skipped: [],
    familyCount: 1,
    fileCount: files.length,
    binaryBytes
  };
}
