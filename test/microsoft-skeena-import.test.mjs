import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { crc32 } from '../scripts/import-sil-fonts.mjs';
import { importMicrosoftSkeena } from '../scripts/import-microsoft-skeena.mjs';

const licenseText = `© 2020 & 2024 Microsoft Corporation, with Reserved Font Name Skeena.

This Font Software is licensed under the SIL Open Font License, Version 1.1.
SIL OPEN FONT LICENSE Version 1.1
PERMISSION & CONDITIONS
TERMINATION
DISCLAIMER
`;

function toBigEndianUtf16(value) {
  const encoded = Buffer.from(value, 'utf16le');
  for (let index = 0; index < encoded.length; index += 2) {
    const byte = encoded[index];
    encoded[index] = encoded[index + 1];
    encoded[index + 1] = byte;
  }
  return encoded;
}

function makeFont({ weight = 400, italic = false, variable = false, fsType = 0 } = {}) {
  const family = 'Skeena Indigenous';
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(weight, 4);
  os2.writeUInt16BE(fsType, 8);
  os2.writeUInt16BE(italic ? 1 : 0, 62);
  const names = [
    { id: 0, value: '© 2020 & 2024 Microsoft Corporation' },
    { id: 4, value: family + (italic ? ' Italic' : ' Regular') },
    { id: 5, value: 'Version 1.040' },
    { id: 6, value: 'SkeenaIndigenous-' + weight + (italic ? 'Italic' : 'Roman') },
    { id: 16, value: family }
  ].map(item => ({ ...item, bytes: toBigEndianUtf16(item.value) }));
  const storageOffset = 6 + names.length * 12;
  const name = Buffer.alloc(storageOffset + names.reduce((sum, item) => sum + item.bytes.length, 0));
  name.writeUInt16BE(0, 0);
  name.writeUInt16BE(names.length, 2);
  name.writeUInt16BE(storageOffset, 4);
  let cursor = 0;
  names.forEach((item, index) => {
    const row = 6 + index * 12;
    name.writeUInt16BE(3, row);
    name.writeUInt16BE(1, row + 2);
    name.writeUInt16BE(0x0409, row + 4);
    name.writeUInt16BE(item.id, row + 6);
    name.writeUInt16BE(item.bytes.length, row + 8);
    name.writeUInt16BE(cursor, row + 10);
    item.bytes.copy(name, storageOffset + cursor);
    cursor += item.bytes.length;
  });

  const subtable = Buffer.alloc(38);
  subtable.writeUInt16BE(4, 0);
  subtable.writeUInt16BE(38, 2);
  subtable.writeUInt16BE(4, 6);
  subtable.writeUInt16BE(0x0043, 14);
  subtable.writeUInt16BE(0xffff, 16);
  subtable.writeUInt16BE(0, 18);
  subtable.writeUInt16BE(0x0041, 20);
  subtable.writeUInt16BE(0xffff, 22);
  subtable.writeInt16BE(0, 24);
  subtable.writeInt16BE(1, 26);
  subtable.writeUInt16BE(4, 28);
  subtable.writeUInt16BE(0, 30);
  subtable.writeUInt16BE(1, 32);
  subtable.writeUInt16BE(0, 34);
  subtable.writeUInt16BE(0, 36);
  const cmap = Buffer.alloc(12 + subtable.length);
  cmap.writeUInt16BE(0, 0);
  cmap.writeUInt16BE(1, 2);
  cmap.writeUInt16BE(3, 4);
  cmap.writeUInt16BE(1, 6);
  cmap.writeUInt32BE(12, 8);
  subtable.copy(cmap, 12);

  const tables = [['OS/2', os2], ['name', name], ['cmap', cmap]];
  if (variable) {
    const fvar = Buffer.alloc(36);
    fvar.writeUInt16BE(16, 4);
    fvar.writeUInt16BE(1, 8);
    fvar.writeUInt16BE(20, 10);
    fvar.write('wght', 16, 'ascii');
    fvar.writeInt32BE(400 * 65536, 20);
    fvar.writeInt32BE(400 * 65536, 24);
    fvar.writeInt32BE(900 * 65536, 28);
    tables.push(['fvar', fvar]);
  }
  const directorySize = 12 + tables.length * 16;
  let offset = directorySize;
  const rows = tables.map(([tag, bytes]) => {
    const item = { tag, bytes, offset };
    offset += (bytes.length + 3) & ~3;
    return item;
  });
  const output = Buffer.alloc(offset);
  output.writeUInt32BE(0x00010000, 0);
  output.writeUInt16BE(rows.length, 4);
  rows.forEach((item, index) => {
    const p = 12 + index * 16;
    output.write(item.tag, p, 'ascii');
    output.writeUInt32BE(item.offset, p + 8);
    output.writeUInt32BE(item.bytes.length, p + 12);
    item.bytes.copy(output, item.offset);
  });
  return output;
}

