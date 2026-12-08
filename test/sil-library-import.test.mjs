import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { importSILLibrary } from '../scripts/import-sil-library.mjs';

function makeFont({ family = 'Sample Sans', italic = false, fsType = 0 } = {}) {
  const os2 = Buffer.alloc(64);
  os2.writeUInt16BE(400, 4);
  os2.writeUInt16BE(fsType, 8);
  os2.writeUInt16BE(italic ? 1 : 0, 62);
  const fvar = Buffer.alloc(36);
  fvar.writeUInt16BE(16, 4);
  fvar.writeUInt16BE(1, 8);
  fvar.writeUInt16BE(20, 10);
  fvar.write('wght', 16, 'ascii');
  fvar.writeInt32BE(100 * 65536, 20);
  fvar.writeInt32BE(400 * 65536, 24);
  fvar.writeInt32BE(900 * 65536, 28);

  const familyBytes = Buffer.from(family, 'utf16le');
  for (let i = 0; i < familyBytes.length; i += 2) {
    const byte = familyBytes[i];
    familyBytes[i] = familyBytes[i + 1];
    familyBytes[i + 1] = byte;
  }
  const name = Buffer.alloc(18 + familyBytes.length);
  name.writeUInt16BE(0, 0);
  name.writeUInt16BE(1, 2);
  name.writeUInt16BE(18, 4);
  name.writeUInt16BE(3, 6);
  name.writeUInt16BE(1, 8);
  name.writeUInt16BE(0x0409, 10);
  name.writeUInt16BE(16, 12);
  name.writeUInt16BE(familyBytes.length, 14);
  name.writeUInt16BE(0, 16);
  familyBytes.copy(name, 18);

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

function createFixture(t, { files = ['Regular.ttf'], binaries, distributable = true, license = 'OFL', packagepathOverrides = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-sil-library-'));
  const folder = path.join(root, 'fonts', 'sil', 'sample');
  fs.mkdirSync(folder, { recursive: true });
  fs.mkdirSync(path.join(root, 'basefiles'), { recursive: true });
  const fileMap = {};
  for (let index = 0; index < files.length; index += 1) {
    const filename = files[index];
    const relative = packagepathOverrides[filename] || filename;
    fileMap[filename] = { axes: { ital: index === 1 ? 1 : 0, wght: index === 1 ? 700 : 400 }, packagepath: relative };
    if (!relative.includes('..')) {
      const destination = path.join(folder, ...relative.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, binaries?.[filename] || makeFont({ italic: index === 1 }));
    }
  }
  const familyManifest = {
    sample: {
      family: 'Sample Sans',
      version: '1.000',
      files: fileMap
    }
  };
  fs.writeFileSync(path.join(folder, 'fontmanifest.json'), JSON.stringify(familyManifest));
  fs.writeFileSync(path.join(folder, 'OFL.txt'), [
    'Copyright (c) 2024 Example SIL Font Authors.',
    'with Reserved Font Name "Sample Sans".',
    '',
    'Copyright (c) 2021 Secondary Language Contributors.',
    'with Reserved Font Name "Secondary".',
    '',
    'SIL OPEN FONT LICENSE Version 1.1',
    'This fixture contains the complete reviewed licence text for testing.'
  ].join('\n'));
  fs.writeFileSync(path.join(root, 'basefiles', 'sample_base.json'), JSON.stringify({
    sample: { distributable, family: 'Sample Sans', familyid: 'sample', license, source: 'SIL', status: 'current' }
  }));
  const manifestPath = path.join(root, 'source-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify({
    schemaVersion: 1,
    source: {
      repository: 'https://github.com/silnrsi/fonts',
      revision: '1d947c300c1936956c9443fb8b44713defda239d',
      retrievedAt: '2026-11-24'
    },
    intakePolicy: { acceptedSpdxIds: ['OFL-1.1'] }
  }));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, manifestPath };
}

const output = root => path.join(root, 'generated');

test('imports distinct SIL desktop faces while retaining family and face metadata', t => {
  const fixture = createFixture(t, { files: ['Regular.ttf', 'Italic.ttf'] });
  const result = importSILLibrary({
    sourceRoot: fixture.root,
    manifestPath: fixture.manifestPath,
    outputRoot: output(fixture.root),
    dryRun: true,
    requireGitRevision: false
  });
  assert.equal(result.familyCount, 1);
  assert.equal(result.fileCount, 2);
  assert.equal(result.fonts[0].family, 'Sample Sans');
  assert.deepEqual(result.fonts[0].styles, ['italic', 'normal']);
  assert.equal(result.details[0].files[0].internalFamily, 'Sample Sans');
  assert.equal(result.fonts[0].license.reservedFontName, true);
  assert.match(result.fonts[0].license.copyright, /Secondary Language Contributors/);
  assert.deepEqual(result.details[0].reservedFontNames, ['Sample Sans', 'Secondary']);
});

test('deduplicates byte-identical faces but keeps a genuinely different face', t => {
  const regular = makeFont();
  const italic = makeFont({ italic: true });
  const fixture = createFixture(t, {
    files: ['Regular.ttf', 'RegularCopy.ttf', 'Italic.ttf'],
    binaries: { 'Regular.ttf': regular, 'RegularCopy.ttf': regular, 'Italic.ttf': italic }
  });
  const result = importSILLibrary({
    sourceRoot: fixture.root,
    manifestPath: fixture.manifestPath,
    outputRoot: output(fixture.root),
    dryRun: true,
    requireGitRevision: false
  });
  assert.equal(result.fileCount, 2);
  assert.equal(result.fonts[0].files.length, 2);
  assert.ok(result.skipped.some(item => item.reason === 'exact-binary-duplicate-in-family'));
});

