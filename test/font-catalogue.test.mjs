import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { STANDARD_FONTS } from '../scripts/bundle-standard-fonts.mjs';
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

function fontFixtureBytes(value) {
  return Buffer.concat([Buffer.from('wOF2'), Buffer.from(value)]);
}

const TEST_OFL_LICENSE = fs.readFileSync(new URL('../licenses/inter-OFL.txt', import.meta.url), 'utf8');
const TEST_OFL_NO_RFN_LICENSE = fs.readFileSync(new URL('./fixtures/licenses/OFL-1.1-no-RFN.txt', import.meta.url), 'utf8');

const TEST_APACHE_LICENSE = fs.readFileSync(new URL('./fixtures/licenses/Apache-2.0.txt', import.meta.url), 'utf8');
const TEST_UFL_LICENSE = fs.readFileSync(new URL('./fixtures/licenses/UFL-1.0.txt', import.meta.url), 'utf8');
const TEST_OFL10_LICENSE = fs.readFileSync(new URL('./fixtures/licenses/OFL-1.0.txt', import.meta.url), 'utf8');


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
  files: [{ path: 'assets/fonts/sample-sans-regular.woff2', format: 'woff2', sha256: '', face: { id: 'sample-sans-regular-normal', style: 'normal', weight: 400, italic: false, oblique: false, axes: [{ tag: 'wght', min: 100, default: 400, max: 900 }, { tag: 'wdth', min: 75, default: 100, max: 125 }] } }]
};


test('rejects placeholder licence text even when metadata claims OFL redistribution', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const fontBytes = fontFixtureBytes('licensed font fixture');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), fontBytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), 'SAMPLE LICENCE TEXT\\n');
  const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(fontBytes).digest('hex');
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));
  assert.throws(() => verifyCatalogue({ rootDir }), /does not contain the OFL title required for SPDX OFL-1\.1/i);
});

test('rejects an SPDX identifier that the current release verifier cannot verify', t => {
  const item = structuredClone(approvedFont);
  item.license.spdxId = 'MIT';
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir }), /not supported by the current font release verifier/i);
});

test('rejects incomplete OFL text missing mandatory licence conditions', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const incomplete = TEST_OFL_LICENSE.replace(/TERMINATION[\s\S]*?(?=DISCLAIMER)/, '');
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), incomplete);
  assert.throws(() => verifyCatalogue({ rootDir }), /termination clause required for SPDX OFL-1.1/i);
});

test('rejects an abbreviated OFL licence that omits the Reserved Font Name condition', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  const rootDir = fixture(t, [item]);
  const abbreviated = TEST_OFL_LICENSE.replace(
    /No Modified Version of the Font Software may use the Reserved Font\s+Name\(s\) unless explicit written permission is granted by the corresponding\s+Copyright Holder\./,
    'No Modified Version of the Font Software may use the Reserved Font Name(s).'
  );
  assert.notEqual(abbreviated, TEST_OFL_LICENSE, 'the Reserved Font Name clause must be removed by the fixture');
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), abbreviated);
  assert.throws(() => verifyCatalogue({ rootDir }), /complete OFL Reserved Font Name condition/i);
});

test('reserved font name metadata must agree with the actual licence notice', t => {
  const item = structuredClone(approvedFont);
  item.license.reservedFontName = true;
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir }), /reservedFontName does not match/i);
});

test('accepts an unquoted Reserved Font Name and validates the exact generated face-detail names', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.reservedFontName = true;
  const rootDir = fixture(t, [item]);
  const licence = TEST_OFL_LICENSE.replace(
    /^Copyright 2020 The Inter Project Authors[^\r\n]*/m,
    'Copyright 2026 Sample Foundry, with Reserved Font Name Sample Sans.'
  );
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), licence);
  fs.writeFileSync(path.join(rootDir, 'catalogue/font-details.json'), JSON.stringify({
    schemaVersion: 1,
    families: [{ id: 'sample-sans', reservedFontNames: ['Sample Sans'], files: [] }]
  }, null, 2));
  const result = verifyCatalogue({ rootDir });
  assert.equal(result.fontCount, 1);
});

