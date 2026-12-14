import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const registryPath = fileURLToPath(new URL('../sources/publisher-source-registry.json', import.meta.url));
const registry = JSON.parse(readFileSync(registryPath, 'utf8'));

test('publisher-source registry contains a single explicit Aptos publisher handoff', () => {
  assert.equal(registry.schemaVersion, 1);
  assert.ok(Array.isArray(registry.sources));
  assert.equal(registry.sources.length, 1);

  const record = registry.sources[0];
  assert.equal(record.id, 'microsoft-aptos');
  assert.equal(record.publisherName, 'Microsoft');
  assert.deepEqual(record.fontFamilies, [
    'Aptos',
    'Aptos Display',
    'Aptos Mono',
    'Aptos Narrow',
    'Aptos Serif'
  ]);
  assert.equal(record.sourceKind, 'official-publisher-download-page');
  assert.equal(record.sourceReviewedOn, '2026-12-14');
});

test('Aptos external handoff is HTTPS and pinned to the official Microsoft Download Center page', () => {
  const record = registry.sources[0];
  const page = new URL(record.pageUrl);
  const reference = new URL(record.referenceUrl);

  assert.equal(page.protocol, 'https:');
  assert.equal(page.hostname, 'www.microsoft.com');
  assert.equal(page.pathname, '/en-us/download/details.aspx');
  assert.equal(page.searchParams.get('id'), '106087');
  assert.equal(reference.protocol, 'https:');
  assert.equal(reference.hostname, 'learn.microsoft.com');
  assert.equal(reference.pathname, '/en-us/typography/font-list/aptos');
});

test('Brightdesk is explicitly prohibited from fetching, caching, packaging or automatically downloading Aptos', () => {
  const record = registry.sources[0];
  assert.equal(record.redistributionAllowed, false);
  assert.equal(record.brightdeskFetchAllowed, false);
  assert.equal(record.brightdeskCacheAllowed, false);
  assert.equal(record.brightdeskPackageAllowed, false);
  assert.equal(record.automaticDownloadAllowed, false);
  assert.equal(record.userInitiatedExternalOpenOnly, true);
  assert.equal(record.installationOwner, 'user-outside-brightdesk');

  for (const key of Object.keys(record)) {
    assert.doesNotMatch(key, /fileUrl|binaryUrl|archiveUrl|fontFile|downloadAsset/i);
  }
});

test('registry source IDs are unique and no arbitrary URL field is accepted', () => {
  const ids = registry.sources.map(record => record.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const record of registry.sources) {
    for (const key of Object.keys(record)) {
      if (/url$/i.test(key)) {
        assert.ok(['pageUrl', 'referenceUrl'].includes(key), key + ' is not an approved publisher page field');
      }
    }
  }
});
