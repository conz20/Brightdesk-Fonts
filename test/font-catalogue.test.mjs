import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { verifyCatalogue } from '../scripts/verify-font-catalogue.mjs';

function fixture(t, fonts = []) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-fonts-'));
  fs.mkdirSync(path.join(rootDir, 'assets', 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'catalogue'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'licenses'), { recursive: true });
  fs.writeFileSync(path.join(rootDir, 'catalogue', 'fonts.json'), JSON.stringify({ schemaVersion: 1, fonts }, null, 2));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  return rootDir;
}

const approvedFont = {
  id: 'sample-sans',
  family: 'Sample Sans',
  version: '1.0.0',
  source: { name: 'Official Foundry', url: 'https://fonts.example.org/sample-sans', retrievedAt: '2026-11-08' },
  license: {
    spdxId: 'OFL-1.1',
    textFile: 'licenses/OFL-1.1.txt',
    licenseUrl: 'https://openfontlicense.org/',
    copyright: 'Copyright 2026 Sample Foundry',
    author: 'Sample Foundry',
    redistributionAllowed: true,
    embeddingAllowed: true,
    modificationAllowed: true,
    reservedFontName: false
  },
  styles: ['regular', 'bold'],
  scripts: ['Latin'],
  files: [{ path: 'assets/fonts/sample-sans-regular.woff2', format: 'woff2', sha256: '' }]
};

test('an empty catalogue is valid and does not require bundled font files', t => {
  const rootDir = fixture(t);
  const result = verifyCatalogue({ rootDir });
  assert.equal(result.fontCount, 0);
  assert.equal(result.fileCount, 0);
});

test('an approved font passes with exact licence text and matching file checksum', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const fontBytes = Buffer.from('licensed font fixture');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), fontBytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), 'SAMPLE LICENCE TEXT\n');
  const font = JSON.parse(fs.readFileSync(path.join(rootDir, 'catalogue/fonts.json'), 'utf8'));
  font.fonts[0].files[0].sha256 = createHash('sha256').update(fontBytes).digest('hex');
  fs.writeFileSync(path.join(rootDir, 'catalogue/fonts.json'), JSON.stringify(font, null, 2));
  const result = verifyCatalogue({ rootDir });
  assert.equal(result.fontCount, 1);
  assert.equal(result.fileCount, 1);
});

test('bundled fonts are rejected unless redistribution and embedding are both approved', t => {
  const item = structuredClone(approvedFont);
  item.license.redistributionAllowed = false;
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), 'SAMPLE LICENCE TEXT\n');
  assert.throws(() => verifyCatalogue({ rootDir }), /redistribution must be explicitly approved/i);
});

test('missing licence text is rejected', t => {
  const item = structuredClone(approvedFont);
  const rootDir = fixture(t, [item]);
  assert.throws(() => verifyCatalogue({ rootDir }), /textFile is missing/i);
});

test('duplicate font IDs and unsafe paths are rejected', t => {
  const first = structuredClone(approvedFont);
  first.files = [];
  const second = structuredClone(first);
  const rootDir = fixture(t, [first, second]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), 'SAMPLE LICENCE TEXT\n');
  assert.throws(() => verifyCatalogue({ rootDir }), /duplicate font id/i);

  const unsafe = structuredClone(approvedFont);
  unsafe.id = 'unsafe-font';
  unsafe.files[0].path = '../outside.woff2';
  unsafe.files[0].sha256 = 'a'.repeat(64);
  const unsafeRoot = fixture(t, [unsafe]);
  fs.writeFileSync(path.join(unsafeRoot, 'licenses/OFL-1.1.txt'), 'SAMPLE LICENCE TEXT\n');
  assert.throws(() => verifyCatalogue({ rootDir: unsafeRoot }), /must stay inside assets\/fonts/i);
});

test('unregistered font binaries are rejected', t => {
  const rootDir = fixture(t);
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/unregistered.woff2'), 'untracked');
  assert.throws(() => verifyCatalogue({ rootDir }), /unregistered font asset/i);
});


test('non-HTTPS sources and invalid catalogue properties are rejected', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.source.url = 'http://fonts.example.org/sample-sans';
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), 'SAMPLE LICENCE TEXT\n');
  assert.throws(() => verifyCatalogue({ rootDir }), /valid HTTPS URL/i);

  const extraRoot = fixture(t);
  const catalogue = JSON.parse(fs.readFileSync(path.join(extraRoot, 'catalogue/fonts.json'), 'utf8'));
  catalogue.unexpected = true;
  fs.writeFileSync(path.join(extraRoot, 'catalogue/fonts.json'), JSON.stringify(catalogue));
  assert.throws(() => verifyCatalogue({ rootDir: extraRoot }), /unsupported property/i);
});

test('changed font bytes fail their recorded checksum', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const asset = path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2');
  const originalBytes = Buffer.from('approved font payload');
  fs.writeFileSync(asset, originalBytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), 'SAMPLE LICENCE TEXT\n');
  const catalogue = JSON.parse(fs.readFileSync(path.join(rootDir, 'catalogue/fonts.json'), 'utf8'));
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(originalBytes).digest('hex');
  fs.writeFileSync(path.join(rootDir, 'catalogue/fonts.json'), JSON.stringify(catalogue));
  fs.writeFileSync(asset, 'changed font payload');
  assert.throws(() => verifyCatalogue({ rootDir }), /sha256 does not match/i);
});
