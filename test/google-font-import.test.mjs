import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOOGLE_FONTS_REVISION,
  classifyFontLicense,
  parseProtoScalar,
  parseProtoRepeated,
  parseBlocks,
  familyCategory,
  makeCollections,
  portableRelativePath
} from '../scripts/import-google-fonts.mjs';

test('pins the source to the reviewed official Google Fonts snapshot', () => {
  assert.equal(GOOGLE_FONTS_REVISION, '06bfe0d62a98375cb09c942fa18e68bd32cff057');
});

test('parses escaped protobuf strings and repeated subsets', () => {
  assert.equal(parseProtoScalar('name: "Family with \\\\"quotes\\\\""', 'name'), 'Family with "quotes"');
  assert.deepEqual(parseProtoRepeated('subsets: "latin"\\nsubsets: "latin-ext"', 'subsets'), ['latin', 'latin-ext']);
});

test('isolates each nested family font face record', () => {
  const source = 'name: "Dancing Script"\\nfonts {\\n name: "Dancing Script"\\n filename: "DancingScript[wght].ttf"\\n}\\n';
  const result = parseBlocks(source, 'fonts');
  assert.equal(result.length, 1);
  assert.equal(parseProtoScalar(result[0], 'filename'), 'DancingScript[wght].ttf');
});

test('recognises only the three reviewed Google Fonts licence classes', () => {
  assert.equal(classifyFontLicense('SIL OPEN FONT LICENSE Version 1.1'), 'OFL-1.1');
  assert.equal(classifyFontLicense('UBUNTU FONT LICENCE Version 1.0'), 'UFL-1.0');
  assert.equal(classifyFontLicense('Apache License\\nVersion 2.0, January 2004'), 'Apache-2.0');
  assert.equal(classifyFontLicense('Personal use only'), '');
});

test('provides real library groupings without changing family names', () => {
  assert.equal(familyCategory('MONOSPACE'), 'Monospace');
  assert.equal(familyCategory('HANDWRITING'), 'Handwriting');
  assert.ok(makeCollections('Carlito', 'Sans Serif', [], ['Latin']).includes('Microsoft Compatibility'));
});

test('rejects non-portable paths and accepts safe upstream family file names', () => {
  assert.equal(portableRelativePath('assets/fonts/ofl/sample/Regular.ttf'), true);
  assert.equal(portableRelativePath('assets/fonts/ofl/CON/Regular.ttf'), false);
  assert.equal(portableRelativePath('assets/fonts/ofl/family/Bad?.ttf'), false);
});