test('rejects exact Reserved Font Name values that disagree with generated face details', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.reservedFontName = true;
  const rootDir = fixture(t, [item]);
  const licence = TEST_OFL_LICENSE.replace(
    /^Copyright 2020 The Inter Project Authors[^\r\n]*/m,
    'Copyright 2026 Sample Foundry, with Reserved Font Name Sample Sans.'
  );
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), licence);
  fs.writeFileSync(path.join(rootDir, 'catalogue/font-details.json'), JSON.stringify({
    schemaVersion: 1,
    families: [{ id: 'sample-sans', reservedFontNames: ['Different Sans'], files: [] }]
  }, null, 2));
  assert.throws(() => verifyCatalogue({ rootDir }), /Reserved Font Name values do not match/i);
});

test('accepts Markdown OFL headings and a separate Version 1.1 line', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  const rootDir = fixture(t, [item]);
  const markdown = TEST_OFL_LICENSE
    .replace(
      /SIL OPEN FONT LICENSE Version 1\.1 - 26 February 2007/i,
      '## SIL OPEN FONT LICENSE\n\nVersion 1.1 - 26 February 2007'
    )
    .replace(/^PREAMBLE$/m, '### PREAMBLE')
    .replace(/^DEFINITIONS$/m, '### DEFINITIONS')
    .replace(/^PERMISSION & CONDITIONS$/m, '### PERMISSION & CONDITIONS')
    .replace(/^TERMINATION$/m, '### TERMINATION')
    .replace(/^DISCLAIMER$/m, '### DISCLAIMER');
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), markdown);
  assert.equal(verifyCatalogue({ rootDir }).fontCount, 1);
});

test('accepts case variations in OFL section headings while preserving the full text', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  const rootDir = fixture(t, [item]);
  const variant = TEST_OFL_LICENSE
    .replace(/^PREAMBLE$/m, 'Preamble')
    .replace(/^DEFINITIONS$/m, 'Definitions')
    .replace(/^PERMISSION & CONDITIONS$/m, 'Permission & Conditions')
    .replace(/^TERMINATION$/m, 'Termination')
    .replace(/^DISCLAIMER$/m, 'Disclaimer');
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), variant);
  assert.equal(verifyCatalogue({ rootDir }).fontCount, 1);
});

test('accepts canonical OFL 1.1 title variants used by upstream font sources', t => {
  for (const title of ['SIL OPEN FONT LICENSE, Version 1.1', 'SIL OPEN FONT LICENSE v1.1']) {
    const item = structuredClone(approvedFont);
    item.files = [];
    const rootDir = fixture(t, [item]);
    const fullText = TEST_OFL_LICENSE
      .replace(/^This Font Software is licensed under the SIL Open Font License, Version 1\.1\.[ \t]*$/mi, '')
      .replace(/SIL OPEN FONT LICENSE Version 1\.1/i, title);
    fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), fullText);
    assert.equal(verifyCatalogue({ rootDir }).fontCount, 1, title);
  }
});

test('accepts a complete Apache 2.0 licence and rejects an incomplete one', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.spdxId = 'Apache-2.0';
  item.license.textFile = 'licenses/Apache-2.0.txt';
  item.license.licenseUrl = 'https://www.apache.org/licenses/LICENSE-2.0';
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/Apache-2.0.txt'), TEST_APACHE_LICENSE);
  assert.equal(verifyCatalogue({ rootDir }).fontCount, 1);

  const incomplete = fixture(t, [item]);
  fs.writeFileSync(path.join(incomplete, 'licenses/Apache-2.0.txt'),
    TEST_APACHE_LICENSE.replace('9. Accepting Warranty or Additional Liability.', ''));
  assert.throws(() => verifyCatalogue({ rootDir: incomplete }), /Apache Section 9/i);
});

