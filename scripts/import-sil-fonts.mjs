#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'sil-open-fonts.json');
const MAX_ENTRIES = 10000;
const MAX_ENTRY_BYTES = 128 * 1024 * 1024;
const MAX_ARCHIVE_BYTES = 256 * 1024 * 1024;

function fail(message) {
  throw new Error('SIL font import: ' + message);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let value = 0; value < 256; value += 1) {
    let crc = value;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    table[value] = crc >>> 0;
  }
  return table;
})();

export function crc32(input) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function verifyArchiveDigest(input, record) {
  const archive = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (!record || !Number.isSafeInteger(record.assetSize) || record.assetSize <= 0) {
    fail('release record has an invalid expected archive size.');
  }
  if (archive.length !== record.assetSize) {
    fail('release archive size mismatch: expected ' + record.assetSize + ' bytes, received ' + archive.length + '.');
  }
  const digest = createHash('sha256').update(archive).digest('hex');
  if (!/^[a-f0-9]{64}$/.test(String(record.sha256 || '')) || digest !== record.sha256) {
    fail('release archive SHA-256 does not match the pinned manifest.');
  }
  return { size: archive.length, sha256: digest };
}

function safeArchivePath(raw) {
  if (!raw || raw.startsWith('/') || raw.includes('\\') || raw.includes('\0') || raw.includes(':') ||
      /^[A-Za-z]:/.test(raw)) return false;
  const trimmed = raw.endsWith('/') ? raw.slice(0, -1) : raw;
  const segments = trimmed.split('/');
  return segments.length > 0 && segments.every(segment =>
    segment.length > 0 && segment !== '.' && segment !== '..' &&
    !/[\x00-\x1f\x7f]/.test(segment)
  );
}

function decodeZipName(nameBytes, flags) {
  let name;
  if (flags & 0x0800) {
    try { name = new TextDecoder('utf-8', { fatal: true }).decode(nameBytes); }
    catch { fail('ZIP entry contains an invalid UTF-8 path.'); }
  } else {
    if ([...nameBytes].some(byte => byte > 0x7f)) fail('ZIP entry uses a non-UTF-8 filename encoding.');
    name = nameBytes.toString('ascii');
  }
  if (!safeArchivePath(name)) fail('unsafe ZIP path: ' + name);
  return name;
}

function findEndOfCentralDirectory(archive) {
  const minimum = Math.max(0, archive.length - 22 - 0xffff);
  for (let offset = archive.length - 22; offset >= minimum; offset -= 1) {
    if (archive.readUInt32LE(offset) !== 0x06054b50) continue;
    const commentLength = archive.readUInt16LE(offset + 20);
    if (offset + 22 + commentLength === archive.length) return offset;
  }
  fail('ZIP end-of-central-directory record is missing or malformed.');
}

