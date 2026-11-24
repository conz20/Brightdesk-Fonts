import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { importHack } from '../scripts/import-hack.mjs';

const repositoryRoot = path.resolve(new URL('..', import.meta.url).pathname);
const upstreamManifest = JSON.parse(fs.readFileSync(path.join(repositoryRoot, 'sources', 'hack.json'), 'utf8'));
const licenseText = `The work in the Hack project is Copyright 2018 Source Foundry Authors and licensed under the MIT License

The work in the DejaVu project was committed to the public domain.

Bitstream Vera Sans Mono Copyright 2003 Bitstream Inc. and licensed under the Bitstream Vera License with Reserved Font Names "Bitstream" and "Vera"

MIT License
Copyright (c) 2018 Source Foundry Authors
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction.

BITSTREAM VERA LICENSE
Copyright (c) 2003 by Bitstream, Inc. All Rights Reserved.
The Font Software may be modified, altered, or added to, only if the fonts are renamed to names not containing either the words "Bitstream" or the word "Vera".
The Font Software may be sold as part of a larger software package but no copy may be sold by itself.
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

function makeFont({ weight, italic, fsType = 0 }) {
  const family = 'Hack';
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(weight, 4);
  os2.writeUInt16BE(fsType, 8);
  os2.writeUInt16BE(italic ? 1 : 0, 62);
  const entries = [
    { id: 0, value: 'Copyright 2018 Source Foundry Authors and Bitstream Inc.' },
    { id: 4, value: 'Hack ' + (weight === 700 ? 'Bold' : 'Regular') + (italic ? ' Italic' : '') },
    { id: 5, value: 'Version 3.003' },
    { id: 6, value: 'Hack-' + (weight === 700 ? 'Bold' : 'Regular') + (italic ? 'Italic' : '') },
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

function gitBlobSha1(bytes) {
  return createHash('sha1').update(Buffer.from('blob ' + bytes.length + '\0')).update(bytes).digest('hex');
}

function makeFixture(t, { restricted = '' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-hack-'));
  const sourceRoot = path.join(root, 'source');
  fs.mkdirSync(path.join(sourceRoot, 'build', 'ttf'), { recursive: true });
  fs.writeFileSync(path.join(sourceRoot, 'LICENSE.md'), licenseText);
  const manifest = structuredClone(upstreamManifest);
  for (const item of manifest.files) {
    const isItalic = item.style === 'italic';
    const bytes = makeFont({ weight: item.weight, italic: isItalic, fsType: restricted === item.path ? 2 : 0 });
    const destination = path.join(sourceRoot, ...item.path.split('/'));
    fs.writeFileSync(destination, bytes);
    item.size = bytes.length;
    item.sha = gitBlobSha1(bytes);
  }
  const manifestPath = path.join(root, 'manifest.json');
  manifest.source.revision = 'f'.repeat(40);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const outputRoot = path.join(root, 'output');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { sourceRoot, manifestPath, outputRoot };
}

test('imports all four Hack faces and retains the full composite MIT/Bitstream/DejaVu notice', t => {
  const fixture = makeFixture(t);
  const result = importHack({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: false,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 1);
  assert.equal(result.fileCount, 4);
  assert.equal(result.skipped.length, 0);
  assert.deepEqual(result.fonts[0].family, 'Hack');
  assert.equal(result.fonts[0].license.spdxId, 'MIT');
  assert.equal(result.fonts[0].license.redistributionAllowed, true);
  assert.equal(result.fonts[0].license.embeddingAllowed, true);
  assert.equal(result.fonts[0].license.reservedFontName, true);
  assert.deepEqual(result.fonts[0].files.map(file => file.face.style + ':' + file.face.weight).sort(),
    ['italic:400','italic:700','normal:400','normal:700']);
  assert.ok(fs.existsSync(path.join(fixture.outputRoot, 'licenses', 'hack', 'LICENSE.txt')));
});

test('rejects one restricted face instead of silently importing a partial family', t => {
  const restricted = upstreamManifest.files[0].path;
  const fixture = makeFixture(t, { restricted });
  const result = importHack({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: true,
    requireAll: false,
    allowUnpinned: true
  });
  assert.equal(result.fileCount, 3);
  assert.equal(result.skipped.length, 1);
  assert.equal(result.skipped[0].file, restricted);
  assert.match(result.skipped[0].reason, /restricted or preview-\/print-only embedding flags/);
});
