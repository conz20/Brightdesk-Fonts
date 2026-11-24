import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { importNotoCJK } from '../scripts/import-noto-cjk.mjs';

const repositoryRoot = path.resolve(new URL('..', import.meta.url).pathname);
const sourceManifest = JSON.parse(fs.readFileSync(path.join(repositoryRoot, 'sources', 'noto-cjk.json'), 'utf8'));

function makeFont(family, fsType = 0) {
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(400, 4);
  os2.writeUInt16BE(fsType, 8);
  const fvar = Buffer.alloc(36);
  fvar.writeUInt16BE(16, 4);
  fvar.writeUInt16BE(1, 8);
  fvar.writeUInt16BE(20, 10);
  fvar.write('wght', 16, 'ascii');
  fvar.writeInt32BE(100 * 65536, 20);
  fvar.writeInt32BE(400 * 65536, 24);
  fvar.writeInt32BE(900 * 65536, 28);

  const toBigEndianUtf16 = value => {
    const encoded = Buffer.from(value, 'utf16le');
    for (let i = 0; i < encoded.length; i += 2) {
      const byte = encoded[i];
      encoded[i] = encoded[i + 1];
      encoded[i + 1] = byte;
    }
    return encoded;
  };
  const familyBytes = toBigEndianUtf16(family);
  const copyrightBytes = toBigEndianUtf16('Copyright 2024 Example Author, with Reserved Font Name "Source".');
  const name = Buffer.alloc(30 + copyrightBytes.length + familyBytes.length);
  name.writeUInt16BE(0, 0);
  name.writeUInt16BE(2, 2);
  name.writeUInt16BE(30, 4);
  name.writeUInt16BE(3, 6);
  name.writeUInt16BE(1, 8);
  name.writeUInt16BE(0x0409, 10);
  name.writeUInt16BE(0, 12);
  name.writeUInt16BE(copyrightBytes.length, 14);
  name.writeUInt16BE(0, 16);
  name.writeUInt16BE(3, 18);
  name.writeUInt16BE(1, 20);
  name.writeUInt16BE(0x0409, 22);
  name.writeUInt16BE(16, 24);
  name.writeUInt16BE(familyBytes.length, 26);
  name.writeUInt16BE(copyrightBytes.length, 28);
  copyrightBytes.copy(name, 30);
  familyBytes.copy(name, 30 + copyrightBytes.length);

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

  const tables = [['OS/2', os2], ['fvar', fvar], ['name', name], ['cmap', cmap]];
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
    const p = 12 + index * 16;
    output.write(row.tag, p, 'ascii');
    output.writeUInt32BE(row.offset, p + 8);
    output.writeUInt32BE(row.bytes.length, p + 12);
    row.bytes.copy(output, row.offset);
  });
  return output;
}

function createFixture(t, { restrictedFamily = '' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-noto-cjk-'));
  const sourceRoot = path.join(root, 'source');
  fs.mkdirSync(path.join(sourceRoot, 'Sans'), { recursive: true });
  fs.writeFileSync(path.join(sourceRoot, 'Sans', 'LICENSE'), 'SIL OPEN FONT LICENSE Version 1.1\nFull test licence text.\n');
  const manifest = structuredClone(sourceManifest);
  for (const candidate of manifest.candidateFamilies) {
    for (const relativePath of candidate.sourceFiles) {
      const destination = path.join(sourceRoot, ...relativePath.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, makeFont(candidate.family, candidate.family === restrictedFamily ? 2 : 0));
    }
  }
  const manifestPath = path.join(root, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const outputRoot = path.join(root, 'output');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, sourceRoot, manifestPath, outputRoot };
}

test('imports all five CJK monospace language variants with their embedded copyright and OFL notice', t => {
  const fixture = createFixture(t);
  const result = importNotoCJK({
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
  assert.deepEqual(result.fonts.map(font => font.family).sort(), sourceManifest.candidateFamilies.map(item => item.family).sort());
  for (const font of result.fonts) {
    assert.equal(font.license.spdxId, 'OFL-1.1');
    assert.equal(font.license.redistributionAllowed, true);
    assert.equal(font.license.embeddingAllowed, true);
    assert.equal(font.license.reservedFontName, true);
    assert.ok(font.files[0].sha256);
  }
  assert.ok(fs.existsSync(path.join(fixture.outputRoot, 'licenses', 'noto-cjk', 'OFL.txt')));
});

test('rejects a family whose font binary has restricted document-embedding flags', t => {
  const family = sourceManifest.candidateFamilies[0].family;
  const fixture = createFixture(t, { restrictedFamily: family });
  const result = importNotoCJK({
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

test('rejects unsafe paths rather than reading outside the pinned Noto repository', t => {
  const fixture = createFixture(t);
  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  manifest.candidateFamilies[0].sourceFiles = ['../../outside.ttf'];
  fs.writeFileSync(fixture.manifestPath, JSON.stringify(manifest));

  const result = importNotoCJK({
    sourceRoot: fixture.sourceRoot,
    manifestPath: fixture.manifestPath,
    outputRoot: fixture.outputRoot,
    dryRun: true,
    requireAll: false,
    allowUnpinned: true
  });

  assert.equal(result.familyCount, 4);
  assert.ok(result.skipped.some(item => /unsafe Noto CJK source path/.test(item.reason)));
});