export function readZipEntries(input) {
  const archive = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (archive.length < 22 || archive.length > MAX_ARCHIVE_BYTES) fail('ZIP archive size is outside the supported range.');
  const eocd = findEndOfCentralDirectory(archive);
  const diskNumber = archive.readUInt16LE(eocd + 4);
  const centralDisk = archive.readUInt16LE(eocd + 6);
  const entriesOnDisk = archive.readUInt16LE(eocd + 8);
  const entryCount = archive.readUInt16LE(eocd + 10);
  const centralSize = archive.readUInt32LE(eocd + 12);
  const centralOffset = archive.readUInt32LE(eocd + 16);
  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) fail('multi-disk ZIP archives are not supported.');
  if (entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) fail('ZIP64 archives are not supported by this importer.');
  if (entryCount > MAX_ENTRIES || centralOffset + centralSize !== eocd) fail('ZIP central directory bounds or entry count are invalid.');

  const entries = [];
  const seenNames = new Set();
  let cursor = centralOffset;
  let totalBytes = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > eocd || archive.readUInt32LE(cursor) !== 0x02014b50) fail('ZIP central directory entry is truncated or invalid.');
    const madeBy = archive.readUInt16LE(cursor + 4);
    const flags = archive.readUInt16LE(cursor + 8);
    const method = archive.readUInt16LE(cursor + 10);
    const expectedCrc = archive.readUInt32LE(cursor + 16);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const uncompressedSize = archive.readUInt32LE(cursor + 24);
    const nameLength = archive.readUInt16LE(cursor + 28);
    const extraLength = archive.readUInt16LE(cursor + 30);
    const commentLength = archive.readUInt16LE(cursor + 32);
    const diskStart = archive.readUInt16LE(cursor + 34);
    const externalAttributes = archive.readUInt32LE(cursor + 38);
    const localOffset = archive.readUInt32LE(cursor + 42);
    const end = cursor + 46 + nameLength + extraLength + commentLength;
    if (end > eocd || diskStart !== 0) fail('ZIP central directory metadata is out of bounds.');
    if (flags & 0x0001 || flags & 0x0040) fail('encrypted ZIP entries are not accepted.');
    if (method !== 0 && method !== 8) fail('unsupported ZIP compression method: ' + method);
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) fail('ZIP64 entries are not supported.');
    if (uncompressedSize > MAX_ENTRY_BYTES || compressedSize > MAX_ENTRY_BYTES) fail('ZIP entry exceeds the permitted size limit.');

    const nameBytes = archive.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = decodeZipName(nameBytes, flags);
    if (seenNames.has(name)) fail('duplicate ZIP entry path: ' + name);
    seenNames.add(name);

    const unixPlatform = (madeBy >>> 8) === 3;
    const unixMode = unixPlatform ? (externalAttributes >>> 16) & 0xffff : 0;
    const fileType = unixMode & 0xf000;
    if (fileType === 0xa000) fail('symbolic links are not accepted in font archives: ' + name);
    if (unixPlatform && fileType !== 0 && fileType !== 0x8000 && fileType !== 0x4000) {
      fail('special filesystem entry is not accepted in font archives: ' + name);
    }

    const isDirectory = name.endsWith('/') || fileType === 0x4000;
    if (!isDirectory) {
      if (localOffset + 30 > centralOffset || archive.readUInt32LE(localOffset) !== 0x04034b50) fail('ZIP local file header is missing for ' + name);
      const localFlags = archive.readUInt16LE(localOffset + 6);
      const localMethod = archive.readUInt16LE(localOffset + 8);
      const localNameLength = archive.readUInt16LE(localOffset + 26);
      const localExtraLength = archive.readUInt16LE(localOffset + 28);
      if (localFlags !== flags || localMethod !== method) fail('ZIP local and central metadata disagree for ' + name);
      const localName = archive.subarray(localOffset + 30, localOffset + 30 + localNameLength);
      if (!localName.equals(nameBytes)) fail('ZIP local and central filenames disagree for ' + name);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;
      if (dataStart > centralOffset || dataEnd > centralOffset) fail('ZIP file data is outside the archive data area: ' + name);
      const compressed = archive.subarray(dataStart, dataEnd);
      let data;
      try {
        data = method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed, { maxOutputLength: MAX_ENTRY_BYTES });
      } catch (error) {
        fail('cannot decompress ZIP entry ' + name + ': ' + error.message);
      }
      if (data.length !== uncompressedSize) fail('ZIP uncompressed size mismatch for ' + name);
      if (crc32(data) !== expectedCrc) fail('ZIP entry CRC32 mismatch for ' + name);
      totalBytes += data.length;
      if (totalBytes > MAX_ARCHIVE_BYTES) fail('ZIP expanded content exceeds the permitted total size.');
      entries.push({ name, data });
    }
    cursor = end;
  }
  if (cursor !== eocd) fail('ZIP central directory length does not match its entries.');
  return entries;
}

function slug(value) {
  const clean = String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return clean || 'unnamed';
}

function reservedNamesFromLicense(text) {
  const preamble = text.split(/SIL OPEN FONT LICENSE Version 1\.1/i)[0] || '';
  return [...preamble.matchAll(/Reserved Font Names?\s+["']([^"']+)["']/gi)]
    .map(match => match[1]);
}

