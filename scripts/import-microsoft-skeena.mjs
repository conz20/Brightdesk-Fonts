#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';
import { readZipEntries, verifyArchiveDigest } from './import-sil-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE_ROOT = path.join(ROOT, 'vendor', 'microsoft-skeena');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'microsoft-skeena.json');
const MAX_ARCHIVE_BYTES = 128 * 1024 * 1024;
const ALLOWED_REDIRECT_HOSTS = new Set([
  'github.com',
  'release-assets.githubusercontent.com',
  'objects.githubusercontent.com'
]);

function fail(message) {
  throw new Error('Microsoft Skeena import: ' + message);
}

function slug(value) {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unnamed';
}

function readManifest(manifestPath, { allowUnpinned = false } = {}) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read source manifest: ' + error.message); }
  const release = manifest?.release;
  if (manifest?.schemaVersion !== 1 ||
      manifest.source?.repository !== 'https://github.com/microsoft/Skeena-Indigenous-Typeface' ||
      !/^[a-f0-9]{40}$/.test(String(manifest.source.revision || '')) ||
      manifest.source?.releaseTag !== 'v1.04' ||
      manifest.source?.licensePath !== 'LICENSE' ||
      manifest.source?.spdxId !== 'OFL-1.1' ||
      !Array.isArray(manifest.source.reservedFontNames) ||
      !Array.isArray(manifest.expected?.families) || manifest.expected.families.length === 0 ||
      !Number.isInteger(manifest.expected.ttfFaceCount) ||
      !release || release.assetName !== 'fonts.zip' ||
      !Number.isSafeInteger(release.assetId) || release.assetId <= 0 ||
      !Number.isSafeInteger(release.assetSize) || release.assetSize <= 0 ||
      !/^[a-f0-9]{64}$/.test(String(release.sha256 || ''))) {
    fail('source manifest is incomplete.');
  }
  if (!allowUnpinned && (
      release.assetId !== 286457400 ||
      release.assetSize !== 2221878 ||
      release.sha256 !== '42277a7d18624931bad2e207cc383d55fd3edd34cc2e95ae52b2f462c20ce2a6')) {
    fail('source manifest does not match the reviewed Microsoft v1.04 release archive.');
  }
  const url = new URL(release.assetUrl);
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' ||
      url.pathname !== '/microsoft/Skeena-Indigenous-Typeface/releases/download/v1.04/fonts.zip') {
    fail('release asset must use the exact official Microsoft GitHub release URL.');
  }
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned Microsoft Skeena source directory is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify Microsoft Skeena source revision: ' + error.message); }
  if (actual !== revision) fail('source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

const MAX_FETCH_ATTEMPTS = 3;
const RETRYABLE_HTTP_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);
const TRANSIENT_NETWORK_CODES = new Set([
  'ECONNRESET', 'ECONNREFUSED', 'EPIPE', 'ETIMEDOUT', 'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET'
]);

function isTransientNetworkError(error) {
  let current = error;
  for (let depth = 0; current && depth < 4; depth += 1) {
    if (TRANSIENT_NETWORK_CODES.has(current.code)) return true;
    if (current.name === 'TypeError' &&
        /fetch failed|network|socket|connection|terminated|timed out/i.test(String(current.message || ''))) {
      return true;
    }
    current = current.cause;
  }
  return false;
}

async function fetchReleaseArchive(release, fetchImpl, sleepImpl) {
  if (typeof fetchImpl !== 'function') fail('a fetch implementation is required for the official release archive.');
  if (typeof sleepImpl !== 'function') fail('a retry delay implementation is required for the official release archive.');

  let lastTransientError;
  for (let attempt = 1; attempt <= MAX_FETCH_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetchImpl(release.assetUrl, { redirect: 'follow' });
      if (!response) fail('official Microsoft release download returned no response.');
      if (!response.ok) {
        if (RETRYABLE_HTTP_STATUSES.has(response.status) && attempt < MAX_FETCH_ATTEMPTS) {
          lastTransientError = new Error('official Microsoft release download returned HTTP ' + response.status + '.');
          try { await response.body?.cancel?.(); } catch { /* Release the response when possible. */ }
          await sleepImpl(250 * (2 ** (attempt - 1)));
          continue;
        }
        fail('official Microsoft release download failed (HTTP ' + (response.status ?? 'unknown') + ').');
      }

      let finalUrl;
      try { finalUrl = new URL(response.url || release.assetUrl); }
      catch { fail('Microsoft release download ended at an invalid URL.'); }
      if (finalUrl.protocol !== 'https:' || !ALLOWED_REDIRECT_HOSTS.has(finalUrl.hostname)) {
        fail('Microsoft release download redirected to an unapproved host: ' + finalUrl.hostname);
      }
      const declaredLength = response.headers?.get?.('content-length');
      if (declaredLength && Number(declaredLength) !== release.assetSize) {
        fail('Microsoft release content-length does not match the pinned asset size.');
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
          if (received > release.assetSize || received > MAX_ARCHIVE_BYTES) {
            try { await reader.cancel(); } catch { /* The oversized response is already rejected. */ }
            fail('Microsoft Skeena archive exceeded its pinned size limit.');
          }
          chunks.push(Buffer.from(value));
        }
        bytes = Buffer.concat(chunks, received);
      } else {
        bytes = Buffer.from(await response.arrayBuffer());
      }
      // Integrity, source-host and metadata failures are deliberate hard stops, not retryable network errors.
      verifyArchiveDigest(bytes, release);
      return bytes;
    } catch (error) {
      if (!isTransientNetworkError(error) || attempt === MAX_FETCH_ATTEMPTS) throw error;
      lastTransientError = error;
      await sleepImpl(250 * (2 ** (attempt - 1)));
    }
  }
  throw lastTransientError || new Error('Microsoft Skeena release download failed after bounded retries.');
}