function zipStore(entries) {
  const local = [];
  const central = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.data);
    const checksum = crc32(data);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x0800, 6);
    header.writeUInt16LE(0, 8);
    header.writeUInt32LE(checksum, 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(name.length, 26);
    local.push(header, name, data);
    const row = Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50, 0);
    row.writeUInt16LE(20, 4);
    row.writeUInt16LE(20, 6);
    row.writeUInt16LE(0x0800, 8);
    row.writeUInt16LE(0, 10);
    row.writeUInt32LE(checksum, 16);
    row.writeUInt32LE(data.length, 20);
    row.writeUInt32LE(data.length, 24);
    row.writeUInt16LE(name.length, 28);
    row.writeUInt32LE(offset, 42);
    central.push(row, name);
    offset += header.length + name.length + data.length;
  }
  const localBuffer = Buffer.concat(local);
  const centralBuffer = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(localBuffer.length, 16);
  return Buffer.concat([localBuffer, centralBuffer, end]);
}

function makeFixture(t, { restricted = false, corrupt = false, duplicateArchiveEntries = false, malformedArchiveEntry = false, macosMetadataEntries = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-skeena-'));
  const sourceRoot = path.join(root, 'source');
  fs.mkdirSync(sourceRoot, { recursive: true });
  fs.writeFileSync(path.join(sourceRoot, 'LICENSE'), licenseText);
  const entries = [];
  const weights = [400, 500, 600, 700, 800, 900];
  for (const weight of weights) {
    entries.push({ name: 'SkeenaIndigenous-' + weight + '.ttf', data: makeFont({ weight }) });
    entries.push({ name: 'SkeenaIndigenous-' + weight + 'Italic.ttf', data: makeFont({ weight, italic: true }) });
  }
  entries.push({ name: 'SkeenaIndigenous-Variable.ttf', data: makeFont({ variable: true }) });
  entries.push({ name: 'SkeenaIndigenous-VariableItalic.ttf', data: makeFont({ variable: true, italic: true }) });
  if (restricted) entries[0].data = makeFont({ weight: 400, fsType: 2 });
  if (malformedArchiveEntry) entries.push({ name: 'Unexpected/Invalid-Font.ttf', data: Buffer.from('not an OpenType font') });
  if (macosMetadataEntries) entries.push({
    name: '__MACOSX/SkeenaIndigenous/TTFVF/._SkeenaIndigenous-Italic.ttf',
    data: Buffer.from('AppleDouble resource fork metadata, not a font binary')
  });
  if (duplicateArchiveEntries) {
    entries.push(...entries.map(entry => ({
      name: 'duplicate-copy/' + entry.name,
      data: Buffer.from(entry.data)
    })));
  }
  let bytes = zipStore(entries);
  if (corrupt) bytes = Buffer.from(bytes).subarray(0, bytes.length - 1);
  const manifestPath = path.join(root, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify({
    schemaVersion: 1,
    source: {
      repository: 'https://github.com/microsoft/Skeena-Indigenous-Typeface',
      revision: 'd'.repeat(40),
      releaseTag: 'v1.04',
      release: 'v1.04',
      licensePath: 'LICENSE',
      spdxId: 'OFL-1.1',
      reservedFontNames: ['Skeena'],
      licenseTextFile: 'licenses/microsoft-skeena/LICENSE.txt',
      retrievedAt: '2026-11-24'
    },
    release: {
      assetName: 'fonts.zip',
      assetId: 286457400,
      assetSize: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      assetUrl: 'https://github.com/microsoft/Skeena-Indigenous-Typeface/releases/download/v1.04/fonts.zip'
    },
    expected: { families: ['Skeena Indigenous'], ttfFaceCount: 14 }
  }));
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    url: 'https://release-assets.githubusercontent.com/asset',
    headers: { get: name => name.toLowerCase() === 'content-length' ? String(bytes.length) : null },
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  });
  const outputRoot = path.join(root, 'output');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { sourceRoot, manifestPath, fetchImpl, outputRoot };
}