function licenseHeader(text) {
  const preamble = text.split(/SIL OPEN FONT LICENSE Version 1\.1/i)[0] || '';
  const notices = preamble.split(/\r?\n/).map(line => line.trim())
    .filter(line => /copyright/i.test(line));
  const copyright = [...new Set(notices)].join(' ');
  if (!copyright) fail('the archive OFL.txt has no copyright attribution lines.');
  return copyright;
}

function fontFilePathSafe(value) {
  const segments = value.split('/');
  return segments.every(segment => segment && segment !== '.' && segment !== '..' &&
    !/[\\%?#:"<>|*\x00-\x1f\x7f]/.test(segment) && !/[ .]$/.test(segment) &&
    !/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\..*)?$/i.test(segment));
}

async function fetchReleaseArchive(release, fetchImpl) {
  if (typeof fetchImpl !== 'function') fail('a fetch implementation is required for official release archives.');
  let assetUrl;
  try { assetUrl = new URL(release.assetUrl); }
  catch { fail('release asset URL is invalid for ' + release.assetName + '.'); }
  if (assetUrl.protocol !== 'https:' || assetUrl.hostname !== 'github.com' || !assetUrl.pathname.includes('/releases/download/')) {
    fail('release asset must come directly from an official GitHub release URL.');
  }
  if (release.assetSize > MAX_ARCHIVE_BYTES) fail('release archive exceeds the configured download size limit.');
  const response = await fetchImpl(assetUrl.toString(), { redirect: 'follow' });
  if (!response || !response.ok) fail('official release download failed for ' + release.assetName + ' (HTTP ' + (response?.status ?? 'unknown') + ').');
  let finalUrl;
  try { finalUrl = new URL(response.url || assetUrl.toString()); }
  catch { fail('official release download ended at an invalid URL.'); }
  const allowedHosts = new Set(['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com']);
  if (finalUrl.protocol !== 'https:' || !allowedHosts.has(finalUrl.hostname)) {
    fail('official release download redirected to an unapproved host: ' + finalUrl.hostname);
  }
  const declaredLength = response.headers?.get?.('content-length');
  if (declaredLength && Number(declaredLength) !== release.assetSize) fail('official release HTTP content-length does not match the pinned archive size.');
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
        fail('release download exceeded its pinned size limit.');
      }
      chunks.push(Buffer.from(value));
    }
    bytes = Buffer.concat(chunks, received);
  } else {
    bytes = Buffer.from(await response.arrayBuffer());
  }
  verifyArchiveDigest(bytes, release);
  return bytes;
}

function licenseRecord(text, licensePath, release) {
  if (classifyFontLicense(text) !== 'OFL-1.1') fail('the archive does not contain the expected complete SIL OFL 1.1 licence text.');
  const copyright = licenseHeader(text);
  const reserved = reservedNamesFromLicense(text);
  return {
    spdxId: 'OFL-1.1',
    textFile: licensePath,
    licenseUrl: release.repository + '/blob/' + release.tag + '/OFL.txt',
    copyright,
    author: 'SIL Global',
    redistributionAllowed: true,
    embeddingAllowed: true,
    modificationAllowed: true,
    reservedFontName: reserved.length > 0
  };
}

function styleName(face) {
  return face.style;
}

function cssRule(family, file) {
  const face = file.face;
  const weight = face.axes.find(axis => axis.tag === 'wght');
  const width = face.axes.find(axis => axis.tag === 'wdth');
  const lines = [
    '@font-face {',
    '  font-family: "' + family.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '";',
    '  font-style: ' + face.style + ';',
    '  font-weight: ' + (weight ? weight.min + ' ' + weight.max : String(face.weight)) + ';'
  ];
  if (width) lines.push('  font-stretch: ' + width.min + '% ' + width.max + '%;');
  if (face.axes.some(axis => axis.tag === 'opsz')) lines.push('  font-optical-sizing: auto;');
  lines.push('  font-display: swap;', '  src: url("./' + file.path + '") format("' + (file.format === 'otf' ? 'opentype' : file.format === 'woff2' ? 'woff2' : file.format === 'woff' ? 'woff' : 'truetype') + '");', '}');
  return lines.join('\n');
}

