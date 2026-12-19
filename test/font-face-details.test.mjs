import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFontFaceDetails, sameWeight } from '../scripts/create-font-face-details.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('checked-in face details are generated from the exact local font binaries', () => {
  const generated = createFontFaceDetails({ rootDir: ROOT });
  const checkedIn = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogue/font-details.json'), 'utf8'));
  assert.deepEqual(checkedIn, generated);
});

test('ArtCraft-imported variable font families retain their exact binary face identities', () => {
  const result = createFontFaceDetails({ rootDir: ROOT });
  const archivo = result.families.find(family => family.id === 'archivo');
  const geistMono = result.families.find(family => family.id === 'geist-mono');

  assert.ok(archivo);
  assert.ok(geistMono);
  assert.deepEqual(archivo.files.map(file => [file.fullName, file.postScriptName]), [
    ['Archivo SemiBold', 'Archivo-SemiBold']
  ]);
  assert.deepEqual(geistMono.files.map(file => [file.fullName, file.postScriptName]), [
    ['Geist Mono Regular', 'GeistMono-Regular']
  ]);
  assert.deepEqual(archivo.reservedFontNames, []);
  assert.deepEqual(geistMono.reservedFontNames, []);
});

test('existing font families keep the reserved names required by their full OFL notices', () => {
  const result = createFontFaceDetails({ rootDir: ROOT });
  const byId = new Map(result.families.map(family => [family.id, family.reservedFontNames]));
  assert.deepEqual(byId.get('ibmplexsans'), ['Plex']);
  assert.deepEqual(byId.get('playfairdisplay'), ['Playfair Display']);
  assert.deepEqual(byId.get('carter-one'), ['Carter', 'Carter One']);
});


test('generated face details preserve canonical category and discovery collection metadata', () => {
  const result = createFontFaceDetails({ rootDir: ROOT });
  const byId = new Map(result.families.map(family => [family.id, family]));
  assert.equal(byId.get('inter').category, 'Sans Serif');
  assert.deepEqual(byId.get('inter').collections, ['Sans Serif', 'Variable Fonts', 'International and Script-specific']);
  assert.equal(byId.get('roboto').category, 'Sans Serif');
  assert.deepEqual(byId.get('roboto').collections, ["Sans Serif","Variable Fonts","Condensed and Expanded","International and Script-specific","Symbols, Icons and Emoji"]);
  assert.equal(byId.get('opensans').category, 'Sans Serif');
  assert.deepEqual(byId.get('opensans').collections, ["Sans Serif","Variable Fonts","Condensed and Expanded","International and Script-specific","Symbols, Icons and Emoji"]);
  assert.equal(byId.get('ibmplexsans').category, 'Sans Serif');
  assert.deepEqual(byId.get('ibmplexsans').collections, ["Sans Serif","Variable Fonts","Condensed and Expanded","International and Script-specific"]);
  assert.equal(byId.get('playfairdisplay').category, 'Serif');
  assert.deepEqual(byId.get('playfairdisplay').collections, ["Serif","Variable Fonts","International and Script-specific"]);
  assert.equal(byId.get('archivo').category, 'Sans Serif');
  assert.deepEqual(byId.get('archivo').collections, ["Sans Serif","Variable Fonts","Condensed and Expanded","International and Script-specific"]);
  assert.equal(byId.get('geist-mono').category, 'Monospace');
  assert.deepEqual(byId.get('geist-mono').collections, ["Monospace","Variable Fonts","International and Script-specific","Monospace and Coding"]);
  assert.equal(byId.get('carter-one').category, 'Display');
  assert.deepEqual(byId.get('carter-one').collections, ["Display","Display and Decorative"]);
});

test('only the two known legacy weights of static fonts are accepted', () => {
  const inspected = (weight, axes = []) => ({ weight, axes });
  assert.equal(sameWeight(inspected(250), { weight: 100 }), true);
  assert.equal(sameWeight(inspected(275), { weight: 200 }), true);
  assert.equal(sameWeight(inspected(250), { weight: 200 }), false);
  assert.equal(sameWeight(inspected(300), { weight: 200 }), false);
  assert.equal(sameWeight(inspected(250, [{ tag: 'wght' }]), { weight: 100 }), false);
});