test('accepts a complete Ubuntu Font Licence 1.0 and rejects missing conditions', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.spdxId = 'UFL-1.0';
  item.license.textFile = 'licenses/UFL-1.0.txt';
  item.license.licenseUrl = 'https://canonical.com/legal/font-licence';
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/UFL-1.0.txt'), TEST_UFL_LICENSE);
  assert.equal(verifyCatalogue({ rootDir }).fontCount, 1);

  const incomplete = fixture(t, [item]);
  fs.writeFileSync(path.join(incomplete, 'licenses/UFL-1.0.txt'),
    TEST_UFL_LICENSE.replace('PERMISSION & CONDITIONS', 'CONDITIONS'));
  assert.throws(() => verifyCatalogue({ rootDir: incomplete }), /Ubuntu Font Licence permission and conditions/i);
});

test('accepts a complete SIL Open Font License 1.0 and rejects a missing condition', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.spdxId = 'OFL-1.0';
  item.license.textFile = 'licenses/OFL-1.0.txt';
  item.license.licenseUrl = 'https://spdx.org/licenses/OFL-1.0.html';
  item.license.reservedFontName = true;
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.0.txt'), TEST_OFL10_LICENSE);
  assert.equal(verifyCatalogue({ rootDir }).fontCount, 1);

  const incomplete = fixture(t, [item]);
  fs.writeFileSync(path.join(incomplete, 'licenses/OFL-1.0.txt'),
    TEST_OFL10_LICENSE.replace(/1\) Neither the Font Software[\s\S]*?may be sold by itself\./, ''));
  assert.throws(() => verifyCatalogue({ rootDir: incomplete }), /OFL 1\.0 separate-sale restriction/i);

  const unmarked = fixture(t, [{ ...item, license: { ...item.license, reservedFontName: false } }]);
  fs.writeFileSync(path.join(unmarked, 'licenses/OFL-1.0.txt'), TEST_OFL10_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir: unmarked }), /reservedFontName does not match/i);
});

test('rejects an abbreviated Ubuntu Font Licence with a shortened Propagate definition', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.spdxId = 'UFL-1.0';
  item.license.textFile = 'licenses/UFL-1.0.txt';
  item.license.licenseUrl = 'https://canonical.com/legal/font-licence';
  const rootDir = fixture(t, [item]);
  const abbreviated = TEST_UFL_LICENSE.replace(
    /To "Propagate" a work means[\s\S]*?Propagation includes[\s\S]*?other activities as well\./,
    'To "Propagate" a work means copying and distribution.'
  );
  fs.writeFileSync(path.join(rootDir, 'licenses/UFL-1.0.txt'), abbreviated);
  assert.throws(() => verifyCatalogue({ rootDir }), /complete Ubuntu Font Licence Propagate definition/i);
});

test('an empty catalogue is valid and does not require bundled font files', t => {
  const rootDir = fixture(t);
  const result = verifyCatalogue({ rootDir });
  assert.equal(result.fontCount, 0);
  assert.equal(result.fileCount, 0);
});

test('accepts the complete OFL Reserved Font Name clause when upstream text wraps across lines', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  const rootDir = fixture(t, [item]);
  const collapsedOfl = TEST_OFL_LICENSE.replaceAll('\r', ' ').replaceAll('\n', ' ');
  assert.ok(collapsedOfl.includes('No Modified Version of the Font Software may use the Reserved Font Name(s) unless explicit written permission is granted by the corresponding Copyright Holder.'));
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  const result = verifyCatalogue({ rootDir });
  assert.equal(result.fontCount, 1);
});

test('accepts the official OFL separate-sale clause without a space after its comma', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  const rootDir = fixture(t, [item]);
  const upstreamVariant = TEST_OFL_LICENSE.replace(
    /components,\s+in Original or Modified Versions,/,
    'components,in Original or Modified Versions,'
  );
  assert.notEqual(upstreamVariant, TEST_OFL_LICENSE);
  assert.match(upstreamVariant, /components,in Original or Modified Versions,\s+may be sold by itself/i);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), upstreamVariant);
  const result = verifyCatalogue({ rootDir });
  assert.equal(result.fontCount, 1);
});

