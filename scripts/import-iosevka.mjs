#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';
import { readZipEntries, verifyArchiveDigest } from './import-sil-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE_ROOT = path.join(ROOT, 'vendor', 'iosevka');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'iosevka.json');
const MAX_ARCHIVE_BYTES = 256 * 1024 * 1024;
const ALLOWED_REDIRECT_HOSTS = new Set([
  'github.com',
  'release-assets.githubusercontent.com',
  'objects.githubusercontent.com'
]);

function fail(message) {
  throw new Error('Iosevka import: ' + message);
}

function slug(value) {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unnamed';
}

function readManifest(manifestPath) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read source manifest: ' + error.message); }
  if (manifest?.schemaVersion !== 1 ||
      manifest.source?.repository !== 'https://github.com/be5invis/Iosevka' ||
      !/^[a-f0-9]{40}$/.test(String(manifest.source.revision || '')) ||
      manifest.source?.releaseTag !== 'v34.9.1' ||
      manifest.source?.licensePath !== 'LICENSE.md' ||
      manifest.source?.spdxId !== 'OFL-1.1' ||
      !Array.isArray(manifest.releaseAssets) || manifest.releaseAssets.length === 0) {
    fail('source manifest is incomplete or unsupported.');
  }
  const seenIds = new Set();
  const seenNames = new Set();
  for (const release of manifest.releaseAssets) {
    if (!release || typeof release.assetName !== 'string' ||
        !/^PkgTTF-[A-Za-z0-9]+-34\.9\.1\.zip$/.test(release.assetName) ||
        !Number.isSafeInteger(release.assetId) || release.assetId <= 0 ||
        !Number.isSafeInteger(release.assetSize) || release.assetSize <= 0 ||
        release.assetSize > MAX_ARCHIVE_BYTES ||
        !/^[a-f0-9]{64}$/.test(String(release.sha256 || '')) ||
        typeof release.assetUrl !== 'string') {
      fail('invalid pinned Iosevka release asset record.');
    }
    const url = new URL(release.assetUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' ||
        url.pathname !== '/be5invis/Iosevka/releases/download/' + manifest.source.releaseTag + '/' + release.assetName) {
      fail('Iosevka release assets must use the exact official pinned GitHub release URL.');
    }
    if (seenIds.has(release.assetId) || seenNames.has(release.assetName)) {
      fail('duplicate Iosevka release asset ID or name.');
    }
    seenIds.add(release.assetId);
    seenNames.add(release.assetName);
  }
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned Iosevka source directory is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify the Iosevka source revision: ' + error.message); }
  if (actual !== revision) fail('source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

async function fetchReleaseArchive(release, fetchImpl) {
  if (typeof fetchImpl !== 'function') fail('a fetch implementation is required for official release archives.');
  const response = await fetchImpl(release.assetUrl, { redirect: 'follow' });
  if (!response || !response.ok) {
    fail('official release download failed for ' + release.assetName + ' (HTTP ' + (response?.status ?? 'unknown') + ').');
  }
  let finalUrl;
  try { finalUrl = new URL(response.url || release.assetUrl); }
  catch { fail('official release download ended at an invalid URL.'); }
  if (finalUrl.protocol !== 'https:' || !ALLOWED_REDIRECT_HOSTS.has(finalUrl.hostname)) {
    fail('official release download redirected to an unapproved host: ' + finalUrl.hostname);
  }
  const declaredLength = response.headers?.get?.('content-length');
  if (declaredLength && Number(declaredLength) !== release.assetSize) {
    fail('official release content-length does not match the pinned archive size for ' + release.assetName + '.');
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
        await reader.cancel();
        fail('release download exceeded the pinned size limit for ' + release.assetName + '.');
      }
      chunks.push(Buffer.from(value));
    }
    bytes = Buffer.concat(chunks, received);
  } else {
    bytes = Buffer.from(await response.arrayBuffer());
  }
  verifyArchiveDigest(bytes, { assetSize: release.assetSize, sha256: release.sha256 });
  return bytes;
}

function validateLicense(text) {
  if (classifyFontLicense(text) !== 'OFL-1.1' ||
      !['Permission & Conditions', 'Termination', 'Disclaimer'].every(section => text.toLowerCase().includes(section.toLowerCase()))) {
    fail('the pinned Iosevka source does not contain the complete SIL OFL 1.1 licence text.');
  }
  const licenceStart = text.search(/This Font Software is licensed under the SIL Open Font License/i);
  if (licenceStart < 0) fail('Iosevka licence is missing its OFL grant statement.');
  const copyright = text.slice(0, licenceStart).trim();
  if (!/Renzhi Li/i.test(copyright)) fail('Iosevka licence is missing the original author/copyright notice.');
  const reservedFontNames = [];
  const pattern = /Reserved Font Name?s?\s*([^\r\n]*)/ig;
  let match;
  while ((match = pattern.exec(copyright))) {
    const line = match[1] || '';
    const quoted = [...line.matchAll(/["']([^"']+)["']/g)].map(item => item[1]);
    reservedFontNames.push(...quoted);
  }
  return { copyright, reservedFontNames: [...new Set(reservedFontNames)] };
}

