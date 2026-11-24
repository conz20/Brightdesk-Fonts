import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { importMonaspace } from '../scripts/import-monaspace.mjs';

const repositoryRoot = path.resolve(new URL('..', import.meta.url).pathname);
const upstreamManifest = JSON.parse(fs.readFileSync(path.join(repositoryRoot, 'sources', 'monaspace.json'), 'utf8'));
const licenseText = `Copyright (c) 2023, GitHub https://github.com/githubnext/monaspace
with Reserved Font Name "Monaspace", including subfamilies: "Argon", "Neon", "Xenon", "Radon", and "Krypton"

This Font Software is licensed under the SIL Open Font License, Version 1.1.
SIL OPEN FONT LICENSE Version 1.1
PERMISSION & CONDITIONS
TERMINATION
DISCLAIMER
`;
const authorsText = "GitHub Next <next@github.com>";
const contributorsText = "Riley Cran\nHeather Cran Arrow\nDanelle Cheney\nIdan Gazit\nCole Bemis";

function toBigEndianUtf16(value) {
  const encoded = Buffer.from(value, 'utf16le');
  for (let index = 0; index < encoded.length; index += 2) {
    const byte = encoded[index];
    encoded[index] = encoded[index + 1];
    encoded[index + 1] = byte;
  }
  return encoded;
}

function fixed(value) {
  return Math.round(value * 65536);
}

function makeFont(family, fsType = 0, includeWeightAxis = true) {
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(400, 4);
  os2.writeUInt16BE(fsType, 8);
  const entries = [
    { id: 0, value: 'Copyright (c) 2023, GitHub' },
    { id: 16, value: family }
  ];
  const encoded = entries.map(item => ({ ...item, bytes: toBigEndianUtf16(item.value) }));
  const storageOffset = 6 + encoded.length * 12;
  const name = Buffer.alloc(storageOffset + encoded.reduce((sum, item) => sum + item.bytes.length, 0));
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

  const axes = (includeWeightAxis ? [
    ['wght',100,400,900],
    ['wdth',85,100,115],
    ['ital',0,0,1],
    ['slnt',-10,0,0]
  ] : [
    ['wdth',85,100,115],
    ['ital',0,0,1]
  ]);
  const fvar = Buffer.alloc(16 + axes.length * 20);
  fvar.writeUInt16BE(16, 4);
  fvar.writeUInt16BE(axes.length, 8);
  fvar.writeUInt16BE(20, 10);
  axes.forEach(([tag,min,def,max], index) => {
    const row = 16 + index * 20;
    fvar.write(tag, row, 'ascii');
    fvar.writeInt32BE(fixed(min), row + 4);
    fvar.writeInt32BE(fixed(def), row + 8);
    fvar.writeInt32BE(fixed(max), row + 12);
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

function makeFixture(t, { restrictedFamily = '', corruptFamily = '', missingWeightAxisFamily = '' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-monaspace-'));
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
      const bytes = makeFont(candidate.family, candidate.family === restrictedFamily ? 2 : 0, candidate.family !== missingWeightAxisFamily);
      fs.writeFileSync(destination, bytes);
      file.size = bytes.length;
      file.gitBlobSha1 = gitBlobSha1(bytes);
      if (candidate.family === corruptFamily) file.gitBlobSha1 = '0'.repeat(40);
    }
  }
  const manifestPath = path.join(root, 'manifest.json');
  manifest.source.revision = 'b'.repeat(40);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const outputRoot = path.join(root, 'output');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, sourceRoot, manifestPath, outputRoot };
}

test('imports all five variable families with all real axes and complete OFL attribution', t => {
  const fixture = makeFixture(t);
  const result = importMonaspace({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: false,
    requireAll: true,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 5);
  assert.equal(result.fileCount, 5);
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
    assert.equal(font.files.length, 1);
    assert.deepEqual(font.files[0].face.axes.map(axis => axis.tag), ['wght','wdth','ital','slnt']);
  }
  for (const notice of ['LICENSE.txt','AUTHORS.txt','CONTRIBUTORS.txt']) {
    assert.ok(fs.existsSync(path.join(fixture.outputRoot, 'licenses', 'monaspace', notice)));
  }
});

test('rejects a family whose binary does not expose the required weight axis', t => {
  const family = upstreamManifest.candidateFamilies[0].family;
  const fixture = makeFixture(t, { missingWeightAxisFamily: family });
  const result = importMonaspace({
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
  assert.match(result.skipped[0].reason, /weight-variable Monaspace font/);
});

test('rejects restricted variable fonts and hash mismatches family-atomically', t => {
  const restricted = upstreamManifest.candidateFamilies[0].family;
  const corrupt = upstreamManifest.candidateFamilies[1].family;
  const fixture = makeFixture(t, { restrictedFamily: restricted, corruptFamily: corrupt });
  const result = importMonaspace({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: true,
    requireAll: false,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 3);
  assert.equal(result.skipped.length, 2);
  assert.ok(result.skipped.some(item => item.family === restricted && /restricted or preview\/print-only embedding/.test(item.reason)));
  assert.ok(result.skipped.some(item => item.family === corrupt && /Git blob SHA-1 differs/.test(item.reason)));
});