test('an approved font passes with exact licence text and matching file checksum', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const fontBytes = fontFixtureBytes('licensed font fixture');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), fontBytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  const font = JSON.parse(fs.readFileSync(path.join(rootDir, 'catalogue/fonts.json'), 'utf8'));
  font.fonts[0].files[0].sha256 = createHash('sha256').update(fontBytes).digest('hex');
  fs.writeFileSync(path.join(rootDir, 'catalogue/fonts.json'), JSON.stringify(font, null, 2));
  const result = verifyCatalogue({ rootDir });
  assert.equal(result.fontCount, 1);
  assert.equal(result.fileCount, 1);
});

test('rejects a byte-for-byte duplicate font binary even under another catalogue name', t => {
  const first = structuredClone(approvedFont);
  const second = structuredClone(approvedFont);
  second.id = 'sample-sans-alternate';
  second.family = 'Sample Sans Alternate';
  second.files[0].path = 'assets/fonts/sample-sans-alternate.woff2';
  const rootDir = fixture(t, [first, second]);
  const bytes = fontFixtureBytes('identical licensed font payload');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), bytes);
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-alternate.woff2'), bytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  const digest = createHash('sha256').update(bytes).digest('hex');
  catalogue.fonts.forEach(font => { font.files[0].sha256 = digest; });
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));
  assert.throws(() => verifyCatalogue({ rootDir }), /duplicate font binary/i);
});

test('rejects an abbreviated Apache 2.0 licence missing the full NOTICE attribution condition', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.spdxId = 'Apache-2.0';
  item.license.textFile = 'licenses/Apache-2.0.txt';
  item.license.licenseUrl = 'https://www.apache.org/licenses/LICENSE-2.0.txt';
  const rootDir = fixture(t, [item]);
  const abbreviated = TEST_APACHE_LICENSE.replace(
    /If the Work includes a "NOTICE" text file[\s\S]*?modifying the License\./,
    'If the Work includes a NOTICE file, retain a copy.'
  );
  fs.writeFileSync(path.join(rootDir, 'licenses/Apache-2.0.txt'), abbreviated);
  assert.throws(() => verifyCatalogue({ rootDir }), /complete Apache NOTICE-file attribution condition/i);
});

test('allows similar or same-named families when their font binaries are genuinely different', t => {
  const first = structuredClone(approvedFont);
  const second = structuredClone(approvedFont);
  second.id = 'sample-sans-alternate';
  second.files[0].path = 'assets/fonts/sample-sans-alternate.woff2';
  const rootDir = fixture(t, [first, second]);
  const firstBytes = fontFixtureBytes('licensed font payload one');
  const secondBytes = fontFixtureBytes('licensed font payload two');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), firstBytes);
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-alternate.woff2'), secondBytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(firstBytes).digest('hex');
  catalogue.fonts[1].files[0].sha256 = createHash('sha256').update(secondBytes).digest('hex');
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));
  const result = verifyCatalogue({ rootDir });
  assert.deepEqual(result, { fontCount: 2, fileCount: 2 });
});

test('bundled fonts are rejected unless redistribution and embedding are both approved', t => {
  const item = structuredClone(approvedFont);
  item.license.redistributionAllowed = false;
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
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
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir }), /duplicate font id/i);

  const unsafe = structuredClone(approvedFont);
  unsafe.id = 'unsafe-font';
  unsafe.files[0].path = '../outside.woff2';
  unsafe.files[0].sha256 = 'a'.repeat(64);
  const unsafeRoot = fixture(t, [unsafe]);
  fs.writeFileSync(path.join(unsafeRoot, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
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
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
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
  const originalBytes = fontFixtureBytes('approved font payload');
  fs.writeFileSync(asset, originalBytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  const catalogue = JSON.parse(fs.readFileSync(path.join(rootDir, 'catalogue/fonts.json'), 'utf8'));
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(originalBytes).digest('hex');
  fs.writeFileSync(path.join(rootDir, 'catalogue/fonts.json'), JSON.stringify(catalogue));
  fs.writeFileSync(asset, 'changed font payload');
  assert.throws(() => verifyCatalogue({ rootDir }), /sha256 does not match/i);
});

test('requires explicit per-file face metadata for every font file', t => {
  const item = structuredClone(approvedFont);
  delete item.files[0].face;
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir }), /face metadata/i);
});

