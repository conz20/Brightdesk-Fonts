import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createFontLibrary, createSystemInstaller, officialSourceFor, validateDownloadIndex } from '../src/index.mjs';

const ROOT = new URL('../', import.meta.url);
const readJson = async relative => JSON.parse(await fs.readFile(new URL(relative, ROOT), 'utf8'));
const shippedIndex = await readJson('catalogue/download-index.json');
const revision = 'a'.repeat(40);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function temporary(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'brightdesk-fonts-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}

/** A package folder with the real bundled fonts and a small synthetic index. */
async function fixture(t, { version = 1, wrap = fetch => fetch } = {}) {
  const packageRoot = await temporary(t);
  const font = Buffer.from('synthetic font bytes');
  const licence = Buffer.from('synthetic licence text');
  const base = `https://raw.githubusercontent.com/google/fonts/${revision}/ofl/testsans`;
  const index = {
    format: 'brightdesk-font-download-index', schemaVersion: 1, catalogueVersion: version,
    families: [{
      id: 'ofl-testsans', family: 'Test Sans', version: '1', category: 'Sans Serif', collections: ['Sans Serif'], scripts: ['Latin'],
      source: { name: 'Google Fonts', url: 'https://github.com/google/fonts' },
      license: {
        spdxId: 'OFL-1.1', licenseUrl: 'https://openfontlicense.org', copyright: 'Copyright Test', author: 'Test',
        reservedFontName: false, textUrl: `${base}/OFL.txt`, textSha256: digest(licence)
      },
      files: [{
        path: 'assets/fonts/ofl/testsans/TestSans.ttf', format: 'ttf', sha256: digest(font), size: font.length,
        url: `${base}/TestSans.ttf`, fullName: 'Test Sans Regular',
        face: { id: 'ofl-testsans-regular', style: 'normal', weight: 400, italic: false, oblique: false, axes: [] }
      }]
    }]
  };
  const catalogue = await readJson('catalogue/fonts.json');
  await fs.mkdir(path.join(packageRoot, 'catalogue'));
  const write = (name, value) => fs.writeFile(path.join(packageRoot, 'catalogue', name), JSON.stringify(value));
  await write('fonts.json', { ...catalogue, fonts: [] });
  await write('font-details.json', { schemaVersion: 1, families: [] });
  await write('download-index.json', index);
  await write('system-only-fonts.json', await readJson('catalogue/system-only-fonts.json'));
  const responses = new Map([[`${base}/OFL.txt`, licence], [`${base}/TestSans.ttf`, font]]);
  const requests = [];
  const fetchImpl = async url => {
    requests.push(url);
    return responses.has(url) ? new Response(responses.get(url)) : new Response('missing', { status: 404 });
  };
  const storeDir = await temporary(t);
  const make = overrides => createFontLibrary({ storeDir, packageRoot, fetchImpl: wrap(fetchImpl), ...overrides });
  return { make, library: make(), font, index, responses, requests, storeDir, fontUrl: `${base}/TestSans.ttf` };
}

const offline = async () => { throw new TypeError('network is off'); };
const find = (snapshot, name) => snapshot.families.find(item => item.family === name);
const systemFonts = names => ({
  source: 'system', platform: 'windows', provider: 'windows-directwrite',
  families: names.map(familyName => ({
    familyName, faces: [{ faceName: familyName, style: 'normal', weight: 400, italic: false, oblique: false, axes: [] }]
  }))
});

test('the shipped catalogue offers more than 1,900 families, all from pinned official sources', () => {
  validateDownloadIndex(shippedIndex);
  assert.ok(shippedIndex.families.length > 1900);
  for (const family of shippedIndex.families) {
    for (const file of family.files) assert.ok(officialSourceFor(file.url).publisher);
  }
});

test('every suggested open alternative to a Microsoft font really is in the catalogue', async () => {
  const bundled = (await readJson('catalogue/fonts.json')).fonts;
  const names = new Set([...bundled, ...shippedIndex.families].map(family => family.family));
  const { families } = await readJson('catalogue/system-only-fonts.json');
  for (const { alternative } of families) if (alternative) assert.ok(names.has(alternative), alternative);
});

test('Aptos is never offered as a Brightdesk download', async t => {
  const library = createFontLibrary({ storeDir: await temporary(t), fetchImpl: offline });
  const missing = find(await library.snapshot(), 'Aptos');
  assert.equal(missing.status, 'get-from-publisher');
  assert.match(missing.source.url, /^https:\/\/www\.microsoft\.com\//);
  assert.deepEqual(missing.files, []);
  await assert.rejects(library.download('microsoft-aptos'), { code: 'FONT_UNKNOWN' });

  const installed = find(await library.snapshot({ systemFonts: systemFonts(['Aptos']) }), 'Aptos');
  assert.equal(installed.status, 'ready');
  assert.equal(installed.installedOnSystem, true);
  assert.deepEqual(installed.files, []);
});

test('the real library lists bundled, downloadable and system fonts offline with separate origins', async t => {
  const library = createFontLibrary({ storeDir: await temporary(t), fetchImpl: offline });
  const snapshot = await library.snapshot({ systemFonts: systemFonts(['Inter', 'My Company Font']) });
  assert.equal(find(snapshot, 'Inter').distribution, 'bundled');
  assert.equal(find(snapshot, 'Inter').installedOnSystem, true);
  assert.equal(find(snapshot, 'Lato').status, 'download-required');
  assert.ok(find(snapshot, 'Lato').downloadBytes > 0);
  assert.equal(find(snapshot, 'My Company Font').origin, 'system');
  assert.equal(new Set(snapshot.families.map(item => item.id)).size, snapshot.families.length);
  for (const family of snapshot.families.filter(item => item.distribution === 'bundled')) {
    for (const file of family.files) assert.equal(digest(await library.readFace(family.id, file.face.id)), file.sha256);
    assert.ok((await library.licenseText(family.id)).length > 1000);
  }
});

test('downloads a family, verifies it, and keeps it usable offline', async t => {
  const { make, library, font } = await fixture(t);
  const progress = [];
  await assert.rejects(library.readFace('ofl-testsans', 'ofl-testsans-regular'), { code: 'FONT_NOT_READY' });
  await library.download('ofl-testsans', { onProgress: value => progress.push(value) });
  assert.equal(progress.at(-1).receivedBytes, font.length);

  const later = make({ fetchImpl: offline });
  assert.equal(find(await later.snapshot(), 'Test Sans').status, 'ready');
  assert.deepEqual(await later.readFace('ofl-testsans', 'ofl-testsans-regular'), font);
  assert.equal(await later.licenseText('ofl-testsans'), 'synthetic licence text');
  assert.equal(await later.remove('ofl-testsans'), true);
  assert.equal(find(await later.snapshot(), 'Test Sans').status, 'download-required');
});

test('repeated clicks share one download', async t => {
  const { library, requests } = await fixture(t);
  await Promise.all([library.download('ofl-testsans'), library.download('ofl-testsans')]);
  assert.equal(requests.length, 2);
});

test('rejects altered, oversized and unreachable downloads and leaves nothing behind', async t => {
  const { library, make, responses, font, fontUrl, storeDir } = await fixture(t);
  responses.set(fontUrl, Buffer.from(font).fill(0, 0, 1));
  await assert.rejects(library.download('ofl-testsans'), { code: 'FONT_INTEGRITY' });
  responses.set(fontUrl, Buffer.concat([font, font]));
  await assert.rejects(library.download('ofl-testsans'), { code: 'FONT_INTEGRITY' });
  await assert.rejects(make({ fetchImpl: offline }).download('ofl-testsans'), { code: 'FONT_OFFLINE' });
  assert.deepEqual(await fs.readdir(path.join(storeDir, 'families')), []);
});

test('a failed repair keeps the copy that was already there', async t => {
  const { library, responses, fontUrl, font } = await fixture(t);
  await library.download('ofl-testsans');
  responses.delete(fontUrl);
  await assert.rejects(library.download('ofl-testsans'), { code: 'FONT_DOWNLOAD_FAILED' });
  assert.deepEqual(await library.readFace('ofl-testsans', 'ofl-testsans-regular'), font);
});

test('detects a downloaded font that was damaged on disk', async t => {
  const { library, storeDir, font } = await fixture(t);
  await library.download('ofl-testsans');
  await fs.writeFile(path.join(storeDir, 'families', 'ofl-testsans', 'ofl-testsans-regular.ttf'), Buffer.alloc(font.length));
  await assert.rejects(library.readFace('ofl-testsans', 'ofl-testsans-regular'), { code: 'FONT_INTEGRITY' });
});

test('refreshes to a newer catalogue, keeps it offline and rejects bad or older ones', async t => {
  const { make, index } = await fixture(t);
  const serve = value => make({ fetchImpl: async () => new Response(JSON.stringify(value)) });
  const changed = { ...structuredClone(index), catalogueVersion: 2 };
  changed.families[0].family = 'Renamed Sans';
  assert.deepEqual(await serve(changed).refreshCatalogue(), { updated: true, catalogueVersion: 2 });
  const later = make({ fetchImpl: offline });
  assert.ok(find(await later.snapshot(), 'Renamed Sans'));
  assert.equal((await serve(index).refreshCatalogue()).updated, false);

  const hostile = { ...structuredClone(index), catalogueVersion: 3 };
  hostile.families[0].files[0].url = 'https://example.com/font.ttf';
  await assert.rejects(serve(hostile).refreshCatalogue(), { code: 'FONT_CATALOGUE_INVALID' });
  await assert.rejects(later.refreshCatalogue(), { code: 'FONT_OFFLINE' });
  assert.equal((await later.snapshot()).catalogueVersion, 2);
});

test('only accepts pinned files in approved publisher repositories', () => {
  for (const url of [
    `http://raw.githubusercontent.com/google/fonts/${revision}/a.ttf`,
    'https://raw.githubusercontent.com/google/fonts/main/a.ttf',
    `https://raw.githubusercontent.com/someone/fonts/${revision}/a.ttf`,
    `https://raw.githubusercontent.com.example.com/google/fonts/${revision}/a.ttf`,
    `https://raw.githubusercontent.com/google/fonts/${revision}/a.ttf?x=1`,
    `https://raw.githubusercontent.com/google/fonts/../other/${revision}/a.ttf`
  ]) assert.throws(() => officialSourceFor(url), TypeError, url);
});

for (const [platform, folder] of [
  ['linux', ['.local', 'share', 'fonts', 'brightdesk']],
  ['darwin', ['Library', 'Fonts']],
  ['win32', ['AppData', 'Local', 'Microsoft', 'Windows', 'Fonts']]
]) {
  test(`installs and removes only its own per-user files on ${platform}`, async t => {
    const home = await temporary(t);
    const calls = [];
    const installer = createSystemInstaller({ platform, home, env: {}, execute: async (...call) => { calls.push(call); } });
    const { make } = await fixture(t);
    const library = make({ installer });
    await library.download('ofl-testsans');
    const directory = path.join(home, ...folder);
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, 'customer.ttf'), 'mine');

    assert.equal((await library.installToSystem('ofl-testsans')).installed, 1);
    assert.deepEqual((await fs.readdir(directory)).sort(), ['Brightdesk-ofl-testsans-regular.ttf', 'customer.ttf']);
    if (platform === 'win32') assert.ok(calls.some(([command, args]) => command === 'reg.exe' && args[0] === 'add' && args[1].startsWith('HKCU\\')));
    if (platform === 'linux') assert.equal(calls[0][0], 'fc-cache');

    assert.equal((await library.uninstallFromSystem('ofl-testsans')).removed, 1);
    assert.deepEqual(await fs.readdir(directory), ['customer.ttf']);
  });
}

