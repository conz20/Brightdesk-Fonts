import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  GOOGLE_FONTS_REVISION,
  classifyFontLicense,
  parseProtoScalar,
  parseProtoRepeated,
  parseBlocks,
  familyCategory,
  makeCollections,
  portableRelativePath,
  declaredFaceWeightMatches,
  hasFontFamilyIdentity,
  scanGoogleFonts,
  inspectFontBinary
} from '../scripts/import-google-fonts.mjs';

function makeFont({ family = 'Sample Sans', fsType = 2, italic = false } = {}) {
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
  const copyrightBytes = toBigEndianUtf16('Copyright 2026 Example Font Author');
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

function createSource(t, { binaryFamily = 'Sample Sans', fsType = 2, duplicateBinary = false, italicVariant = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-google-fonts-'));
  for (const directory of ['ofl', 'apache', 'ufl']) fs.mkdirSync(path.join(root, directory));
  const familyDirectory = path.join(root, 'ofl', 'sample-sans');
  fs.mkdirSync(familyDirectory);
  const metadata = [
    'name: "Sample Sans"',
    'designer: "Example Designer"',
    'license: "OFL"',
    'category: "SANS_SERIF"',
    'subsets: "latin"',
    'fonts {',
    ' filename: "SampleSans-Regular.ttf"',
    ' style: "normal"',
    ' weight: 400',
    '}'
  ].join('\n');
  const extraFaces = [];
  if (duplicateBinary) extraFaces.push(['SampleSans-Copy.ttf', 'normal']);
  if (italicVariant) extraFaces.push(['SampleSans-Italic.ttf', 'italic']);
  const completeMetadata = metadata + extraFaces.map(([filename, style]) =>
    '\nfonts {\n filename: "' + filename + '"\n style: "' + style + '"\n weight: 400\n}'
  ).join('');
  fs.writeFileSync(path.join(familyDirectory, 'METADATA.pb'), completeMetadata);
  fs.writeFileSync(path.join(familyDirectory, 'OFL.txt'), 'Copyright 2024 Example Foundry\nSIL OPEN FONT LICENSE Version 1.1\nFull licence text retained in source.\n');
  const normalBytes = makeFont({ family: binaryFamily, fsType });
  fs.writeFileSync(path.join(familyDirectory, 'SampleSans-Regular.ttf'), normalBytes);
  if (duplicateBinary) fs.writeFileSync(path.join(familyDirectory, 'SampleSans-Copy.ttf'), normalBytes);
  if (italicVariant) fs.writeFileSync(path.join(familyDirectory, 'SampleSans-Italic.ttf'), makeFont({ family: binaryFamily, fsType, italic: true }));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function addSameNamedDistinctFamily(root) {
  const familyDirectory = path.join(root, 'apache', 'sample-sans-alternate');
  fs.mkdirSync(familyDirectory);
  const metadata = [
    'name: "Sample Sans"',
    'designer: "Another Designer"',
    'license: "APACHE2"',
    'category: "SANS_SERIF"',
    'subsets: "latin"',
    'fonts {',
    ' filename: "SampleSans-Alternate.ttf"',
    ' style: "normal"',
    ' weight: 400',
    '}'
  ].join('\n');
  fs.writeFileSync(path.join(familyDirectory, 'METADATA.pb'), metadata);
  fs.writeFileSync(path.join(familyDirectory, 'LICENSE.txt'), 'Apache License\nVersion 2.0, January 2004\n');
  fs.writeFileSync(path.join(familyDirectory, 'SampleSans-Alternate.ttf'), makeFont({ family: 'Sample Sans', fsType: 4 }));
}


test('preserves the copyright notice embedded in OpenType name metadata', () => {
  const inspected = inspectFontBinary(makeFont({ family: 'Noto Example' }));
  assert.equal(inspected.family, 'Noto Example');
  assert.equal(inspected.copyright, 'Copyright 2026 Example Font Author');
});

test('pins the source to the reviewed official Google Fonts snapshot', () => {
  assert.equal(GOOGLE_FONTS_REVISION, '06bfe0d62a98375cb09c942fa18e68bd32cff057');
});

test('parses escaped protobuf strings and repeated subsets', () => {
  assert.equal(parseProtoScalar('name: "Family with \\"quotes\\""', 'name'), 'Family with "quotes"');
  assert.deepEqual(parseProtoRepeated('subsets: "latin"\nsubsets: "latin-ext"', 'subsets'), ['latin', 'latin-ext']);
});

test('isolates each nested family font face record', () => {
  const source = 'name: "Dancing Script"\nfonts {\n filename: "DancingScript[wght].ttf"\n}\n';
  const result = parseBlocks(source, 'fonts');
  assert.equal(result.length, 1);
  assert.equal(parseProtoScalar(result[0], 'filename'), 'DancingScript[wght].ttf');
});

test('recognises only the reviewed Google Fonts licence classes', () => {
  assert.equal(classifyFontLicense('SIL OPEN FONT LICENSE Version 1.1'), 'OFL-1.1');
  assert.equal(classifyFontLicense('This Font Software is licensed under the SIL Open Font License, Version 1.1.\n\nSIL Open Font License v1.1'), 'OFL-1.1');
  assert.equal(classifyFontLicense('UBUNTU FONT LICENCE Version 1.0'), 'UFL-1.0');
  assert.equal(classifyFontLicense('SIL OPEN FONT LICENSE Version 1.0 - 22 November 2005'), 'OFL-1.0');
  assert.equal(classifyFontLicense('Apache License\nVersion 2.0, January 2004'), 'Apache-2.0');
  assert.equal(classifyFontLicense('Personal use only'), '');
});

test('retains unquoted and multiple quoted OFL reserved font names', t => {
  const unquotedSource = createSource(t);
  fs.writeFileSync(path.join(unquotedSource, 'ofl', 'sample-sans', 'OFL.txt'), [
    'Copyright 2024 Example Foundry',
    'with Reserved Font Name Sample Sans.',
    '',
    'SIL OPEN FONT LICENSE Version 1.1',
    'Full licence text retained in source.'
  ].join('\n'));
  const unquoted = scanGoogleFonts(unquotedSource, path.join(unquotedSource, 'generated'), { dryRun: true });
  assert.equal(unquoted.fonts[0].license.reservedFontName, true);
  assert.deepEqual(unquoted.details[0].reservedFontNames, ['Sample Sans']);

  const quotedSource = createSource(t);
  fs.writeFileSync(path.join(quotedSource, 'ofl', 'sample-sans', 'OFL.txt'), [
    'Copyright 2024 Example Foundry',
    'with Reserved Font Names "Sample Sans" and "Another Name".',
    '',
    'SIL OPEN FONT LICENSE Version 1.1',
    'Full licence text retained in source.'
  ].join('\n'));
  const quoted = scanGoogleFonts(quotedSource, path.join(quotedSource, 'generated'), { dryRun: true });
  assert.deepEqual(quoted.details[0].reservedFontNames, ['Sample Sans', 'Another Name']);
});

test('parses only OFL header Reserved Font Names for comma and v1.1 title variants', t => {
  for (const title of ['SIL OPEN FONT LICENSE, Version 1.1', 'SIL OPEN FONT LICENSE v1.1']) {
    const source = createSource(t);
    fs.writeFileSync(path.join(source, 'ofl', 'sample-sans', 'OFL.txt'), [
      'Copyright 2024 Example Foundry',
      'with Reserved Font Names "Sample Sans" and "Another Name".',
      '',
      title,
      '',
      'with Reserved Font Name "Body Mention" is explanatory licence text, not a header Reserved Font Name.'
    ].join('\n'));
    const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
    assert.deepEqual(result.details[0].reservedFontNames, ['Sample Sans', 'Another Name'], title);
  }
});

test('ignores explanatory Reserved Font Name mentions and supports typographic quotation marks', t => {
  const source = createSource(t);
  fs.writeFileSync(path.join(source, 'ofl', 'sample-sans', 'OFL.txt'), [
    'Copyright 2024 Example Foundry',
    'Reserved Font Name refers to any names specified as such after the copyright statement.',
    'with Reserved Font Names “Sample Sans” and ‘Another Name’.',
    '',
    'SIL OPEN FONT LICENSE Version 1.1',
    'Full licence text retained in source.'
  ].join('\n'));
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.deepEqual(result.details[0].reservedFontNames, ['Sample Sans', 'Another Name']);
});

test('provides real library groupings without changing family names', () => {
  assert.equal(familyCategory('MONOSPACE'), 'Monospace');
  assert.equal(familyCategory('HANDWRITING'), 'Handwriting');
  assert.ok(makeCollections('Carlito', 'Sans Serif', [], ['Latin']).includes('Microsoft Compatibility'));
});


test('Google font metadata supplies static face weights while binary weight classes remain bounded', () => {
  assert.equal(declaredFaceWeightMatches(100, 250, null), true);
  assert.equal(declaredFaceWeightMatches(200, 275, null), true);
  assert.equal(declaredFaceWeightMatches(400, 700, null), true);
  assert.equal(declaredFaceWeightMatches(0, 400, null), false);
  assert.equal(declaredFaceWeightMatches(400, 1001, null), false);
});

test('Google variable-font nominal weights must stay inside the declared wght axis', () => {
  assert.equal(declaredFaceWeightMatches(400, 300, { min: 300, max: 800 }), true);
  assert.equal(declaredFaceWeightMatches(400, 500, { min: 100, max: 800 }), true);
  assert.equal(declaredFaceWeightMatches(900, 300, { min: 300, max: 800 }), false);
  assert.equal(declaredFaceWeightMatches(400, 300, { min: 500, max: 800 }), false);
});

test('official Google family metadata can identify a face with a localized binary family name', () => {
  assert.equal(hasFontFamilyIdentity('あおぼし One'), true);
  assert.equal(hasFontFamilyIdentity('BIZ UDゴシック'), true);
  assert.equal(hasFontFamilyIdentity(''), false);
  assert.equal(hasFontFamilyIdentity(null), false);
});
test('rejects non-portable paths and accepts safe upstream family file names', () => {
  assert.equal(portableRelativePath('assets/fonts/ofl/sample/Regular.ttf'), true);
  assert.equal(portableRelativePath('assets/fonts/ofl/CON/Regular.ttf'), false);
  assert.equal(portableRelativePath('assets/fonts/ofl/family/Bad?.ttf'), false);
});

test('audits the binary face, real fvar axis and glyph-level cmap coverage', t => {
  const source = createSource(t);
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.equal(result.fonts.length, 1);
  assert.equal(result.fileCount, 1);
  const family = result.fonts[0];
  assert.equal(family.family, 'Sample Sans');
  assert.equal(family.license.redistributionAllowed, true);
  assert.equal(family.license.embeddingAllowed, true);
  assert.deepEqual(family.files[0].face.axes, [{ tag: 'wght', min: 100, default: 400, max: 900 }]);
  const detail = result.details[0].files[0];
  assert.deepEqual(detail.unicodeCoverage.ranges, [[0x0041, 0x0041]]);
  assert.equal(detail.unicodeCoverage.codePointCount, 1);
  assert.equal(detail.documentEmbeddingFlags, 2);
});

test('excludes a family reserved for a separately pinned authoritative publisher source', t => {
  const source = createSource(t);
  const result = scanGoogleFonts(source, path.join(source, 'generated'), {
    dryRun: true,
    preferExternalFamilies: ['Sample Sans']
  });

  assert.equal(result.fonts.length, 0);
  assert.equal(result.details.length, 0);
  assert.equal(result.fileCount, 0);
  assert.equal(result.binaryBytes, 0);
  assert.equal(result.skipped['preferred-publisher-source'], 1);
  assert.deepEqual(result.skippedFamilySamples, [{
    family: 'sample-sans',
    reason: 'preferred-publisher-source',
    detail: 'Imported separately from its explicitly pinned authoritative publisher repository.'
  }]);
});

test('does not collapse distinct typefaces merely because their family display names match', t => {
  const source = createSource(t);
  addSameNamedDistinctFamily(source);
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.equal(result.fonts.length, 2);
  assert.equal(result.fileCount, 2);
  assert.deepEqual(result.fonts.map(font => font.license.author).sort(), ['Another Designer', 'Example Designer']);
});

test('drops byte-for-byte duplicate font binaries while retaining one copy', t => {
  const source = createSource(t, { duplicateBinary: true });
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.equal(result.fonts.length, 1);
  assert.equal(result.fileCount, 1);
  assert.equal(result.fonts[0].files.length, 1);
  assert.equal(result.skipped['duplicate-font-binary'], 1);
});

test('imports only the faces METADATA.pb lists, as Google Fonts serves them', t => {
  const source = createSource(t);
  const family = path.join(source, 'ofl', 'sample-sans');
  fs.mkdirSync(path.join(family, 'static'));
  fs.writeFileSync(path.join(family, 'static', 'SampleSans-Light.ttf'), makeFont({ family: 'Sample Sans' }));
  fs.writeFileSync(path.join(family, 'SampleSans-ExtraLight.ttf'), makeFont({ family: 'Sample Sans', italic: true }));
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.deepEqual(result.fonts.map(font => font.family), ['Sample Sans']);
  assert.deepEqual(result.fonts[0].files.map(file => file.path), ['assets/fonts/ofl/sample-sans/SampleSans-Regular.ttf']);
  assert.equal(result.skipped['undeclared-font-file'], 2);
  assert.equal(result.skipped['missing-face-metadata'] ?? 0, 0);
});

test('accepts a licence file spelled LICENCE.txt, as Ubuntu Sans ships it', t => {
  const source = createSource(t);
  const family = path.join(source, 'ofl', 'sample-sans');
  fs.renameSync(path.join(family, 'OFL.txt'), path.join(family, 'LICENCE.txt'));
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.deepEqual(result.fonts.map(font => font.family), ['Sample Sans']);
  assert.equal(result.skipped['missing-or-mismatched-licence-text'] ?? 0, 0);
});

test('imports an OFL 1.0 family, as Jomolhari and Uchen ship, with its Reserved Font Name', t => {
  const source = createSource(t);
  fs.writeFileSync(path.join(source, 'ofl', 'sample-sans', 'OFL.txt'), [
    'This Font Software is Copyright (c) 2006, Example Foundry',
    'All Rights Reserved.',
    '',
    '"Sample Sans" is a Reserved Font Name for this Font Software.',
    '',
    'This Font Software is licensed under the SIL Open Font License, Version 1.0.',
    '',
    'SIL OPEN FONT LICENSE Version 1.0 - 22 November 2005',
    'Copyright Holder and the Author(s) are named in this body line.',
    '"Body Mention" is a Reserved Font Name only in explanatory text.'
  ].join('\n'));
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.deepEqual(result.fonts.map(font => font.family), ['Sample Sans']);
  assert.equal(result.fonts[0].license.spdxId, 'OFL-1.0');
  assert.equal(result.fonts[0].license.licenseUrl, 'https://spdx.org/licenses/OFL-1.0.html');
  assert.equal(result.fonts[0].license.reservedFontName, true);
  assert.equal(result.fonts[0].license.copyright, 'Copyright (c) 2006, Example Foundry');
  assert.deepEqual(result.details[0].reservedFontNames, ['Sample Sans']);
});

test('still skips a family when METADATA.pb lists none of its files', t => {
  const source = createSource(t);
  const family = path.join(source, 'ofl', 'sample-sans');
  fs.renameSync(path.join(family, 'SampleSans-Regular.ttf'), path.join(family, 'Unlisted-Regular.ttf'));
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.equal(result.fonts.length, 0);
  assert.equal(result.skipped['missing-face-metadata'], 1);
});

test('keeps distinct style files from the same family', t => {
  const source = createSource(t, { italicVariant: true });
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.equal(result.fonts.length, 1);
  assert.equal(result.fileCount, 2);
  assert.deepEqual(result.fonts[0].styles, ['italic', 'normal']);
});

test('preserves metadata and binary family names separately when an official face uses a localized internal name', t => {
  const source = createSource(t, { binaryFamily: 'Different Family' });
  const result = scanGoogleFonts(source, path.join(source, 'generated'), { dryRun: true });
  assert.equal(result.fonts.length, 1);
  assert.equal(result.fonts[0].family, 'Sample Sans');
  assert.equal(result.details[0].files[0].binaryFamilyName, 'Different Family');
  assert.equal(result.skipped['internal-family-name-mismatch'] ?? 0, 0);
});


test('a failed full import preserves the previously generated font pack', t => {
  const source = createSource(t);
  const script = fileURLToPath(new URL('../scripts/import-google-fonts.mjs', import.meta.url));
  const generatedRoot = path.resolve(path.dirname(script), '..', 'generated');
  fs.mkdirSync(generatedRoot, { recursive: true });
  const output = fs.mkdtempSync(path.join(generatedRoot, 'atomic-import-test-'));
  t.after(() => fs.rmSync(output, { recursive: true, force: true }));
  const marker = path.join(output, 'previous-pack.txt');
  fs.writeFileSync(marker, 'keep the last known-good pack');

  const result = spawnSync(process.execPath, [
    script,
    '--source', source,
    '--output', output,
    '--allow-unpinned'
  ], { encoding: 'utf8' });

  assert.notEqual(result.status, 0, 'the intentionally undersized fixture must fail the 1,900-family release gate');
  assert.equal(fs.readFileSync(marker, 'utf8'), 'keep the last known-good pack');
});


test('classifies an explicit OFL 1.1 no-Reserved-Font-Name source with its SPDX variant', () => {
  const licence = fs.readFileSync(new URL('./fixtures/licenses/OFL-1.1-no-RFN.txt', import.meta.url), 'utf8');
  assert.equal(classifyFontLicense(licence), 'OFL-1.1-no-RFN');
});