test('rejects contradictory style flags and weights outside the OpenType range', t => {
  const invalidStyle = structuredClone(approvedFont);
  invalidStyle.files[0].face.italic = true;
  const styleRoot = fixture(t, [invalidStyle]);
  fs.writeFileSync(path.join(styleRoot, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir: styleRoot }), /style flags|style metadata/i);

  const invalidWeight = structuredClone(approvedFont);
  invalidWeight.files[0].face.weight = 1001;
  const weightRoot = fixture(t, [invalidWeight]);
  fs.writeFileSync(path.join(weightRoot, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir: weightRoot }), /weight/i);
});

test('rejects invalid, duplicate and out-of-range OpenType axis metadata', t => {
  const invalidOrder = structuredClone(approvedFont);
  invalidOrder.files[0].face.axes[0].default = 950;
  const orderRoot = fixture(t, [invalidOrder]);
  fs.writeFileSync(path.join(orderRoot, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir: orderRoot }), /axes.*min.*default.*max/i);

  const duplicateTag = structuredClone(approvedFont);
  duplicateTag.files[0].face.axes.push({ tag: 'wght', min: 100, default: 400, max: 900 });
  const duplicateRoot = fixture(t, [duplicateTag]);
  fs.writeFileSync(path.join(duplicateRoot, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir: duplicateRoot }), /duplicate axis/i);
});

test('requires a variable wght axis default to match the face weight', t => {
  const item = structuredClone(approvedFont);
  item.files[0].face.weight = 450;
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(() => verifyCatalogue({ rootDir }), /wght.*default.*weight/i);
});

test('rejects duplicate face identifiers within a font family', t => {
  const item = structuredClone(approvedFont);
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);

  const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  const firstBytes = fontFixtureBytes('licensed font fixture');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), firstBytes);
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(firstBytes).digest('hex');

  const secondBytes = fontFixtureBytes('licensed second font fixture');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-bold.woff2'), secondBytes);
  catalogue.fonts[0].files.push({
    path: 'assets/fonts/sample-sans-bold.woff2',
    format: 'woff2',
    sha256: createHash('sha256').update(secondBytes).digest('hex'),
    face: structuredClone(catalogue.fonts[0].files[0].face)
  });
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));
  assert.throws(() => verifyCatalogue({ rootDir }), /duplicate face id/i);
});

test('publishes the shared per-file face fields in the font catalogue schema', () => {
  const schema = JSON.parse(fs.readFileSync(new URL('../catalogue.schema.json', import.meta.url), 'utf8'));
  const fontFile = schema.$defs.fontFile;
  assert.ok(fontFile.required.includes('face'));
  assert.equal(fontFile.properties.face.$ref, '#/$defs/face');
  const face = schema.$defs.face;
  assert.deepEqual(face.required, ['id', 'style', 'weight', 'italic', 'oblique', 'axes']);
  assert.deepEqual(face.properties.style.enum, ['normal', 'italic', 'oblique']);
  assert.deepEqual(face.properties.weight, { type: 'integer', minimum: 1, maximum: 1000 });
  assert.ok(schema.$defs.axis.required.includes('tag'));
});

test('accepts valid catalogue files when the repository root is a symlink alias', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const fontBytes = fontFixtureBytes('licensed font fixture');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), fontBytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);

  const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(fontBytes).digest('hex');
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));

  const aliasRoot = `${rootDir}-alias`;
  fs.symlinkSync(rootDir, aliasRoot, 'dir');
  t.after(() => fs.rmSync(aliasRoot, { recursive: true, force: true }));

  const result = verifyCatalogue({ rootDir: aliasRoot });
  assert.deepEqual(result, { fontCount: 1, fileCount: 1 });
});


