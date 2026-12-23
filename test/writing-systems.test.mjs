import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { canonicalFamilyName } from '../src/download-index.mjs';
import { listLanguages, writingSystemNames, writingSystemsFromRanges } from '../src/writing-systems.mjs';

const readCatalogue = name => JSON.parse(readFileSync(new URL('../catalogue/' + name, import.meta.url), 'utf8'));
const LATIN = [[0x41, 0x5a], [0x61, 0x7a]];

test('a stray character is not treated as support for a writing system', () => {
  const baht = [0x0e3f, 0x0e3f];
  const ruble = [0x20bd, 0x20bd];
  const mu = [0x03bc, 0x03bc];
  assert.deepEqual(writingSystemsFromRanges([...LATIN, mu, baht, ruble]), ['Latin']);
  assert.deepEqual(writingSystemsFromRanges([]), []);
});

test('complete alphabets outside the basic plane and large scripts are recognised', () => {
  assert.deepEqual(writingSystemsFromRanges([[0x1e900, 0x1e943]]), ['Adlam']);
  assert.ok(writingSystemsFromRanges([[0x4e00, 0x9fff]]).includes('Han'));
  assert.ok(!writingSystemsFromRanges([[0x4e00, 0x4e40]]).includes('Han'), 'a few dozen characters cannot set Chinese or Japanese');
});

test('Vietnamese needs its own letters as well as Latin', () => {
  assert.ok(!writingSystemsFromRanges([[0x41, 0x17f]]).includes('Vietnamese'));
  assert.ok(writingSystemsFromRanges([[0x41, 0x1b0], [0x1ea0, 0x1ef9]]).includes('Vietnamese'));
});

test('every listed language uses known writing systems and has at least one font', () => {
  const known = new Set(writingSystemNames());
  const families = [...readCatalogue('fonts.json').fonts, ...readCatalogue('download-index.json').families];
  const languages = listLanguages();
  assert.equal(new Set(languages.map(item => item.tag)).size, languages.length);
  for (const { tag, name, nativeName, writingSystems } of languages) {
    assert.equal(Intl.getCanonicalLocales(tag)[0], tag);
    assert.ok(name && nativeName && writingSystems.length);
    assert.ok(writingSystems.every(system => known.has(system)), name);
    assert.ok(families.some(family => writingSystems.every(system => family.scripts.includes(system))), name + ' has no font');
  }
});

test('fonts that draw blanks, blocks or barcodes are not offered for any language', () => {
  const odd = readCatalogue('download-index.json').families.filter(family => /^(?:Adobe Blank|Redacted|Flow |Libre Barcode)/.test(family.family));
  assert.ok(odd.length > 5);
  for (const family of odd) assert.deepEqual(family.scripts, ['Symbols'], family.family);
});

test('each suggested replacement for a Microsoft font is in the catalogue', () => {
  const names = new Set([...readCatalogue('fonts.json').fonts, ...readCatalogue('download-index.json').families].map(item => canonicalFamilyName(item.family)));
  const suggested = readCatalogue('system-only-fonts.json').families.filter(item => item.alternative);
  assert.equal(suggested.find(item => item.family === 'Times New Roman')?.alternative, 'Tinos');
  for (const item of suggested) assert.ok(names.has(canonicalFamilyName(item.alternative)), item.family);
});
