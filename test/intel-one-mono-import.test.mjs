import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { crc32 } from '../scripts/import-sil-fonts.mjs';
import { importIntelOneMono } from '../scripts/import-intel-one-mono.mjs';

const licenseText = `Copyright 2023-2026 The Intel One Mono Project Authors (https://github.com/intel/intel-one-mono), with Reserved Font Name 'Intel'

This Font Software is licensed under the SIL Open Font License, Version 1.1.
SIL OPEN FONT LICENSE Version 1.1
PERMISSION & CONDITIONS
TERMINATION
DISCLAIMER
`;
const authorsText = "Intel Corp. <brand_q@intel.com>\nFrere-Jones Type <info@frerejones.com>";
const contributorsText = "Fred Shallcrass\nNina Stössinger\nTobias Frere-Jones\nMatthew Turrini\nIntel Brand Identity Team";

function toBigEndianUtf16(value) {
  const encoded = Buffer.from(value, 'utf16le');
  for (let index = 0; index < encoded.length; index += 2) {
    const byte = encoded[index];
    encoded[index] = encoded[index + 1];
    encoded[index + 1] = byte;
  }
  return encoded;
}

function makeFont({ weight, italic, format }) {
  const family = 'Intel One Mono';
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(weight, 4);
  os2.writeUInt16BE(0, 8);
  os2.writeUInt16BE(italic ? 1 : 0, 62);
  const names = [
    { id: 0, value: 'Copyright 2023-2026 The Intel One Mono Project Authors' },
    { id: 4, value: family + ' ' + weight + (italic ? ' Italic' : ' Regular') },
    { id: 5, value: 'Version ' + format },
    { id: 6, value: 'IntelOneMono-' + weight + (italic ? 'Italic' : 'Roman') },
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
  const directorySize = 12 + tables.length * 16;
  let offset = directorySize;
  const rows = tables.map(([tag, bytes]) => {
    const item = { tag, bytes, offset };
    offset += (bytes.length + 3) & ~3;
    return item;
  });
  const output = Buffer.alloc(offset);
  if (format === 'otf') output.write('OTTO', 0, 'ascii');
  else Buffer.from([0x00, 0x01, 0x00, 0x00]).copy(output, 0);
  output.writeUInt16BE(rows.length, 4);
  rows.forEach((item, index) => {
    const position = 12 + index * 16;
    output.write(item.tag, position, 'ascii');
    output.writeUInt32BE(item.offset, position + 8);
    output.writeUInt32BE(item.bytes.length, position + 12);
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

function makeFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-intel-one-mono-'));
  const sourceRoot = path.join(root, 'source');
  fs.mkdirSync(sourceRoot, { recursive: true });
  fs.writeFileSync(path.join(sourceRoot, 'OFL.txt'), licenseText);
  fs.writeFileSync(path.join(sourceRoot, 'AUTHORS.txt'), authorsText);
  fs.writeFileSync(path.join(sourceRoot, 'CONTRIBUTORS.txt'), contributorsText);
  const assets = [];
  for (const format of ['otf', 'ttf']) {
    const entries = [];
    for (const weight of [300, 400, 500, 700]) {
      for (const italic of [false, true]) {
        const weightName = weight === 300 ? 'Light' : weight === 400 ? 'Regular' : weight === 500 ? 'Medium' : 'Bold';
        const suffix = italic ? (weight === 400 ? 'Italic' : weightName + 'Italic') : weightName;
        entries.push({
          name: 'IntelOneMono-' + suffix + '.' + format,
          data: makeFont({ weight, italic, format })
        });
      }
    }
    const bytes = zipStore(entries);
    assets.push({
      format,
      assetName: 'intel-one-mono-' + format + '.zip',
      assetId: format === 'otf' ? 1001 : 1002,
      assetSize: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      assetUrl: 'https://github.com/intel/intel-one-mono/releases/download/V1.5.0/intel-one-mono-' + format + '.zip',
      bytes
    });
  }
  const manifestPath = path.join(root, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify({
    schemaVersion: 1,
    source: {
      repository: 'https://github.com/intel/intel-one-mono',
      revision: 'e'.repeat(40),
      releaseTag: 'V1.5.0',
      release: 'V1.5.0',
      retrievedAt: '2026-11-24',
      licensePath: 'OFL.txt',
      authorsPath: 'AUTHORS.txt',
      contributorsPath: 'CONTRIBUTORS.txt',
      spdxId: 'OFL-1.1',
      reservedFontNames: ['Intel']
    },
    expected: { families: ['Intel One Mono'], faceCountPerFormat: 8, totalFileCount: 16 },
    releaseAssets: assets.map(({ bytes, ...asset }) => asset)
  }));
  const fetchImpl = async url => {
    const asset = assets.find(item => item.assetUrl === url);
    if (!asset) throw new Error('unexpected Intel One Mono release URL');
    return {
      ok: true,
      status: 200,
      url: 'https://release-assets.githubusercontent.com/asset',
      headers: { get: name => name.toLowerCase() === 'content-length' ? String(asset.assetSize) : null },
      arrayBuffer: async () => asset.bytes.buffer.slice(asset.bytes.byteOffset, asset.bytes.byteOffset + asset.bytes.byteLength)
    };
  };
  const outputRoot = path.join(root, 'output');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { sourceRoot, manifestPath, outputRoot, fetchImpl };
}

test('imports all eight styles in both official desktop formats with Intel OFL attribution', async t => {
  const fixture = makeFixture(t);
  const result = await importIntelOneMono({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    fetchImpl: fixture.fetchImpl,
    dryRun: false,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 1);
  assert.equal(result.fileCount, 16);
  assert.equal(result.skipped.length, 0);
  const font = result.fonts[0];
  assert.equal(font.family, 'Intel One Mono');
  assert.equal(font.license.spdxId, 'OFL-1.1');
  assert.equal(font.license.redistributionAllowed, true);
  assert.equal(font.license.embeddingAllowed, true);
  assert.equal(font.license.reservedFontName, true);
  for (const key of ['normal:300','italic:300','normal:400','italic:400','normal:500','italic:500','normal:700','italic:700']) {
    assert.equal(font.files.filter(file => file.face.style + ':' + file.face.weight === key).length, 2);
  }
  for (const notice of ['OFL.txt','AUTHORS.txt','CONTRIBUTORS.txt']) {
    assert.ok(fs.existsSync(path.join(fixture.outputRoot, 'licenses', 'intel-one-mono', notice)));
  }
});

test('rejects an archive whose official release checksum is wrong', async t => {
  const fixture = makeFixture(t);
  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  manifest.releaseAssets[0].sha256 = '0'.repeat(64);
  fs.writeFileSync(fixture.manifestPath, JSON.stringify(manifest));
  await assert.rejects(
    importIntelOneMono({
      sourceRoot: fixture.sourceRoot,
      manifestPath: fixture.manifestPath,
      outputRoot: fixture.outputRoot,
      fetchImpl: fixture.fetchImpl,
      dryRun: true,
      requireAll: true,
      allowUnpinned: true
    }),
    /SHA-256/
  );
});