test('imports all 14 official Skeena Indigenous TTF faces and retains Microsoft OFL attribution', async t => {
  const fixture = makeFixture(t);
  const result = await importMicrosoftSkeena({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    fetchImpl: fixture.fetchImpl,
    dryRun: false,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 1);
  assert.equal(result.fileCount, 14);
  assert.equal(result.skipped.length, 0);
  const font = result.fonts[0];
  assert.equal(font.family, 'Skeena Indigenous');
  assert.equal(font.license.spdxId, 'OFL-1.1');
  assert.equal(font.license.redistributionAllowed, true);
  assert.equal(font.license.embeddingAllowed, true);
  assert.equal(font.license.reservedFontName, true);
  assert.ok(font.files.some(file => file.face.axes.some(axis => axis.tag === 'wght')));
  assert.equal(font.license.textFile, 'licenses/microsoft-skeena/LICENSE.txt');
  const retainedLicensePath = path.join(fixture.outputRoot, 'licenses', 'microsoft-skeena', 'LICENSE.txt');
  assert.ok(fs.existsSync(retainedLicensePath));
  assert.equal(fs.readFileSync(retainedLicensePath, 'utf8'), licenseText);
});

test('deduplicates byte-identical TTF entries while retaining the complete 14-face set', async t => {
  const fixture = makeFixture(t, { duplicateArchiveEntries: true });
  const result = await importMicrosoftSkeena({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    fetchImpl: fixture.fetchImpl,
    dryRun: false,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 1);
  assert.equal(result.fileCount, 14);
  assert.equal(result.duplicateBinaryCount, 14);
  const files = result.fonts[0].files;
  assert.equal(new Set(files.map(file => file.sha256)).size, 14);
  for (const file of files) {
    const absolute = path.join(fixture.outputRoot, ...file.path.split('/'));
    assert.equal(createHash('sha256').update(fs.readFileSync(absolute)).digest('hex'), file.sha256);
  }
});

test('ignores macOS AppleDouble metadata files while validating the exact 14 Skeena font faces', async t => {
  const fixture = makeFixture(t, { macosMetadataEntries: true });
  const result = await importMicrosoftSkeena({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    fetchImpl: fixture.fetchImpl,
    dryRun: true,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.fileCount, 14);
  assert.equal(result.duplicateBinaryCount, 0);
  assert.equal(result.ignoredArchiveMetadataCount, 1);
});

test('reports the exact archive filename when a TTF entry is not a valid OpenType font', async t => {
  const fixture = makeFixture(t, { malformedArchiveEntry: true });
  await assert.rejects(
    importMicrosoftSkeena({
      sourceRoot: fixture.sourceRoot,
      manifestPath: fixture.manifestPath,
      outputRoot: fixture.outputRoot,
      fetchImpl: fixture.fetchImpl,
      dryRun: true,
      requireAll: true,
      allowUnpinned: true
    }),
    /Unexpected\/Invalid-Font\.ttf.*unsupported or invalid OpenType signature/
  );
});

test('rejects a TTF face with restricted embedding flags', async t => {
  const fixture = makeFixture(t, { restricted: true });
  await assert.rejects(
    importMicrosoftSkeena({
      sourceRoot: fixture.sourceRoot,
      manifestPath: fixture.manifestPath,
      outputRoot: fixture.outputRoot,
      fetchImpl: fixture.fetchImpl,
      dryRun: true,
      requireAll: true,
      allowUnpinned: true
    }),
    /restricted or preview(?:\/print)?-only embedding flags/
  );
});

test('rejects a broken official archive checksum', async t => {
  const fixture = makeFixture(t);
  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  manifest.release.sha256 = '0'.repeat(64);
  fs.writeFileSync(fixture.manifestPath, JSON.stringify(manifest));
  let attempts = 0;
  await assert.rejects(
    importMicrosoftSkeena({
      sourceRoot: fixture.sourceRoot,
      manifestPath: fixture.manifestPath,
      outputRoot: fixture.outputRoot,
      fetchImpl: async (...args) => {
        attempts += 1;
        return fixture.fetchImpl(...args);
      },
      sleepImpl: async () => {},
      dryRun: true,
      requireAll: true,
      allowUnpinned: true
    }),
    /SHA-256/
  );
  assert.equal(attempts, 1, 'a digest mismatch must never be retried');
});


test('retries a transient connection reset and then imports the verified archive', async t => {
  const fixture = makeFixture(t);
  let attempts = 0;
  const delays = [];
  const result = await importMicrosoftSkeena({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    fetchImpl: async (...args) => {
      attempts += 1;
      if (attempts === 1) {
        const error = new Error('socket hang up');
        error.code = 'ECONNRESET';
        throw error;
      }
      return fixture.fetchImpl(...args);
    },
    sleepImpl: async milliseconds => { delays.push(milliseconds); },
    dryRun: true,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.fileCount, 14);
  assert.equal(attempts, 2);
  assert.deepEqual(delays, [250]);
});

test('retries a temporary HTTP 503 response but fails after the bounded attempt limit', async t => {
  const fixture = makeFixture(t);
  let attempts = 0;
  const delays = [];
  await assert.rejects(
    importMicrosoftSkeena({
      sourceRoot: fixture.sourceRoot,
      manifestPath: fixture.manifestPath,
      outputRoot: fixture.outputRoot,
      fetchImpl: async () => {
        attempts += 1;
        return { ok: false, status: 503 };
      },
      sleepImpl: async milliseconds => { delays.push(milliseconds); },
      dryRun: true,
      requireAll: true,
      allowUnpinned: true
    }),
    /HTTP 503/
  );

  assert.equal(attempts, 3);
  assert.deepEqual(delays, [250, 500]);
});

test('does not retry permanent HTTP errors', async t => {
  const fixture = makeFixture(t);
  let attempts = 0;
  const delays = [];
  await assert.rejects(
    importMicrosoftSkeena({
      sourceRoot: fixture.sourceRoot,
      manifestPath: fixture.manifestPath,
      outputRoot: fixture.outputRoot,
      fetchImpl: async () => {
        attempts += 1;
        return { ok: false, status: 404 };
      },
      sleepImpl: async milliseconds => { delays.push(milliseconds); },
      dryRun: true,
      requireAll: true,
      allowUnpinned: true
    }),
    /HTTP 404/
  );

  assert.equal(attempts, 1);
  assert.deepEqual(delays, []);
});