test('rejects a symlinked parent directory for bundled font assets', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const fontBytes = fontFixtureBytes('licensed font fixture');
  const outsideAssets = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-font-assets-'));
  fs.mkdirSync(path.join(outsideAssets, 'fonts'));
  fs.writeFileSync(path.join(outsideAssets, 'fonts', 'sample-sans-regular.woff2'), fontBytes);
  fs.rmSync(path.join(rootDir, 'assets'), { recursive: true, force: true });
  fs.symlinkSync(outsideAssets, path.join(rootDir, 'assets'), 'dir');
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);

  const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(fontBytes).digest('hex');
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));
  t.after(() => fs.rmSync(outsideAssets, { recursive: true, force: true }));

  assert.throws(() => verifyCatalogue({ rootDir }), /symbolic links/i);
});

test('rejects a symlinked parent directory for licence text', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const fontBytes = fontFixtureBytes('licensed font fixture');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), fontBytes);
  const outsideLicences = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-font-licences-'));
  fs.writeFileSync(path.join(outsideLicences, 'OFL-1.1.txt'), TEST_OFL_LICENSE);
  fs.rmSync(path.join(rootDir, 'licenses'), { recursive: true, force: true });
  fs.symlinkSync(outsideLicences, path.join(rootDir, 'licenses'), 'dir');

  const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(fontBytes).digest('hex');
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));
  t.after(() => fs.rmSync(outsideLicences, { recursive: true, force: true }));

  assert.throws(() => verifyCatalogue({ rootDir }), /symbolic links/i);
});


test('rejects metadata values with leading or trailing whitespace instead of silently trimming them', t => {
  const scenarios = [
    ['font ID', item => { item.id = ' sample-sans '; }],
    ['family name', item => { item.family = ' Sample Sans '; }],
    ['version', item => { item.version = ' 1.0.0 '; }],
    ['style name', item => { item.styles = [' regular ']; }],
    ['script name', item => { item.scripts = [' Latin ']; }],
    ['source name', item => { item.source.name = ' Official Foundry '; }],
    ['source URL', item => { item.source.url = ' https://fonts.example.org/sample-sans '; }],

    ['licence identifier', item => { item.license.spdxId = ' OFL-1.1 '; }],
    ['licence text path', item => { item.license.textFile = ' licenses/OFL-1.1.txt '; }],
    ['licence URL', item => { item.license.licenseUrl = ' https://openfontlicense.org/ '; }],
    ['copyright', item => { item.license.copyright = ' Copyright 2026 Foundry '; }],
    ['author', item => { item.license.author = ' Foundry '; }]
  ];

  for (const [label, mutate] of scenarios) {
    const item = structuredClone(approvedFont);
    item.files = [];
    mutate(item);
    const rootDir = fixture(t, [item]);
    fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
    assert.throws(
      () => verifyCatalogue({ rootDir }),
      /must not contain leading or trailing whitespace/i,
      label
    );
  }
});

test('rejects Windows-invalid and URL-ambiguous font asset path segments', t => {
  const unsafePaths = [
    'assets/fonts/sample%2e%2e.woff2',
    'assets/fonts/sample#preview.woff2',
    'assets/fonts/sample:alternate.woff2',
    'assets/fonts/sample|name.woff2',
    'assets/fonts/CON.woff2',
    'assets/fonts/con.woff2',
    'assets/fonts/COM1.woff2',
    'assets/fonts/COM¹.woff2',
    'assets/fonts/LPT².woff2',
    'assets/fonts/com³.woff2',
    'assets/fonts/folder./sample.woff2',
    'assets/fonts/folder /sample.woff2'
  ];

  for (const relativePath of unsafePaths) {
    const item = structuredClone(approvedFont);
    item.files[0].path = relativePath;
    const rootDir = fixture(t, [item]);
    const asset = path.join(rootDir, ...relativePath.split('/'));
    fs.mkdirSync(path.dirname(asset), { recursive: true });
    const bytes = fontFixtureBytes('licensed font fixture');
    fs.writeFileSync(asset, bytes);
    fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
    const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
    const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
    catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(bytes).digest('hex');
    fs.writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2));
    assert.throws(
      () => verifyCatalogue({ rootDir }),
      /portable local font asset path/i,
      relativePath
    );
  }
});


