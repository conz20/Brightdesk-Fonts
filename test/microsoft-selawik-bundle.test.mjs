import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { checkArchive, checkLicence } from '../scripts/bundle-selawik.mjs';
import { inspectFontBinary } from '../scripts/import-google-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = relative => JSON.parse(fs.readFileSync(path.join(ROOT, relative), 'utf8'));
const manifest = readJson('sources/microsoft-selawik.json');

test('only the exact official Selawik release archive is accepted', () => {
  const release = { assetSize: 4, sha256: createHash('sha256').update('good').digest('hex') };
  assert.doesNotThrow(() => checkArchive(Buffer.from('good'), release));
  assert.throws(() => checkArchive(Buffer.from('goods'), release), /bytes; expected 4/);
  assert.throws(() => checkArchive(Buffer.from('bad!'), release), /SHA-256/);
  assert.equal(manifest.release.assetUrl, 'https://github.com/microsoft/Selawik/releases/download/1.01/Selawik_Release.zip');
  assert.equal(manifest.release.sha256, '3f62c51e05e3b5a1e6241cf92a371f0be2ea1183aa87b30718bbd40832a8d423');
});

test('the Selawik licence must be Microsoft\'s OFL with the reserved name', () => {
  const real = fs.readFileSync(path.join(ROOT, manifest.source.licenseTextFile), 'utf8');
  assert.match(checkLicence(real, manifest.source), /Microsoft Corporation.*Reserved Font Name Selawik/);
  assert.throws(() => checkLicence(real.replace('Reserved Font Name Selawik', 'Reserved Font Name Other'), manifest.source), /reserve the name Selawik/);
  assert.throws(() => checkLicence('MIT License', manifest.source), /OFL 1.1/);
});

test('Selawik ships bundled: four faces, each file matching its record', () => {
  const font = readJson('catalogue/fonts.json').fonts.find(item => item.family === 'Selawik');
  assert.ok(font, 'Selawik is in the bundled catalogue');
  assert.equal(font.license.spdxId, 'OFL-1.1');
  assert.ok(fs.existsSync(path.join(ROOT, font.license.textFile)));
  assert.deepEqual(font.files.map(file => file.face.weight), [300, 400, 600, 700]);
  for (const file of font.files) {
    const bytes = fs.readFileSync(path.join(ROOT, file.path));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256);
    const inspected = inspectFontBinary(bytes);
    assert.equal(inspected.family, 'Selawik');
    assert.equal(inspected.weight, file.face.weight);
  }
  assert.ok(readJson('catalogue/font-details.json').families.some(item => item.family === 'Selawik'));
});
