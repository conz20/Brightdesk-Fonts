/**
 * Live acceptance, run with `npm run test:live`. It needs the internet: it
 * downloads a real font, uses it offline, installs it for the current user,
 * removes it again, and checks the published catalogue address.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createFontLibrary, createSystemInstaller } from '../../src/index.mjs';

// One family from each kind of source, including a 35 MB Japanese font.
const IDS = ['ofl-lato', 'microsoft-cascadia-code', 'ofl-tinos', 'sil-library-khmer-busra', 'maple-mono', 'noto-cjk-noto-sans-mono-cjk-jp'];

test('downloads, uses offline, installs and removes real fonts', { timeout: 300_000 }, async t => {
  const storeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'brightdesk-live-'));
  t.after(() => fs.rm(storeDir, { recursive: true, force: true }));
  const online = createFontLibrary({ storeDir });
  const offline = createFontLibrary({ storeDir, fetchImpl: async () => { throw new TypeError('offline'); } });
  const known = new Set((await online.snapshot()).families.map(item => item.id));
  const { directory } = createSystemInstaller();
  const installed = async files => {
    const names = await fs.readdir(directory).catch(() => []);
    return files.filter(file => names.includes(`Brightdesk-${file.face.id}.${file.format}`));
  };

  for (const id of IDS) {
    assert.ok(known.has(id), `${id} is in the catalogue`);
    await online.download(id);
    const entry = (await offline.snapshot()).families.find(item => item.id === id);
    assert.equal(entry.status, 'ready');
    for (const file of entry.files) assert.ok((await offline.readFace(id, file.face.id)).length > 1000);
    assert.ok((await offline.licenseText(id)).includes('SIL OPEN FONT LICENSE'));

    await offline.installToSystem(id);
    assert.equal((await installed(entry.files)).length, entry.files.length);
    await offline.uninstallFromSystem(id);
    assert.deepEqual(await installed(entry.files), []);
  }
});

test('the published catalogue can be checked for updates', { timeout: 120_000 }, async t => {
  const storeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'brightdesk-live-'));
  t.after(() => fs.rm(storeDir, { recursive: true, force: true }));
  assert.equal(typeof (await createFontLibrary({ storeDir }).refreshCatalogue()).updated, 'boolean');
});
