import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { importSunghyunSans } from '../scripts/import-sunghyun-sans.mjs';

const repositoryRoot = path.resolve(new URL('..', import.meta.url).pathname);
const upstreamManifest = JSON.parse(fs.readFileSync(path.join(repositoryRoot, 'sources', 'sunghyun-sans.json'), 'utf8'));
const licenseText = `Copyright 2026 The Sunghyun Sans Project Authors (https://github.com/anaclumos/sunghyun-sans)

Based on Pretendard (https://github.com/orioncactus/pretendard):
Copyright (c) 2021, Kil Hyung-jin, with Reserved Font Name 'Pretendard'.
Copyright 2014-2021 Adobe, with Reserved Font Name 'Source'.
Copyright (c) 2016 The Inter Project Authors, with Reserved Font Name 'Inter'.
Copyright 2021 The M+ FONTS Project Authors, with Reserved Font Name 'M PLUS 1'.

This Font Software is licensed under the SIL Open Font License, Version 1.1.
SIL OPEN FONT LICENSE Version 1.1
PERMISSION & CONDITIONS
TERMINATION
DISCLAIMER
`;
const authorsText = "# Authors\nSunghyun Cho";
const contributorsText = "# Contributors\nPretendard\nInter\nSource Han Sans\nThe M+ FONTS Project Authors";

function toBigEndianUtf16(value) {
  const encoded = Buffer.from(value, 'utf16le');
  for (let index = 0; index < encoded.length; index += 2) {
    const byte = encoded[index];
    encoded[index] = encoded[index + 1];
    encoded[index + 1] = byte;
  }
  return encoded;
}

function makeFont(family, weight, fsType = 0) {
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(weight, 4);
  os2.writeUInt16BE(fsType, 8);
  const nameRecords = [
    { id: 0, value: 'Copyright 2026 The Sunghyun Sans Project Authors' },
    { id: 16, value: family }
  ];
  const encoded = nameRecords.map(item => ({ ...item, bytes: toBigEndianUtf16(item.value) }));
  const storageOffset = 6 + encoded.length * 12;
  const nameLength = storageOffset + encoded.reduce((sum, item) => sum + item.bytes.length, 0);
  const name = Buffer.alloc(nameLength);
  name.writeUInt16BE(0, 0);
  name.writeUInt16BE(encoded.length, 2);
  name.writeUInt16BE(storageOffset, 4);
  let stringOffset = 0;
  encoded.forEach((item, index) => {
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
  output.write('OTTO', 0, 'ascii');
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

function makeFixture(t, { restrictedFamily = '', corruptFamily = '' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-sunghyun-sans-'));
  const sourceRoot = path.join(root, 'source');
  fs.mkdirSync(sourceRoot, { recursive: true });
  fs.writeFileSync(path.join(sourceRoot, 'LICENSE'), licenseText);
  fs.writeFileSync(path.join(sourceRoot, 'AUTHORS.txt'), authorsText);
  fs.writeFileSync(path.join(sourceRoot, 'CONTRIBUTORS.txt'), contributorsText);
  const manifest = structuredClone(upstreamManifest);
  for (const candidate of manifest.candidateFamilies) {
    for (const file of candidate.sourceFiles) {
      const destination = path.join(sourceRoot, ...file.path.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      const bytes = makeFont(candidate.family, file.weight, candidate.family === restrictedFamily && file.weight === 100 ? 2 : 0);
      fs.writeFileSync(destination, bytes);
      file.size = bytes.length;
      file.gitBlobSha1 = gitBlobSha1(bytes);
      if (candidate.family === corruptFamily && file.weight === 100) file.gitBlobSha1 = '0'.repeat(40);
    }
  }
  const manifestPath = path.join(root, 'manifest.json');
  manifest.source.revision = 'a'.repeat(40);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const outputRoot = path.join(root, 'output');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, sourceRoot, manifestPath, outputRoot };
}

test('imports all five families and all nine weights with exact names and full OFL notices', t => {
  const fixture = makeFixture(t);
  const result = importSunghyunSans({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: false,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 5);
  assert.equal(result.fileCount, 45);
  assert.equal(result.skipped.length, 0);
  assert.deepEqual(
    result.fonts.map(font => font.family).sort(),
    upstreamManifest.candidateFamilies.map(item => item.family).sort()
  );
  for (const font of result.fonts) {
    assert.equal(font.license.spdxId, 'OFL-1.1');
    assert.equal(font.license.redistributionAllowed, true);
    assert.equal(font.license.embeddingAllowed, true);
    assert.equal(font.license.reservedFontName, true);
    assert.equal(font.files.length, 9);
    assert.deepEqual(font.files.map(file => file.face.weight).sort((a,b)=>a-b), [100,200,300,400,500,600,700,800,900]);
    assert.ok(font.files.every(file => file.format === 'otf' && file.sha256.length === 64));
  }
  for (const notice of ['LICENSE.txt','AUTHORS.txt','CONTRIBUTORS.txt']) {
    assert.ok(fs.existsSync(path.join(fixture.outputRoot, 'licenses', 'sunghyun-sans', notice)));
  }
});

test('rejects a restricted face without silently importing the rest of that family', t => {
  const family = upstreamManifest.candidateFamilies[0].family;
  const fixture = makeFixture(t, { restrictedFamily: family });
  const result = importSunghyunSans({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: true,
    requireAll: false,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 4);
  assert.equal(result.skipped.length, 1);
  assert.equal(result.skipped[0].family, family);
  assert.match(result.skipped[0].reason, /restricted or preview\/print-only embedding/);
});

test('rejects a face whose exact pinned upstream Git blob hash does not match', t => {
  const family = upstreamManifest.candidateFamilies[0].family;
  const fixture = makeFixture(t, { corruptFamily: family });
  const result = importSunghyunSans({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: true,
    requireAll: false,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 4);
  assert.equal(result.skipped.length, 1);
  assert.equal(result.skipped[0].family, family);
  assert.match(result.skipped[0].reason, /Git blob SHA-1 differs/);
});