test('loading the library never runs the command-line tool', async () => {
  const { execFileSync } = await import('node:child_process');
  const index = new URL('../src/index.mjs', import.meta.url).href;
  const output = execFileSync(process.execPath, ['--input-type=module', '-e', `const { defaultStoreDir } = await import(${JSON.stringify(index)}); console.log(typeof defaultStoreDir())`], { encoding: 'utf8' });
  assert.equal(output.trim(), 'string');
});

test('a new installation has the standard fonts and can write every listed language offline', async t => {
  const library = createFontLibrary({ storeDir: await temporary(t), fetchImpl: offline });
  const { families, languages } = await library.snapshot();
  const ready = families.filter(family => family.status === 'ready');
  assert.ok(ready.length >= 100, `${ready.length} fonts are built in`);
  // Widths that match the fonts people know from Microsoft Office and Windows.
  for (const name of ['Carlito', 'Caladea', 'Arimo', 'Tinos', 'Cousine', 'Gelasio']) assert.equal(find({ families }, name)?.status, 'ready', name);
  assert.equal(families.some(family => ready.includes(family) && family.downloadBytes > 0), false);
  const ids = new Set(ready.map(family => family.id));
  assert.deepEqual(shippedIndex.families.filter(family => ids.has(family.id)), [], 'a built-in font must not also be offered as a download');
  const missing = languages.filter(language => !ready.some(family => language.writingSystems.every(system => family.scripts.includes(system))));
  assert.deepEqual(missing.map(language => language.name), []);
});

