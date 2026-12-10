import test from 'node:test';
import assert from 'node:assert/strict';
import { canReuseGoogleFamilyFromPinnedMicrosoftSource, reservedNamesFromLicense } from '../scripts/import-microsoft-open-fonts.mjs';

const upstream = {
  repository: 'https://github.com/microsoft/cascadia-code',
  revision: '56bcca3f2c1e4cb19458954f0e2bb4635960df91',
  spdxId: 'OFL-1.1',
  reservedFontNames: ['Cascadia Code']
};
const upstreamFamily = {
  id: 'ofl-cascadiacode',
  family: 'Cascadia Code',
  license: {
    spdxId: 'OFL-1.1',
    redistributionAllowed: true,
    embeddingAllowed: true
  },
  files: [{ path: 'assets/fonts/ofl/cascadiacode/code.ttf', sha256: 'a'.repeat(64) }]
};
const upstreamDetails = {
  family: 'Cascadia Code',
  upstreamRepository: upstream.repository,
  upstreamRevision: upstream.revision,
  reservedFontNames: ['Cascadia Code']
};
const googleLicense = [
  'Copyright (c) Microsoft Corporation,',
  'with Reserved Font Name Cascadia Code.',
  '',
  'SIL OPEN FONT LICENSE Version 1.1',
  'terms'
].join('\n') + '\n';
const microsoftLicense = googleLicense.replaceAll('\n', '\r\n');

test('reuses a Google Fonts family only when upstream revision and full licence are identical', () => {
  assert.equal(canReuseGoogleFamilyFromPinnedMicrosoftSource({
    familyRecord: upstreamFamily,
    detailRecord: upstreamDetails,
    source: upstream,
    googleLicenseText: googleLicense,
    microsoftLicenseText: microsoftLicense
  }), true);
});

test('does not reuse same-named families from another upstream revision', () => {
  assert.equal(canReuseGoogleFamilyFromPinnedMicrosoftSource({
    familyRecord: upstreamFamily,
    detailRecord: { ...upstreamDetails, upstreamRevision: '0'.repeat(40) },
    source: upstream,
    googleLicenseText: googleLicense,
    microsoftLicenseText: microsoftLicense
  }), false);
});

test('does not reuse same-named families with different licence text or missing reserved names', () => {
  assert.equal(canReuseGoogleFamilyFromPinnedMicrosoftSource({
    familyRecord: upstreamFamily,
    detailRecord: { ...upstreamDetails, reservedFontNames: [] },
    source: upstream,
    googleLicenseText: googleLicense,
    microsoftLicenseText: microsoftLicense
  }), false);
  assert.equal(canReuseGoogleFamilyFromPinnedMicrosoftSource({
    familyRecord: upstreamFamily,
    detailRecord: upstreamDetails,
    source: upstream,
    googleLicenseText: googleLicense,
    microsoftLicenseText: microsoftLicense + 'different'
  }), false);
});

test('reads Microsoft OFL reserved font names when the name is unquoted', () => {
  assert.deepEqual(
    reservedNamesFromLicense('Copyright (c) Microsoft Corporation,\nwith Reserved Font Name Cascadia Code.\n'),
    ['Cascadia Code']
  );
});

test('retains every quoted reserved font name in an OFL header', () => {
  assert.deepEqual(
    reservedNamesFromLicense('Copyright (c) SIL Global,\nwith Reserved Font Names "Charis" and "SIL".\n'),
    ['Charis', 'SIL']
  );
});