function licenceInfo(text, source) {
  if (classifyFontLicense(text) !== 'OFL-1.1' ||
      !['PERMISSION & CONDITIONS', 'TERMINATION', 'DISCLAIMER'].every(section => text.toUpperCase().includes(section))) {
    fail('Microsoft Skeena source does not contain the complete SIL OFL 1.1 licence.');
  }
  const header = text.split(/SIL OPEN FONT LICENSE Version 1\.1/i)[0] || '';
  if (!/Microsoft Corporation/i.test(header)) fail('Microsoft Skeena licence is missing the Microsoft copyright notice.');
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
    fail('Microsoft Skeena licence does not match the pinned Reserved Font Name list.');
  }
  return {
    copyright: [...new Set(header.split(/\r?\n/).map(line => line.trim()).filter(Boolean))].join('\n'),
    reserved
  };
}

function portablePath(value) {
  return value.split('/').every(segment => segment && segment !== '.' && segment !== '..' &&
    !/[\\%?#:"<>|*\x00-\x1f\x7f]/.test(segment) && !/[ .]$/.test(segment) &&
    !/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\..*)?$/i.test(segment));
}

export async function importMicrosoftSkeena({
  sourceRoot = DEFAULT_SOURCE_ROOT,
  manifestPath = DEFAULT_MANIFEST,
  outputRoot,
  catalogueFonts = [],
  dryRun = false,
  fetchImpl = globalThis.fetch,
  sleepImpl = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)),
  requireAll = false,
  allowUnpinned = false
} = {}) {
  if (!outputRoot) fail('an output directory is required.');
  const manifest = readManifest(manifestPath, { allowUnpinned });
  if (!allowUnpinned) verifyPinnedSource(sourceRoot, manifest.source.revision);
  const licenseText = fs.readFileSync(path.join(sourceRoot, manifest.source.licensePath), 'utf8');
  const license = licenceInfo(licenseText, manifest.source);

  const archive = await fetchReleaseArchive(manifest.release, fetchImpl, sleepImpl);
  const entries = readZipEntries(archive);
  const isAppleDoubleMetadata = entry => {
    const segments = entry.name.split('/');
    return segments.includes('__MACOSX') || path.posix.basename(entry.name).startsWith('._');
  };
  const ignoredArchiveMetadataCount = entries.filter(isAppleDoubleMetadata).length;
  const fontEntries = entries.filter(entry =>
    path.posix.extname(entry.name).toLowerCase() === '.ttf' && !isAppleDoubleMetadata(entry)
  );
  if (fontEntries.length < manifest.expected.ttfFaceCount) {
    fail('official release contains only ' + fontEntries.length + ' non-metadata TTF entries; expected at least ' + manifest.expected.ttfFaceCount + '.');
  }

  const expectedFamilies = new Set(manifest.expected.families);
  const files = [];
  const details = [];
  const seenDigests = new Map();
  const copyPlan = [];
  let duplicateBinaryCount = 0;
  for (const font of catalogueFonts) {
    for (const file of font.files || []) seenDigests.set(file.sha256, { family: font.family, file });
  }
  const styles = new Set();
  const scripts = new Set();
  let binaryBytes = 0;
  for (const entry of fontEntries) {
    let inspected;
    try {
      inspected = inspectFontBinary(entry.data);
    } catch (error) {
      fail('cannot inspect official font entry "' + entry.name + '": ' +
        (error instanceof Error ? error.message : 'unknown binary error'));
    }
    if (!expectedFamilies.has(inspected.family)) {
      fail('unexpected internal family "' + inspected.family + '" in ' + entry.name + '.');
    }
    if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
      fail(inspected.postScriptName + ' has restricted or preview/print-only embedding flags.');
    }
    if (!inspected.copyright || !/Microsoft Corporation/i.test(inspected.copyright)) {
      fail(inspected.postScriptName + ' is missing the expected Microsoft OpenType copyright notice.');
    }
    const digest = createHash('sha256').update(entry.data).digest('hex');
    const prior = seenDigests.get(digest);
    if (prior) {
      if (prior.family !== inspected.family) fail('an exact duplicate font binary has conflicting family names.');
      duplicateBinaryCount += 1;
      continue;
    }
    const assetPath = path.posix.join('assets/fonts', 'microsoft-skeena', slug(inspected.family), digest.slice(0, 12) + '.ttf');
    if (!portablePath(assetPath)) fail('unsafe output path for ' + entry.name + '.');
    const faceId = 'microsoft-skeena-' + slug(inspected.family) + '-' + digest.slice(0, 12);
    const face = {
      id: faceId,
      style: inspected.style,
      weight: inspected.weight,
      italic: inspected.italic,
      oblique: inspected.oblique,
      axes: inspected.axes
    };
    files.push({ path: assetPath, format: 'ttf', sha256: digest, face });
    copyPlan.push({ path: assetPath, data: entry.data });
    details.push({
      path: assetPath,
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
      sourceArchivePath: entry.name
    });
    styles.add(inspected.style);
    inspected.scripts.forEach(script => scripts.add(script));
    seenDigests.set(digest, { family: inspected.family, file: files.at(-1) });
    binaryBytes += entry.data.length;
  }

  if (files.length !== manifest.expected.ttfFaceCount) {
    fail('one or more exact font binaries were duplicated or omitted; the expected complete face set was not retained.');
  }
  const fontRecords = [];
  const detailRecords = [];
  for (const family of expectedFamilies) {
    const familyFiles = files.filter(file => details.find(detail => detail.path === file.path));
    const familyDetails = details.filter(detail => familyFiles.some(file => file.path === detail.path));
    if (!familyFiles.length) fail('expected family "' + family + '" has no validated font files.');
    const id = 'microsoft-skeena-' + slug(family);
    fontRecords.push({
      id,
      family,
      version: 'microsoft-skeena-' + manifest.source.releaseTag,
      source: {
        name: 'Microsoft Skeena Indigenous official release ' + manifest.source.releaseTag,
        url: manifest.release.assetUrl,
        retrievedAt: manifest.source.retrievedAt
      },
      license: {
        spdxId: 'OFL-1.1',
        textFile: manifest.source.licenseTextFile,
        licenseUrl: manifest.source.repository + '/blob/' + manifest.source.releaseTag + '/LICENSE',
        copyright: license.copyright,
        author: 'Microsoft Corporation; see full original copyright and contributor credits in the retained licence and source documentation.',
        redistributionAllowed: true,
        embeddingAllowed: true,
        modificationAllowed: true,
        reservedFontName: license.reserved.length > 0
      },
      styles: [...new Set(familyFiles.map(file => file.face.style))].sort(),
      scripts: [...new Set(familyDetails.flatMap(detail => detail.scripts))].sort(),
      files: familyFiles
    });
    const axes = familyFiles.flatMap(file => file.face.axes);
    const uniqueAxes = [...new Map(axes.map(axis => [axis.tag, axis])).values()];
    detailRecords.push({
      id,
      family,
      category: 'Sans Serif',
      collections: makeCollections(family, 'Sans Serif', uniqueAxes, [...scripts]),
      sourceRelease: manifest.source.releaseTag,
      sourceRevision: manifest.source.revision,
      reservedFontNames: license.reserved,
      files: familyDetails
    });
  }

  if (!dryRun) {
    for (const item of copyPlan) {
      const destination = path.join(outputRoot, ...item.path.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, item.data, { flag: 'wx' });
    }
    const destination = path.join(outputRoot, ...manifest.source.licenseTextFile.split('/'));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    if (fs.existsSync(destination)) {
      if (fs.readFileSync(destination, 'utf8') !== licenseText) fail('existing Microsoft Skeena licence differs from the pinned source text.');
    } else fs.writeFileSync(destination, licenseText, { flag: 'wx' });
  }
  return {
    fonts: fontRecords,
    details: detailRecords,
    imported: [{ familyCount: fontRecords.length, fileCount: files.length, version: manifest.source.releaseTag }],
    skipped: [],
    familyCount: fontRecords.length,
    fileCount: files.length,
    binaryBytes,
    duplicateBinaryCount,
    ignoredArchiveMetadataCount
  };
}