test('an online font can be used without downloading it, and nothing is kept', async t => {
  const { library, font } = await fixture(t);
  const bytes = await library.useFace('ofl-testsans', 'ofl-testsans-regular');
  assert.equal(digest(bytes), digest(font));
  assert.equal(find(await library.snapshot(), 'Test Sans').status, 'download-required');
  await assert.rejects(library.readFace('ofl-testsans', 'ofl-testsans-regular'), { code: 'FONT_NOT_READY' });
  await library.download('ofl-testsans');
  assert.equal(digest(await library.useFace('ofl-testsans', 'ofl-testsans-regular')), digest(font));
  await assert.rejects(library.useFace('ofl-testsans', 'no-such-face'), { code: 'FONT_NOT_READY' });
});

test('using a font online fails cleanly without a connection, and works when it returns', async t => {
  let connected = false;
  const { library, requests } = await fixture(t, { wrap: fetch => (...args) => connected ? fetch(...args) : offline() });
  await assert.rejects(library.useFace('ofl-testsans', 'ofl-testsans-regular'), { code: 'FONT_OFFLINE' });
  connected = true;
  await library.useFace('ofl-testsans', 'ofl-testsans-regular');
  await library.useFace('ofl-testsans', 'ofl-testsans-regular');
  assert.equal(requests.length, 1, 'a loaded font is not fetched twice');
});
