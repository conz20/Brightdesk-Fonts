import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { readZipEntries, verifyArchiveDigest } from '../scripts/import-sil-fonts.mjs';

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeZip(entries, { method = 8, corruptCrc = false } = {}) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.data);
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const crc = (crc32(data) + (corruptCrc ? 1 : 0)) >>> 0;
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    name.copy(central, 46);
    centralParts.push(central);
    offset += local.length + compressed.length;
  }
  const centralBytes = Buffer.concat(centralParts);
  const localBytes = Buffer.concat(localParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBytes.length, 12);
  eocd.writeUInt32LE(localBytes.length, 16);
  return Buffer.concat([localBytes, centralBytes, eocd]);
}

test('reads stored and deflated ZIP entries and verifies their CRCs', () => {
  for (const method of [0, 8]) {
    const bytes = makeZip([
      { name: 'Andika/OFL.txt', data: 'SIL OPEN FONT LICENSE Version 1.1' },
      { name: 'Andika/Andika-Regular.ttf', data: Buffer.from([0, 1, 2, 3, 4]) }
    ], { method });
    const files = readZipEntries(bytes);
    assert.equal(files.length, 2);
    assert.equal(files[0].name, 'Andika/OFL.txt');
    assert.equal(files[0].data.toString('utf8'), 'SIL OPEN FONT LICENSE Version 1.1');
    assert.deepEqual(files[1].data, Buffer.from([0, 1, 2, 3, 4]));
  }
});

test('rejects traversal and absolute paths inside a font archive', () => {
  for (const name of ['../outside.ttf', '/absolute.ttf', 'C:/outside.ttf', 'folder\\..\\outside.ttf']) {
    assert.throws(() => readZipEntries(makeZip([{ name, data: 'bad' }], { method: 0 })), /unsafe ZIP path/i);
  }
});

test('rejects archive corruption instead of accepting damaged font bytes', () => {
  const bytes = makeZip([{ name: 'font.ttf', data: 'font bytes' }], { corruptCrc: true });
  assert.throws(() => readZipEntries(bytes), /CRC32/i);
});

test('checks exact SIL release archive size and SHA-256 before extraction', () => {
  const archive = makeZip([{ name: 'OFL.txt', data: 'SIL OPEN FONT LICENSE Version 1.1' }]);
  const record = {
    assetSize: archive.length,
    sha256: createHash('sha256').update(archive).digest('hex')
  };
  assert.deepEqual(verifyArchiveDigest(archive, record), {
    size: archive.length,
    sha256: record.sha256
  });
  assert.throws(() => verifyArchiveDigest(archive, { ...record, sha256: '0'.repeat(64) }), /SHA-256/i);
  assert.throws(() => verifyArchiveDigest(archive, { ...record, assetSize: archive.length + 1 }), /size/i);
});
