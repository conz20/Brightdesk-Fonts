import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { importMapleMono } from '../scripts/import-maple-mono.mjs';

const repositoryRoot = path.resolve(new URL('..', import.meta.url).pathname);
const upstreamManifest = JSON.parse(fs.readFileSync(path.join(repositoryRoot, 'sources', 'maple-mono.json'), 'utf8'));
const licenseText = `Copyright 2022 The Maple Mono Project Authors (https://github.com/subframe7536/maple-font)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
SIL OPEN FONT LICENSE Version 1.1
PERMISSION & CONDITIONS
TERMINATION
DISCLAIMER
`;

function toBigEndianUtf16(value) {
  const bytes = Buffer.from(value, 'utf16le');
  for (let index = 0; index < bytes.length; index += 2) {
    const byte = bytes[index];
    bytes[index] = bytes[index + 1];
    bytes[index + 1] = byte;
  }
  return bytes;
}

function makeFont(italic = false, fsType = 0) {
  const family = 'Maple Mono';
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(400, 4);
  os2.writeUInt16BE(fsType, 8);
  os2.writeUInt16BE(italic ? 1 : 0, 62);
  const fvar = Buffer.alloc(36);
  fvar.writeUInt16BE(16, 4);
  fvar.writeUInt16BE(1, 8);
  fvar.writeUInt16BE(20, 10);
  fvar.write('wght', 16, 'ascii');
  fvar.writeInt32BE(300 * 65536, 20);
  fvar.writeInt32BE(400 * 65536, 24);
  fvar.writeInt32BE(700 * 65536, 28);
  const entries = [
    { id: 0, value: 'Copyright 2022 The Maple Mono Project Authors' },
    { id: 4, value: family + (italic ? ' Italic' : ' Regular') },
    { id: 5, value: 'Version 7.9' },
    { id: 6, value: 'MapleMono' + (italic ? 'Italic' : 'Regular') },
    { id: 16, value: family }
  ].map(item => ({ ...item, bytes: toBigEndianUtf16(item.value) }));
  const storageOffset = 6 + entries.length * 12;
  const name = Buffer.alloc(storageOffset + entries.reduce((sum, item) => sum + item.bytes.length, 0));
  name.writeUInt16BE(0, 0);
  name.writeUInt16BE(entries.length, 2);
  name.writeUInt16BE(storageOffset, 4);
  let cursor = 0;
  entries.forEach((item, index) => {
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

  const tables = [['OS/2', os2], ['name', name], ['cmap', cmap], ['fvar', fvar]];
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

function gitBlobSha1(bytes) {
  return createHash('sha1').update(Buffer.from('blob ' + bytes.length + '\0')).update(bytes).digest('hex');
}

function makeFixture(t, { restricted = '' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-maple-mono-'));
  const sourceRoot = path.join(root, 'source');
  fs.mkdirSync(path.join(sourceRoot, 'source'), { recursive: true });
  fs.writeFileSync(path.join(sourceRoot, 'OFL.txt'), licenseText);
  const manifest = structuredClone(upstreamManifest);
  for (const item of manifest.files) {
    const bytes = makeFont(item.style === 'italic', restricted === item.style ? 2 : 0);
    const destination = path.join(sourceRoot, ...item.path.split('/'));
    fs.writeFileSync(destination, bytes);
    item.size = bytes.length;
    item.sha = gitBlobSha1(bytes);
  }
  const manifestPath = path.join(root, 'manifest.json');
  manifest.source.revision = 'a'.repeat(40);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const outputRoot = path.join(root, 'output');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { sourceRoot, manifestPath, outputRoot };
}

test('imports upright and italic Maple Mono variable fonts as one family', t => {
  const fixture = makeFixture(t);
  const result = importMapleMono({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: false,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 1);
  assert.equal(result.fileCount, 2);
  assert.equal(result.skipped.length, 0);
  assert.equal(result.fonts[0].family, 'Maple Mono');
  assert.equal(result.fonts[0].license.spdxId, 'OFL-1.1');
  assert.equal(result.fonts[0].license.redistributionAllowed, true);
  assert.equal(result.fonts[0].license.embeddingAllowed, true);
  assert.deepEqual(result.fonts[0].files.map(file => file.face.style).sort(), ['italic','normal']);
  assert.ok(result.fonts[0].files.every(file => file.face.axes.some(axis => axis.tag === 'wght')));
  assert.ok(fs.existsSync(path.join(fixture.outputRoot, 'licenses', 'maple-mono', 'OFL.txt')));
});

test('rejects restricted embedding on either Maple Mono face', t => {
  const fixture = makeFixture(t, { restricted: 'italic' });
  const result = importMapleMono({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: true,
    requireAll: false,
    allowUnpinned: true
  });
  assert.equal(result.fileCount, 1);
  assert.equal(result.skipped.length, 1);
  assert.equal(result.skipped[0].file, upstreamManifest.files[1].path);
  assert.match(result.skipped[0].reason, /restricted or preview-\/print-only embedding flags/);
});
