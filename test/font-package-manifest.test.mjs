import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createFontPackageManifest,
  verifyFontPackageManifest
} from '../scripts/create-font-package-manifest.mjs';

function createPackageFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-font-package-'));
  fs.mkdirSync(path.join(root, 'catalogue'), { recursive: true });
  fs.mkdirSync(path.join(root, 'assets', 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(root, 'licenses'), { recursive: true });
  fs.writeFileSync(path.join(root, 'catalogue', 'fonts.json'), JSON.stringify({ schemaVersion: 1, fonts: [] }, null, 2) + '\n');
  fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify({ releaseProfile: '0.1.0' }, null, 2) + '\n');
  fs.writeFileSync(path.join(root, 'fonts.css'), '/* Brightdesk local font CSS */\n');
  fs.writeFileSync(path.join(root, 'licenses', 'NOTICE.txt'), 'Font package licence notices.\n');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

test('creates a deterministic manifest covering every generated package file', t => {
  const root = createPackageFixture(t);
  const first = createFontPackageManifest({ rootDir: root });
  const second = createFontPackageManifest({ rootDir: root });

  assert.deepEqual(first, second);
  assert.equal(first.packageId, 'brightdesk-font-library');
  assert.equal(first.version, '0.1.0');
  assert.equal(first.integrity, 'SHA-256');
  assert.equal(first.files.length, 3);
  assert.ok(first.files.some(file => file.path === 'catalogue/fonts.json'));
  assert.ok(first.files.every(file => /^[a-f0-9]{64}$/.test(file.sha256)));
  assert.equal(first.files.some(file => file.path === 'font-package.json'), false);
});

test('verifies the written package manifest against current bytes', t => {
  const root = createPackageFixture(t);
  const manifest = createFontPackageManifest({ rootDir: root });
  fs.writeFileSync(path.join(root, 'font-package.json'), JSON.stringify(manifest, null, 2) + '\n');

  const verified = verifyFontPackageManifest({ rootDir: root });
  assert.deepEqual(verified, manifest);

  fs.appendFileSync(path.join(root, 'fonts.css'), '/* modified */\n');
  assert.throws(() => verifyFontPackageManifest({ rootDir: root }), /does not match the actual package files/i);
});

test('rejects symbolic links rather than following files outside the package', t => {
  const root = createPackageFixture(t);
  const outside = path.join(os.tmpdir(), 'brightdesk-font-package-outside.txt');
  fs.writeFileSync(outside, 'outside');
  t.after(() => fs.rmSync(outside, { force: true }));
  fs.symlinkSync(outside, path.join(root, 'outside-link.txt'));

  assert.throws(() => createFontPackageManifest({ rootDir: root }), /symbolic links are not accepted/i);
});
