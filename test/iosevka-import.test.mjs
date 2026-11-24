import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { crc32 } from '../scripts/import-sil-fonts.mjs';
import { importIosevka } from '../scripts/import-iosevka.mjs';

const licenseText = `Copyright (c) 2015-2026, Renzhi Li (aka. Belleve Invis, belleve@typeof.net)

This Font Software is licensed under the SIL Open Font License v1.1.

SIL Open Font License v1.1
Permission & Conditions
Termination
Disclaimer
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

function makeFont(family, weight = 400, fsType = 0) {
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(weight, 4);
  os2.writeUInt16BE(fsType, 8);
  const values = [
    { id: 0, value: 'Copyright (c) 2015-2026, Renzhi Li' },
    { id: 16, value: family },
    { id: 4, value: family + ' Regular' },
    { id: 6, value: family.replace(/\s+/g, '') + '-Regular' },
    { id: 5, value: 'Version 1.000' }
  ];
  const records = values.map(item => ({ ...item, bytes: toBigEndianUtf16(item.value) }));
  const storageOffset = 6 + records.length * 12;
  const name = Buffer.alloc(storageOffset + records.reduce((sum, item) => sum + item.bytes.length, 0));
  name.writeUInt16BE(0, 0);
  name.writeUInt16BE(records.length, 2);
  name.writeUInt16BE(storageOffset, 4);
  let stringOffset = 0;
  records.forEach((item, index) => {
    const row = 6 + index * 12;
    name.writeUInt16BE(3, row);
    name.writeUInt16BE(1, row + 2);
    name.writeUInt16BE(0x0409, row + 4);
    name.writeUInt16BE(item.id, row + 6);
    name.writeUInt16BE(item.bytes.length, row + 8);
    name.writeUInt16BE(stringOffset, row + 10);
    item.bytes.copy(name, storageOffset + stringOffset);
    stringOffset += item.bytes.length;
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
    const row = { tag, bytes, offset };
    offset += (bytes.length + 3) & ~3;
    return row;
  });
  const output = Buffer.alloc(offset);
  output.writeUInt32BE(0x00010000, 0);
  output.writeUInt16BE(rows.length, 4);
  rows.forEach((row, index) => {
    const position = 12 + index * 16;
    output.write(row.tag, position, 'ascii');
    output.writeUInt32BE(row.offset, position + 8);
    output.writeUInt32BE(row.bytes.length, position + 12);
    row.bytes.copy(output, row.offset);
  });
  return output;
}

function zipStore(entries) {
  const localRecords = [];
  const centralRecords = [];
  let localOffset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.data);
    const checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    localRecords.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(localOffset, 42);
    centralRecords.push(central, name);
    localOffset += local.length + name.length + data.length;
  }
  const localData = Buffer.concat(localRecords);
  const centralData = Buffer.concat(centralRecords);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralData.length, 12);
  end.writeUInt32LE(localData.length, 16);
  return Buffer.concat([localData, centralData, end]);
}

function makeFixture(t, { restrictedFamily = '' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-iosevka-'));
  const sourceRoot = path.join(root, 'source');
  fs.mkdirSync(sourceRoot, { recursive: true });
  fs.writeFileSync(path.join(sourceRoot, 'LICENSE.md'), licenseText);
  const familyA = 'Iosevka';
  const familyB = 'Iosevka Term';
  const fontA = makeFont(familyA, 400, familyA === restrictedFamily ? 2 : 0);
  const fontB = makeFont(familyB, 700, familyB === restrictedFamily ? 2 : 0);
  const archives = [
    { packageFamily: 'Iosevka', assetName: 'PkgTTF-Iosevka-34.9.1.zip', entries: [{ name: 'ttf/Iosevka-Regular.ttf', data: fontA }] },
    { packageFamily: 'Iosevka Term', assetName: 'PkgTTF-IosevkaTerm-34.9.1.zip', entries: [
      { name: 'ttf/Iosevka-Term-Bold.ttf', data: fontB },
      ...(restrictedFamily === 'Iosevka' ? [] : [{ name: 'ttf/Iosevka-Term-Regular-Duplicate.ttf', data: fontA }])
    ] }
  ].map((item, index) => {
    const bytes = zipStore(item.entries);
    return {
      ...item,
      assetId: 100 + index,
      assetSize: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      assetUrl: 'https://github.com/be5invis/Iosevka/releases/download/v34.9.1/' + item.assetName,
      bytes
    };
  });
  const manifestPath = path.join(root, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify({
    schemaVersion: 1,
    source: {
      repository: 'https://github.com/be5invis/Iosevka',
      revision: 'c'.repeat(40),
      releaseTag: 'v34.9.1',
      release: 'v34.9.1',
      retrievedAt: '2026-11-24',
      licensePath: 'LICENSE.md',
      spdxId: 'OFL-1.1'
    },
    releaseAssets: archives.map(({ bytes, ...item }) => item)
  }));
  const outputRoot = path.join(root, 'output');
  const fetchImpl = async url => {
    const asset = archives.find(item => item.assetUrl === url);
    if (!asset) throw new Error('unexpected asset URL');
    return {
      ok: true,
      status: 200,
      url: 'https://release-assets.githubusercontent.com/asset',
      headers: { get: name => name.toLowerCase() === 'content-length' ? String(asset.assetSize) : null },
      arrayBuffer: async () => asset.bytes.buffer.slice(asset.bytes.byteOffset, asset.bytes.byteOffset + asset.bytes.byteLength)
    };
  };
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { sourceRoot, manifestPath, outputRoot, fetchImpl };
}

test('imports genuine Iosevka families and deduplicates byte-identical files across packages', async t => {
  const fixture = makeFixture(t);
  const result = await importIosevka({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    fetchImpl: fixture.fetchImpl,
    dryRun: false,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 2);
  assert.equal(result.fileCount, 2);
  assert.equal(result.skipped.length, 0);
  assert.deepEqual(result.fonts.map(font => font.family).sort(), ['Iosevka', 'Iosevka Term']);
  assert.equal(result.fonts.find(font => font.family === 'Iosevka').license.spdxId, 'OFL-1.1');
  assert.equal(result.fonts.find(font => font.family === 'Iosevka Term').files[0].face.weight, 700);
  assert.ok(fs.existsSync(path.join(fixture.outputRoot, 'licenses', 'iosevka', 'LICENSE.md')));
});

test('rejects a family with restricted or preview-only embedding flags', async t => {
  const fixture = makeFixture(t, { restrictedFamily: 'Iosevka' });
  const result = await importIosevka({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    fetchImpl: fixture.fetchImpl,
    dryRun: true,
    requireAll: false,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 1);
  assert.equal(result.skipped.length, 1);
  assert.equal(result.skipped[0].packageFamily, 'Iosevka');
  assert.match(result.skipped[0].reason, /restricted or preview\/print-only embedding/);
});

test('rejects redirects outside the official GitHub release asset hosts', async t => {
  const fixture = makeFixture(t);
  const fetchImpl = async url => {
    const response = await fixture.fetchImpl(url);
    return { ...response, url: 'https://untrusted.example/file' };
  };
  const result = await importIosevka({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    fetchImpl,
    dryRun: true,
    requireAll: false,
    allowUnpinned: true
  });
  assert.equal(result.familyCount, 0);
  assert.equal(result.skipped.length, 2);
  assert.ok(result.skipped.every(item => /unapproved host/.test(item.reason)));
});
