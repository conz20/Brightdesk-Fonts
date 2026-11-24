import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildGoogleFontsInventory, parseGoogleMetadata, inspectFont } from '../scripts/inventory-google-fonts.mjs';

function makeFont(fsType = 0) {
  const os2 = Buffer.alloc(10);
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
  const family = Buffer.from('Sample Sans', 'utf16le');
  for (let i = 0; i < family.length; i += 2) {
    const byte = family[i]; family[i] = family[i + 1]; family[i + 1] = byte;
  }
  const name = Buffer.alloc(18 + family.length);
  name.writeUInt16BE(0, 0);
  name.writeUInt16BE(1, 2);
  name.writeUInt16BE(18, 4);
  name.writeUInt16BE(3, 6);
  name.writeUInt16BE(1, 8);
  name.writeUInt16BE(0x0409, 10);
  name.writeUInt16BE(16, 12);
  name.writeUInt16BE(family.length, 14);
  name.writeUInt16BE(0, 16);
  family.copy(name, 18);
  const tables = [['OS/2', os2], ['fvar', fvar], ['name', name]];
  const directorySize = 12 + tables.length * 16;
  let offset = directorySize;
  const records = [];
  for (const [tag, bytes] of tables) {
    records.push({ tag, bytes, offset });
    offset += (bytes.length + 3) & ~3;
  }
  const output = Buffer.alloc(offset);
  output.writeUInt32BE(0x00010000, 0);
  output.writeUInt16BE(tables.length, 4);
  records.forEach((record, index) => {
    const p = 12 + index * 16;
    output.write(record.tag, p, 'ascii');
    output.writeUInt32BE(record.offset, p + 8);
    output.writeUInt32BE(record.bytes.length, p + 12);
    record.bytes.copy(output, record.offset);
  });
  return output;
}

function makeSnapshot(t, fsType = 0, license = 'OFL') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-google-fonts-'));
  const dir = path.join(root, 'ofl', 'sample-sans');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'METADATA.pb'), [
    'name: "Sample Sans"',
    'designer: "Example Designer"',
    'license: "' + license + '"',
    'category: "SANS_SERIF"',
    'subsets: "latin"',
    'axes { tag: "wght" min_value: 100 max_value: 900 }',
    'fonts { name: "SampleSans-Regular" filename: "SampleSans-Regular.ttf" post_script_name: "SampleSans-Regular" full_name: "Sample Sans Regular" weight: 400 style: "normal" }'
  ].join('\n'));
  fs.writeFileSync(path.join(dir, 'OFL.txt'), 'SIL OPEN FONT LICENSE Version 1.1\nPermission text for fixture.\n');
  fs.writeFileSync(path.join(dir, 'SampleSans-Regular.ttf'), makeFont(fsType));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

test('parses nested and repeated Google Fonts METADATA.pb fields', () => {
  const parsed = parseGoogleMetadata('name: "Sample" subsets: "latin" subsets: "greek" axes { tag: "wght" min_value: 100 max_value: 900 }');
  assert.equal(parsed.name, 'Sample');
  assert.deepEqual(parsed.subsets, ['latin', 'greek']);
  assert.equal(parsed.axes.tag, 'wght');
});

test('inspects real SFNT directory, OS/2 flags, family name and variable axes', t => {
  const root = makeSnapshot(t);
  const file = path.join(root, 'ofl', 'sample-sans', 'SampleSans-Regular.ttf');
  const result = inspectFont(file);
  assert.equal(result.os2.weightClass, 400);
  assert.equal(result.os2.fsType, 0);
  assert.equal(result.os2.embeddingMode, 'installable');
  assert.deepEqual(result.axes, [{ tag: 'wght', min: 100, default: 400, max: 900 }]);
  assert.ok(result.names.typographicFamily.includes('Sample Sans'));
  assert.equal(result.sha256.length, 64);
});

test('inventory never treats installable embedding flags as redistribution approval', t => {
  const root = makeSnapshot(t);
  const result = buildGoogleFontsInventory({ source: root, revision: 'a'.repeat(40), retrievedAt: '2026-11-24' });
  const family = result.families[0];
  assert.equal(result.summary.familyCount, 1);
  assert.equal(family.family, 'Sample Sans');
  assert.equal(family.status, 'review_required');
  assert.equal(family.approval.redistribution, false);
  assert.equal(family.approval.applicationEmbedding, false);
  assert.equal(family.approval.approvedForPackaging, false);
});

test('restricted OS/2 embedding mode blocks a family from the import inventory', t => {
  const root = makeSnapshot(t, 2);
  const result = buildGoogleFontsInventory({ source: root, revision: 'b'.repeat(40), retrievedAt: '2026-11-24' });
  assert.equal(result.families[0].status, 'blocked');
  assert.ok(result.families[0].blockers.some(item => item.includes('restricted')));
});

test('mismatched metadata licence directory is blocked', t => {
  const root = makeSnapshot(t, 0, 'APACHE2');
  const result = buildGoogleFontsInventory({ source: root, revision: 'c'.repeat(40), retrievedAt: '2026-11-24' });
  assert.equal(result.families[0].status, 'blocked');
  assert.ok(result.families[0].blockers.some(item => item.includes('licence directory')));
});

test('requires a full immutable source commit SHA and retrieval date', () => {
  assert.throws(() => buildGoogleFontsInventory({ source: '/tmp', revision: 'main', retrievedAt: '2026-11-24' }), /full immutable Git SHA/);
  assert.throws(() => buildGoogleFontsInventory({ source: '/tmp', revision: 'd'.repeat(40), retrievedAt: 'yesterday' }), /YYYY-MM-DD/);
});