function fontFilePathSafe(value) {
  const segments = value.split('/');
  return segments.every(segment => segment && segment !== '.' && segment !== '..' &&
    !/[\\%?#:"<>|*\x00-\x1f\x7f]/.test(segment) && !/[ .]$/.test(segment) &&
    !/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\..*)?$/i.test(segment));
}

export async function importIosevka({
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
  const manifest = readManifest(manifestPath);
  if (!allowUnpinned) verifyPinnedSource(sourceRoot, manifest.source.revision);
  const licensePath = path.join(sourceRoot, manifest.source.licensePath);
  if (!fs.existsSync(licensePath) || !fs.statSync(licensePath).isFile()) {
    fail('pinned Iosevka source licence file is missing.');
  }
  const licenseText = fs.readFileSync(licensePath, 'utf8');
  const licenseHeader = validateLicense(licenseText);

  const fontsByFamily = new Map();
  const detailsByFamily = new Map();
  const seenDigests = new Map();
  for (const font of catalogueFonts) {
    for (const file of font.files || []) {
      if (!seenDigests.has(file.sha256)) seenDigests.set(file.sha256, { family: font.family, id: font.id, file });
    }
  }

  const imported = [];
  const skipped = [];
  let binaryBytes = 0;
  for (const release of manifest.releaseAssets) {
    try {
      const archive = await fetchReleaseArchive(release, fetchImpl);
      const entries = readZipEntries(archive);
      const fontEntries = entries.filter(entry => path.posix.extname(entry.name).toLowerCase() === '.ttf');
      if (!fontEntries.length) fail(release.assetName + ' contains no desktop TTF files.');

      let packageFileCount = 0;
      const stagedByFamily = new Map();
      const packageDigests = new Map();
      for (const entry of fontEntries) {
        const inspected = inspectFontBinary(entry.data);
        if (!inspected.family) fail(release.assetName + ' contains a font with no internal family name: ' + entry.name);
        if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
          fail(inspected.postScriptName + ' has restricted or preview/print-only embedding in OS/2 fsType.');
        }
        if (!inspected.copyright) fail(inspected.postScriptName + ' is missing its embedded OpenType copyright notice.');
        const digest = createHash('sha256').update(entry.data).digest('hex');
        const familyId = 'iosevka-' + slug(inspected.family);
        const globalDuplicate = seenDigests.get(digest);
        if (globalDuplicate) {
          if (globalDuplicate.family !== inspected.family) {
            fail('exact duplicate binary has conflicting internal family metadata (' + globalDuplicate.family + ' vs ' + inspected.family + ').');
          }
          continue;
        }
        const packageDuplicate = packageDigests.get(digest);
        if (packageDuplicate) {
          if (packageDuplicate !== inspected.family) {
            fail('exact duplicate binary has conflicting internal family metadata within one package (' + packageDuplicate + ' vs ' + inspected.family + ').');
          }
          continue;
        }
        packageDigests.set(digest, inspected.family);

        const assetPath = path.posix.join(
          'assets/fonts',
          'iosevka',
          slug(inspected.family),
          slug(release.packageFamily),
          digest.slice(0, 12) + '.ttf'
        );
        if (!fontFilePathSafe(assetPath)) fail('unsafe generated font output path: ' + assetPath);
        const faceId = familyId + '-' + digest.slice(0, 12);
        const face = {
          id: faceId,
          style: inspected.style,
          weight: inspected.weight,
          italic: inspected.italic,
          oblique: inspected.oblique,
          axes: inspected.axes
        };
        const file = { path: assetPath, format: 'ttf', sha256: digest, face };
        const detail = {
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
          sourceArchive: release.assetName,
          sourceArchivePath: entry.name
        };
        const record = stagedByFamily.get(inspected.family) || [];
        record.push({ file, detail, bytes: entry.data });
        stagedByFamily.set(inspected.family, record);
      }

      for (const [family, records] of stagedByFamily) {
        const familyId = 'iosevka-' + slug(family);
        const old = fontsByFamily.get(family) || catalogueFonts.find(font => font.family === family);
        if (old && old.license?.spdxId !== 'OFL-1.1') {
          fail('existing family "' + family + '" has a different licence and cannot be merged automatically.');
        }
        const existingFiles = old ? structuredClone(old.files || []) : [];
        const existingDetails = old ? (structuredClone(detailsByFamily.get(family)?.files || [])) : [];
        const newFiles = records.map(record => record.file);
        const combinedFiles = [...existingFiles];
        const familyDigests = new Set(combinedFiles.map(file => file.sha256));
        for (const file of newFiles) if (!familyDigests.has(file.sha256)) combinedFiles.push(file);
        const fileDetails = [...existingDetails];
        const knownPaths = new Set(fileDetails.map(file => file.path));
        for (const record of records) if (!knownPaths.has(record.detail.path)) fileDetails.push(record.detail);
        const scripts = [...new Set([
          ...(old?.scripts || []),
          ...records.flatMap(record => record.detail.scripts)
        ])].sort();
        const styles = [...new Set([
          ...(old?.styles || []),
          ...records.map(record => record.file.face.style)
        ])].sort();
        const familyFiles = combinedFiles;
        const axes = familyFiles.flatMap(file => file.face.axes || []);
        const uniqueAxes = [...new Map(axes.map(axis => [axis.tag, axis])).values()];
        const license = old?.license?.spdxId === 'OFL-1.1'
          ? { ...old.license, copyright: [...new Set([old.license.copyright, licenseHeader.copyright].filter(Boolean))].join('\n') }
          : {
              spdxId: 'OFL-1.1',
              textFile: 'licenses/iosevka/LICENSE.md',
              licenseUrl: manifest.source.repository + '/blob/' + manifest.source.releaseTag + '/LICENSE.md',
              copyright: licenseHeader.copyright,
              author: 'Renzhi Li (Belleve Invis)',
              redistributionAllowed: true,
              embeddingAllowed: true,
              modificationAllowed: true,
              reservedFontName: licenseHeader.reservedFontNames.length > 0
            };
        const font = {
          id: old?.id || familyId,
          family,
          version: 'iosevka-' + manifest.source.releaseTag,
          source: {
            name: 'Iosevka official release ' + manifest.source.releaseTag,
            url: manifest.source.repository + '/releases/tag/' + manifest.source.releaseTag,
            retrievedAt: manifest.source.retrievedAt
          },
          license,
          styles: styles.sort(),
          scripts: scripts.length ? scripts : ['Unknown'],
          files: familyFiles
        };
        const detail = {
          id: font.id,
          family,
          category: 'Monospace',
          collections: makeCollections(family, 'Monospace', uniqueAxes, scripts),
          sourceRelease: manifest.source.releaseTag,
          sourceRevision: manifest.source.revision,
          reservedFontNames: licenseHeader.reservedFontNames,
          files: fileDetails
        };
        fontsByFamily.set(family, font);
        detailsByFamily.set(family, detail);
        for (const record of records) {
          seenDigests.set(record.file.sha256, { family, id: font.id, file: record.file });
          packageFileCount += 1;
          binaryBytes += record.bytes.length;
        }
        if (!dryRun) {
          for (const record of records) {
            const destination = path.join(outputRoot, ...record.file.path.split('/'));
            fs.mkdirSync(path.dirname(destination), { recursive: true });
            if (!fs.existsSync(destination)) fs.writeFileSync(destination, record.bytes, { flag: 'wx' });
          }
        }
      }
      imported.push({ packageFamily: release.packageFamily, archive: release.assetName, fileCount: packageFileCount });
    } catch (error) {
      skipped.push({ packageFamily: release.packageFamily, archive: release.assetName, reason: error.message });
    }
  }

  if (!dryRun) {
    const licenseDestination = path.join(outputRoot, 'licenses', 'iosevka', 'LICENSE.md');
    fs.mkdirSync(path.dirname(licenseDestination), { recursive: true });
    if (fs.existsSync(licenseDestination)) {
      if (fs.readFileSync(licenseDestination, 'utf8') !== licenseText) fail('existing Iosevka licence differs from the pinned source text.');
    } else {
      fs.writeFileSync(licenseDestination, licenseText, { flag: 'wx' });
    }
  }

  if (requireAll && skipped.length) {
    fail('one or more pinned Iosevka packages failed validation: ' +
      skipped.map(item => item.packageFamily + ': ' + item.reason).join('; '));
  }
  return {
    fonts: [...fontsByFamily.values()],
    details: [...detailsByFamily.values()],
    imported,
    skipped,
    familyCount: fontsByFamily.size,
    fileCount: [...fontsByFamily.values()].reduce((sum, font) => sum + font.files.length, 0),
    binaryBytes
  };
}