function readManifest(manifestPath) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read SIL source manifest: ' + error.message); }
  if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.releases)) {
    fail('SIL source manifest has an unsupported schema.');
  }
  const retrievedAt = String(manifest.retrievedAt || '');
  const date = new Date(retrievedAt + 'T00:00:00.000Z');
  if (retrievedAt.length !== 10 ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== retrievedAt) {
    fail('SIL source manifest retrieval date is invalid.');
  }
  for (const release of manifest.releases) {
    if (!release.family || !release.version || !release.assetName ||
        !Number.isSafeInteger(release.assetSize) || release.assetSize <= 0 ||
        !/^[a-f0-9]{64}$/.test(String(release.sha256 || ''))) {
      fail('SIL source manifest contains an incomplete release record.');
    }
    let url;
    try { url = new URL(release.assetUrl); }
    catch { fail('SIL source manifest contains an invalid release URL.'); }
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' ||
        !url.pathname.includes('/releases/download/')) {
      fail('SIL source manifest contains a non-official release URL.');
    }
    if (!Number.isSafeInteger(release.assetId) || !release.repository || !release.tag) {
      fail('SIL source manifest is missing its pinned release identity.');
    }
  }
  return manifest;
}
export async function importSILFonts({
  outputRoot,
  catalogueFonts = [],
  manifestPath = DEFAULT_MANIFEST,
  dryRun = false,
  fetchImpl = globalThis.fetch,
  requireAll = false
} = {}) {
  if (!outputRoot) fail('an output directory is required.');
  const manifest = readManifest(manifestPath);
  const fonts = [];
  const details = [];
  const imported = [];
  const skipped = [];
  let binaryBytes = 0;
  const seen = new Map();
  for (const font of catalogueFonts) {
    for (const file of font.files || []) seen.set(file.sha256, { file, font });
  }

  for (const release of manifest.releases) {
    try {
      const archive = await fetchReleaseArchive(release, fetchImpl);
      const entries = readZipEntries(archive);
      const licenseEntries = entries.filter(entry => path.posix.basename(entry.name).toLowerCase() === 'ofl.txt');
      if (licenseEntries.length !== 1) fail(release.family + ' must contain exactly one OFL.txt file.');
      const licenseText = licenseEntries[0].data.toString('utf8');
      const fontEntries = entries.filter(entry => ['.ttf', '.otf'].includes(path.posix.extname(entry.name).toLowerCase()));
      if (!fontEntries.length) fail(release.family + ' archive contains no desktop TTF/OTF font files.');

      const familyId = 'sil-' + slug(release.family);
      const oldFamily = release.supersedesGoogleFamily
        ? catalogueFonts.find(font => font.family === release.supersedesGoogleFamily)
        : null;
      const familyFiles = [];
      const fileDetails = [];
      const styles = new Set();
      const scripts = new Set();
      const pendingCopies = [];
      let releaseBinaryBytes = 0;
      const localPaths = new Set();
      const releaseDigests = new Set();

      for (const entry of fontEntries) {
        const inspected = inspectFontBinary(entry.data);
        if (inspected.family !== release.family) {
          fail(release.assetName + ' contains unexpected internal family "' + inspected.family + '" (expected "' + release.family + '").');
        }
        if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
          fail(inspected.postScriptName + ' has restricted or preview/print-only embedding in OS/2 fsType.');
        }
        const digest = createHash('sha256').update(entry.data).digest('hex');
        if (releaseDigests.has(digest)) continue;
        releaseDigests.add(digest);
        const faceId = familyId + '-' + slug(entry.name) + '-' + digest.slice(0, 8);
        let file;
        const duplicate = seen.get(digest);
        if (duplicate) {
          if (oldFamily && duplicate.font.id === oldFamily.id) {
            file = structuredClone(duplicate.file);
            file.face.id = faceId;
          } else {
            continue;
          }
        } else {
          const archiveSegments = entry.name.split('/');
          const archiveRelative = archiveSegments.length > 1 ? archiveSegments.slice(1).join('/') : archiveSegments[0];
          const assetPath = path.posix.join('assets/fonts', 'sil', slug(release.family), archiveRelative);
          if (!fontFilePathSafe(assetPath)) fail('non-portable font asset path in release archive: ' + entry.name);
          if (localPaths.has(assetPath)) fail('multiple SIL archive files map to the same asset path: ' + assetPath);
          localPaths.add(assetPath);
          file = {
            path: assetPath,
            format: path.posix.extname(entry.name).slice(1).toLowerCase(),
            sha256: digest,
            face: {
              id: faceId,
              style: inspected.style,
              weight: inspected.weight,
              italic: inspected.italic,
              oblique: inspected.oblique,
              axes: inspected.axes
            }
          };
          pendingCopies.push({ path: assetPath, data: entry.data });
          releaseBinaryBytes += entry.data.length;
        }
        familyFiles.push(file);
        styles.add(styleName(inspected));
        inspected.scripts.forEach(script => scripts.add(script));
        fileDetails.push({
          path: file.path,
          fullName: inspected.fullName,
          postScriptName: inspected.postScriptName,
          features: inspected.features,
          layoutFeatures: inspected.layoutFeatures,
          scripts: inspected.scripts,
          unicodeCoverage: inspected.unicodeCoverage,
          documentEmbeddingFlags: inspected.documentEmbeddingFlags,
          sourceArchivePath: entry.name
        });
      }

      if (!familyFiles.length) fail(release.family + ' has no unique font files after exact SHA-256 deduplication.');
      const id = 'sil-' + slug(release.family);
      const licensePath = path.posix.join('licenses', 'sil', slug(release.family), 'OFL.txt');
      const familyLicense = licenseRecord(licenseText, licensePath, release);
      const font = {
        id,
        family: release.family,
        version: 'sil-' + release.version,
        source: {
          name: 'SIL Global official release ' + release.version,
          url: release.assetUrl,
          retrievedAt: manifest.retrievedAt
        },
        license: familyLicense,
        styles: [...styles].sort(),
        scripts: [...scripts].sort().length ? [...scripts].sort() : ['Unknown'],
        files: familyFiles
      };
      const axes = familyFiles.flatMap(file => file.face.axes);
      const uniqueAxes = [...new Map(axes.map(axis => [axis.tag, axis])).values()];
      const detail = {
        id,
        family: release.family,
        category: release.family === 'Andika' ? 'Sans Serif' : 'Serif',
        collections: makeCollections(release.family, release.family === 'Andika' ? 'Sans Serif' : 'Serif', uniqueAxes, [...scripts]),
        sourceRelease: release.version,
        sourceArchive: release.assetName,
        sourceArchiveSha256: release.sha256,
        reservedFontNames: reservedNamesFromLicense(licenseText),
        files: fileDetails
      };

      if (!dryRun) {
        for (const item of pendingCopies) {
          const destination = path.join(outputRoot, ...item.path.split('/'));
          fs.mkdirSync(path.dirname(destination), { recursive: true });
          fs.writeFileSync(destination, item.data, { flag: 'wx' });
        }
        const licenseDestination = path.join(outputRoot, ...licensePath.split('/'));
        fs.mkdirSync(path.dirname(licenseDestination), { recursive: true });
        fs.writeFileSync(licenseDestination, licenseText, { flag: 'wx' });
      }

      fonts.push(font);
      details.push(detail);
      familyFiles.forEach(file => seen.set(file.sha256, { file, font }));
      binaryBytes += releaseBinaryBytes;
      imported.push({ family: release.family, version: release.version, fileCount: familyFiles.length, replacedFamily: oldFamily?.family || '' });
    } catch (error) {
      if (error?.code) throw error;
      skipped.push({ family: release.family, version: release.version, reason: error.message });
    }
  }
  if (requireAll && skipped.length) {
    fail('one or more pinned SIL release packages failed validation: ' + skipped.map(item => item.family + ': ' + item.reason).join('; '));
  }

  const replacedFamilies = imported.map(item => item.replacedFamily).filter(Boolean);
  return {
    fonts,
    details,
    imported,
    skipped,
    replacedFamilies: [...new Set(replacedFamilies)],
    familyCount: fonts.length,
    fileCount: fonts.reduce((sum, font) => sum + font.files.length, 0),
    binaryBytes
  };
}