test('catalogue JSON Schema rejects the same non-portable font and licence paths as the runtime', () => {
  const schema = JSON.parse(fs.readFileSync(new URL('../catalogue.schema.json', import.meta.url), 'utf8'));
  const fontPath = new RegExp(schema.$defs.fontFile.properties.path.pattern);
  const licencePath = new RegExp(schema.$defs.license.properties.textFile.pattern);
  for (const value of [
    'assets/fonts/sample%2e%2e.woff2',
    'assets/fonts/sample#preview.woff2',
    'assets/fonts/sample:alternate.woff2',
    'assets/fonts/sample|name.woff2',
    'assets/fonts/CON.woff2',
    'assets/fonts/con.woff2',
    'assets/fonts/COM1.woff2',
    'assets/fonts/COM¹.woff2',
    'assets/fonts/LPT².woff2',
    'assets/fonts/com³.woff2',
    'assets/fonts/folder./sample.woff2',
    'assets/fonts/folder /sample.woff2'
  ]) {
    assert.equal(fontPath.test(value), false, value);
  }
  assert.equal(fontPath.test('assets/fonts/Noto Sans/日本語-Regular.woff2'), true);
  assert.equal(licencePath.test('licenses/OFL-1.1.txt'), true);
  assert.equal(licencePath.test('licenses/CON.txt'), false);
});


test('requires the exact lowercase HTTPS scheme declared by the font catalogue schema', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.source.url = 'HTTPS://fonts.example.org/sample-sans';
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  assert.throws(
    () => verifyCatalogue({ rootDir }),
    /lowercase HTTPS scheme/i
  );
});

test('tracks the pinned Google Fonts families and their verified face files', () => {
  const result = verifyCatalogue();
  assert.deepEqual(result, { fontCount: 161, fileCount: 346 });

  const catalogue = JSON.parse(fs.readFileSync(new URL('../catalogue/fonts.json', import.meta.url), 'utf8'));
  assert.deepEqual(
    catalogue.fonts.map(font => font.family).sort(),
    ['Archivo', 'Carter One', 'Geist Mono', 'IBM Plex Sans', 'Inter', 'Open Sans', 'Playfair Display', 'Roboto', 'Selawik', 'Skeena Indigenous', ...STANDARD_FONTS].sort()
  );
  const withItalics = new Set(['IBM Plex Sans', 'Inter', 'Open Sans', 'Playfair Display', 'Roboto']);
  for (const font of catalogue.fonts) {
    assert.ok(['OFL-1.1', 'Apache-2.0'].includes(font.license.spdxId), font.family);
    assert.equal(font.license.redistributionAllowed, true);
    assert.equal(font.license.embeddingAllowed, true);
    const looks = font.files.map(file => JSON.stringify([file.face.weight, file.face.style, file.face.axes]));
    if (font.family !== "Skeena Indigenous") assert.equal(new Set(looks).size, font.files.length, `${font.family} repeats a style`);
    if (withItalics.has(font.family)) {
      assert.equal(font.styles.includes('Normal Variable'), true);
      assert.equal(font.styles.includes('Italic Variable'), true);
      assert.equal(font.files.length, 2);
    }
  }
});


test('accepts the complete OFL 1.1 no-RFN licence when no Reserved Font Name is declared', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.spdxId = 'OFL-1.1-no-RFN';
  item.license.textFile = 'licenses/OFL-1.1-no-RFN.txt';
  item.license.licenseUrl = 'https://spdx.org/licenses/OFL-1.1-no-RFN.html';
  item.license.reservedFontName = false;
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1-no-RFN.txt'), TEST_OFL_NO_RFN_LICENSE);

  assert.equal(verifyCatalogue({ rootDir }).fontCount, 1);
});