test('imports only source folders marked current, distributable and OFL-licensed', t => {
  const fixture = createFixture(t, { distributable: false });
  const result = importSILLibrary({
    sourceRoot: fixture.root,
    manifestPath: fixture.manifestPath,
    outputRoot: output(fixture.root),
    dryRun: true,
    requireGitRevision: false
  });
  assert.equal(result.familyCount, 0);
  assert.equal(result.fileCount, 0);
  assert.ok(result.skipped.some(item => /distributable and OFL-licensed/.test(item.reason)));
});

test('merges new distinct SIL faces into an existing OFL family', t => {
  const fixture = createFixture(t);
  const existing = {
    id: 'sample-sans',
    family: 'Sample Sans',
    version: 'google-fonts-06bfe0d6',
    source: { name: 'Existing source', url: 'https://example.com/fonts', retrievedAt: '2026-11-24' },
    license: {
      spdxId: 'OFL-1.1',
      textFile: 'licenses/sample-sans-OFL.txt',
      licenseUrl: 'https://openfontlicense.org/open-font-license-official-text/',
      copyright: 'Copyright 2023 Existing Authors',
      author: 'Existing Authors',
      redistributionAllowed: true,
      embeddingAllowed: true,
      modificationAllowed: true,
      reservedFontName: true
    },
    styles: ['normal'],
    scripts: ['Latin'],
    files: [{
      path: 'assets/fonts/sample-sans/Existing.ttf',
      format: 'ttf',
      sha256: 'a'.repeat(64),
      face: { id: 'sample-sans-existing', style: 'normal', weight: 400, italic: false, oblique: false, axes: [] }
    }]
  };
  const result = importSILLibrary({
    sourceRoot: fixture.root,
    manifestPath: fixture.manifestPath,
    outputRoot: output(fixture.root),
    catalogueFonts: [existing],
    catalogueDetails: [{ id: 'sample-sans', family: 'Sample Sans', category: 'Other', collections: [], files: [] }],
    dryRun: true,
    requireGitRevision: false
  });
  assert.equal(result.fonts.length, 1);
  assert.equal(result.fonts[0].id, 'sample-sans');
  assert.equal(result.fonts[0].files.length, 2);
  assert.match(result.fonts[0].license.copyright, /Example SIL Font Authors/);
});

test('does not merge a same-named family when its redistribution licence differs', t => {
  const fixture = createFixture(t);
  const existing = {
    id: 'sample-sans',
    family: 'Sample Sans',
    version: '1',
    source: { name: 'Existing source', url: 'https://example.com/fonts', retrievedAt: '2026-11-24' },
    license: {
      spdxId: 'Apache-2.0',
      textFile: 'licenses/sample-sans-LICENSE.txt',
      licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0',
      copyright: 'Copyright Existing Authors',
      author: 'Existing Authors',
      redistributionAllowed: true,
      embeddingAllowed: true,
      modificationAllowed: true,
      reservedFontName: false
    },
    styles: [],
    scripts: [],
    files: []
  };
  const result = importSILLibrary({
    sourceRoot: fixture.root,
    manifestPath: fixture.manifestPath,
    outputRoot: output(fixture.root),
    catalogueFonts: [existing],
    dryRun: true,
    requireGitRevision: false
  });
  assert.equal(result.fonts.length, 0);
  assert.ok(result.skipped.some(item => item.reason === 'existing-family-licence-conflict'));
});

test('rejects unsafe package paths from a family manifest', t => {
  const fixture = createFixture(t, {
    files: ['Escape.ttf'],
    packagepathOverrides: { 'Escape.ttf': '../../outside.ttf' }
  });
  const result = importSILLibrary({
    sourceRoot: fixture.root,
    manifestPath: fixture.manifestPath,
    outputRoot: output(fixture.root),
    dryRun: true,
    requireGitRevision: false
  });
  assert.equal(result.fileCount, 0);
  assert.ok(result.skipped.some(item => /unsafe package path/.test(item.reason)));
});

test('rejects an entire family when one of its faces fails embedding checks', t => {
  const fixture = createFixture(t, {
    files: ['Regular.ttf', 'Restricted.ttf'],
    binaries: {
      'Regular.ttf': makeFont(),
      'Restricted.ttf': makeFont({ fsType: 2 })
    }
  });
  const result = importSILLibrary({
    sourceRoot: fixture.root,
    manifestPath: fixture.manifestPath,
    outputRoot: output(fixture.root),
    dryRun: true,
    requireGitRevision: false
  });
  assert.equal(result.familyCount, 0);
  assert.equal(result.fileCount, 0);
  assert.equal(result.fonts.length, 0);
  assert.ok(result.skipped.some(item => /restricted or preview\/print-only embedding/.test(item.reason)));
});

test('writes only verified desktop font binaries and the matching OFL text', t => {
  const fixture = createFixture(t, { files: ['Regular.ttf', 'Regular.woff'] });
  const result = importSILLibrary({
    sourceRoot: fixture.root,
    manifestPath: fixture.manifestPath,
    outputRoot: output(fixture.root),
    dryRun: false,
    requireGitRevision: false
  });
  assert.equal(result.fileCount, 1);
  assert.equal(fs.readdirSync(path.join(output(fixture.root), 'assets', 'fonts', 'sil-library', 'sil', 'sample')).length, 1);
  assert.ok(fs.existsSync(path.join(output(fixture.root), 'licenses', 'sil-library', 'sil', 'sample', 'OFL.txt')));
});
