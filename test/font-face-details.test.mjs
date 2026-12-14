import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFontFaceDetails } from '../scripts/create-font-face-details.mjs';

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