test('rejects the no-RFN SPDX identifier when the licence header declares a Reserved Font Name', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.license.spdxId = 'OFL-1.1-no-RFN';
  item.license.textFile = 'licenses/OFL-1.1-no-RFN.txt';
  item.license.licenseUrl = 'https://spdx.org/licenses/OFL-1.1-no-RFN.html';
  item.license.reservedFontName = true;
  const rootDir = fixture(t, [item]);
  const reserved = TEST_OFL_LICENSE.replace(
    /^Copyright 2020 The Inter Project Authors[^\r\n]*/m,
    'Copyright 2026 Sample Foundry, with Reserved Font Name "Sample Sans".'
  );
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1-no-RFN.txt'), reserved);

  assert.throws(() => verifyCatalogue({ rootDir }), /OFL-1.1-no-RFN must not declare Reserved Font Names/i);
});


test('requires category and collection metadata to match the generated face-details index', t => {
  const item = structuredClone(approvedFont);
  item.files = [];
  item.category = 'Serif';
  item.collections = ['Serif', 'Display and Decorative'];
  const rootDir = fixture(t, [item]);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
  const details = {
    schemaVersion: 1,
    families: [{
      id: item.id,
      category: item.category,
      collections: [...item.collections],
      reservedFontNames: [],
      files: []
    }]
  };
  fs.writeFileSync(path.join(rootDir, 'catalogue/font-details.json'), JSON.stringify(details, null, 2));
  assert.equal(verifyCatalogue({ rootDir }).fontCount, 1);

  details.families[0].category = 'Display and Decorative';
  fs.writeFileSync(path.join(rootDir, 'catalogue/font-details.json'), JSON.stringify(details, null, 2));
  assert.throws(() => verifyCatalogue({ rootDir }), /category does not match/i);

  details.families[0].category = 'Serif';
  details.families[0].collections = ['Serif', 'Editorial'];
  fs.writeFileSync(path.join(rootDir, 'catalogue/font-details.json'), JSON.stringify(details, null, 2));
  assert.throws(() => verifyCatalogue({ rootDir }), /collections do not match/i);
});


test('rejects a font file whose bytes do not match its declared WOFF2 format', t => {
  const rootDir = fixture(t, [structuredClone(approvedFont)]);
  const fontBytes = Buffer.from('NOPElicensed font fixture');
  fs.writeFileSync(path.join(rootDir, 'assets/fonts/sample-sans-regular.woff2'), fontBytes);
  fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);

  const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(fontBytes).digest('hex');
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));

  assert.throws(
    () => verifyCatalogue({ rootDir }),
    /does not contain a valid WOFF2 signature/i
  );
});


test('accepts valid binary container signatures for every supported font format', t => {
  const formats = [
    ['ttf', Buffer.from([0x00, 0x01, 0x00, 0x00])],
    ['otf', Buffer.from('OTTO')],
    ['ttc', Buffer.from('ttcf')],
    ['woff', Buffer.from('wOFF')],
    ['woff2', Buffer.from('wOF2')]
  ];

  for (const [extension, header] of formats) {
    const item = structuredClone(approvedFont);
    const filePath = 'assets/fonts/sample-sans-regular.' + extension;
    item.files[0].path = filePath;
    item.files[0].format = extension;
    const rootDir = fixture(t, [item]);
    const fontBytes = Buffer.concat([header, Buffer.from('licensed font fixture')]);
    fs.writeFileSync(path.join(rootDir, filePath), fontBytes);
    fs.writeFileSync(path.join(rootDir, 'licenses/OFL-1.1.txt'), TEST_OFL_LICENSE);
    const cataloguePath = path.join(rootDir, 'catalogue/fonts.json');
    const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
    catalogue.fonts[0].files[0].sha256 = createHash('sha256').update(fontBytes).digest('hex');
    fs.writeFileSync(cataloguePath, JSON.stringify(catalogue));

    assert.equal(verifyCatalogue({ rootDir }).fontCount, 1, extension + ' signature should be accepted');
  }
});
