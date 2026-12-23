import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFontImportFailure, createManifest, getReleaseSourceProfile, runReleaseStage } from '../scripts/import-release-0.1.0.mjs';

test('classifies Reserved Font Name mismatches without exposing family names', () => {
  assert.equal(
    classifyFontImportFailure(new Error('fonts[17].license.reservedFontName does not match the Reserved Font Name notice in the licence text (family name and path withheld).')),
    'catalogue-reserved-name-flag-mismatch'
  );
  assert.equal(
    classifyFontImportFailure(new Error('fonts[42] Reserved Font Name values do not match between the licence text and generated face details.')),
    'catalogue-face-detail-reserved-name-mismatch'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Microsoft licence Reserved Font Names do not match the pinned manifest.')),
    'microsoft-cascadia-reserved-name-mismatch'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Microsoft Skeena licence does not match the pinned Reserved Font Name list.')),
    'microsoft-skeena-reserved-name-mismatch'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Other reservedFontName error.')),
    'reserved-name-validation'
  );
  assert.equal(classifyFontImportFailure(new Error('unrelated source failure')), 'source-import-validation');
});

test('0.1.0 starts with the substantial Google Fonts collection and eligible Microsoft open fonts', () => {
  const profile = getReleaseSourceProfile();
  assert.equal(profile.id, '0.1.0');
  assert.equal(profile.minimumGoogleFamilies, 1900);
  assert.deepEqual(profile.includedSources, [
    'Google Fonts pinned catalogue',
    'Microsoft Cascadia Code (official OFL source; imported directly from its pinned Microsoft repository)',
    'Microsoft Skeena Indigenous (official OFL release)'
  ]);
});

test('proprietary Microsoft fonts are recognised locally rather than copied into the release pack', () => {
  const profile = getReleaseSourceProfile();
  assert.ok(profile.installedCompatibility.some(item => item.includes('already installed')));
  assert.ok(profile.installedCompatibility.some(item => item.includes('Do not copy proprietary')));
});

test('additional font projects stay queued for later updates and do not expand the 0.1.0 release profile', () => {
  const profile = getReleaseSourceProfile();
  assert.ok(profile.deferredSources.some(item => item.includes('SIL Global')));
  assert.ok(profile.deferredSources.some(item => item.includes('Noto CJK')));
  assert.ok(profile.deferredSources.some(item => item.toLowerCase().includes('independent')));
  assert.ok(profile.deferredSources.some(item => item.includes('Selawik')));
  assert.equal(profile.includedSources.some(item => /SIL|Noto|Iosevka|Maple|Hack|Monaspace/i.test(item)), false);
});

test('new font updates require download and local installation before use', () => {
  const policy = getReleaseSourceProfile().fontUpdateDelivery;
  assert.equal(policy.downloadRequired, true);
  assert.equal(policy.localInstallationRequired, true);
  assert.equal(policy.usableBeforeInstallation, false);
  assert.equal(policy.runtimeStreaming, false);
  assert.equal(policy.previousInstalledFontsRemainAvailableOffline, true);
  assert.equal(policy.catalogueVisibleBeforeDownload, true);
  assert.equal(policy.initialGoogleAndEligibleMicrosoftFontsBundled, true);
  assert.equal(policy.laterFontsAvailableAsOptionalDownloads, true);
  assert.equal(policy.recommendLocalDownloadForFastestUse, true);
  assert.equal(policy.deliveryChannel, 'User-requested download from the pinned official source, or a Brightdesk product update');
  assert.equal(policy.directThirdPartyFontDownloads, 'user-requested-from-pinned-official-source-only');
});

test('generated 0.1.0 manifest carries the shared offline-first download policy', () => {
  const profile = getReleaseSourceProfile();
  const manifest = createManifest({
    profile,
    google: { fonts: [], fileCount: 0, binaryBytes: 0, skipped: {} },
    microsoft: { imported: [], familyCount: 0, fileCount: 0, binaryBytes: 0, skipped: [] },
    skeena: { imported: [], familyCount: 0, fileCount: 0, binaryBytes: 0, skipped: [] },
    fonts: []
  });

  assert.equal(manifest.fontUpdateDelivery.downloadRequired, true);
  assert.equal(manifest.fontUpdateDelivery.localInstallationRequired, true);
  assert.equal(manifest.fontUpdateDelivery.initialGoogleAndEligibleMicrosoftFontsBundled, true);
  assert.equal(manifest.fontUpdateDelivery.previousInstalledFontsRemainAvailableOffline, true);
  assert.equal(manifest.fontUpdateDelivery.deliveryChannel, 'User-requested download from the pinned official source, or a Brightdesk product update');
  assert.equal(Object.hasOwn(manifest, 'retrievedAt'), false);
});

test('release profile is returned as a fresh copy', () => {
  const first = getReleaseSourceProfile();
  first.deferredSources.push('mutated');
  assert.equal(getReleaseSourceProfile().deferredSources.includes('mutated'), false);
});

test('unknown release profiles are rejected instead of silently using the wrong scope', () => {
  assert.throws(() => getReleaseSourceProfile('0.2.0'), /unsupported release profile/);
});

test('release stage wrapper converts asynchronous Microsoft import failures into safe stage categories', async () => {
  await assert.rejects(
    runReleaseStage('microsoft-skeena-indigenous', () => Promise.reject(
      new Error('Microsoft Skeena licence does not match the pinned Reserved Font Name list.')
    )),
    error => {
      assert.equal(
        error.message,
        'Brightdesk 0.1.0 font import: microsoft-skeena-indigenous stage failed (microsoft-skeena-reserved-name-mismatch).'
      );
      assert.equal(error.cause?.message, 'Microsoft Skeena licence does not match the pinned Reserved Font Name list.');
      return true;
    }
  );
});


test('classifies invalid reserved-name flags and generated face-detail lists safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.reservedFontName must be true or false.')),
    'catalogue-reserved-name-flag-invalid'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fontDetails.families[4].reservedFontNames must be an array of exact, non-empty names.')),
    'catalogue-face-details-reserved-names-invalid'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fontDetails.families[9].reservedFontNames contains duplicate values.')),
    'catalogue-face-details-reserved-names-duplicate'
  );
});

test('classifies missing OFL Reserved Font Name and other required text clauses separately', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[88].license.textFile does not contain the complete OFL Reserved Font Name condition required for SPDX OFL-1.1.')),
    'catalogue-ofl-reserved-name-condition-missing'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[88].license.textFile does not contain the OFL disclaimer required for SPDX OFL-1.1.')),
    'catalogue-ofl-required-text-missing-disclaimer-source-unidentified'
  );
});

test('reserved-name clause diagnostics report only a safe public source slug', () => {
  assert.equal(
    classifyFontImportFailure(new Error('fonts[4].license.textFile does not contain the complete OFL Reserved Font Name condition required for SPDX OFL-1.1. (font family: "Example Public Family"; licence file: "licenses/ofl/examplefamily/OFL.txt")')),
    'catalogue-ofl-reserved-name-condition-missing-google-examplefamily'
  );
  assert.equal(
    classifyFontImportFailure(new Error('fonts[4].license.textFile does not contain the complete OFL Reserved Font Name condition required for SPDX OFL-1.1. (font family: "Example"; licence file: "licenses/microsoft-skeena/LICENSE.txt")')),
    'catalogue-ofl-reserved-name-condition-missing-skeena-source-unidentified'
  );
});


test('classifies standard OFL required clauses with a safe public source slug', () => {
  assert.equal(
    classifyFontImportFailure(new Error('fonts[88].license.textFile does not contain the OFL disclaimer required for SPDX OFL-1.1. (font family: "Private Family"; licence file: "licenses/ofl/examplefamily/OFL.txt")')),
    'catalogue-ofl-required-text-missing-disclaimer-google-examplefamily'
  );
  assert.equal(
    classifyFontImportFailure(new Error('fonts[88].license.textFile does not contain the complete OFL same-licence redistribution condition required for SPDX OFL-1.1. (font family: "Private Family"; licence file: "licenses/ofl/leaguescript/OFL.txt")')),
    'catalogue-ofl-required-text-missing-same-license-redistribution-condition-google-leaguescript'
  );
});
 
test('classifies specific missing OFL no-RFN required text and source slug without exposing family names', () => {
  assert.equal(
    classifyFontImportFailure(new Error('fonts[88].license.textFile does not contain the complete OFL same-licence redistribution condition required for SPDX OFL-1.1-no-RFN. (font family: "Private Family"; licence file: "licenses/ofl/leaguescript/OFL.txt")')),
    'catalogue-ofl-required-text-missing-same-license-redistribution-condition-google-leaguescript'
  );
  assert.equal(
    classifyFontImportFailure(new Error('fonts[88].license.textFile does not contain the OFL disclaimer required for SPDX OFL-1.1-no-RFN. (font family: "Private Family"; licence file: "licenses/ofl/examplefamily/OFL.txt")')),
    'catalogue-ofl-required-text-missing-unclassified-google-examplefamily'
  );
});

test('classifies generated catalogue failures into safe validation groups', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].face.axes contains duplicate axis tag: wght.')),
    'catalogue-face-metadata-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.spdxId is not supported by the current font release verifier.')),
    'catalogue-license-unsupported-spdx'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].source.url must be a valid HTTPS URL.')),
    'catalogue-source-metadata-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: unregistered font asset: assets/fonts/private-font.ttf')),
    'catalogue-asset-integrity-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].scripts must be a non-empty array of script names.')),
    'catalogue-family-metadata-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: unrecognised private diagnostic detail withheld.')),
    'catalogue-validation-unclassified'
  );
});

test('classifies generated package-manifest failures without exposing private paths', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Brightdesk font package manifest: unsafe path in generated font package: assets/fonts/private-font.ttf')),
    'package-manifest-path-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Brightdesk font package manifest: catalogue verification counts do not match the package contents.')),
    'package-manifest-count-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Brightdesk font package manifest: font-package.json does not match actual generated package files.')),
    'package-manifest-content-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Brightdesk font package manifest: unrecognised private diagnostic detail withheld.')),
    'package-manifest-validation-unclassified'
  );
});

test('classifies unsupported SPDX licence identifiers safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.spdxId is not supported by the current font release verifier: Proprietary-X.')),
    'catalogue-license-unsupported-spdx'
  );
});

test('classifies malformed SPDX metadata safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.spdxId has an invalid format.')),
    'catalogue-license-spdx-validation'
  );
});

test('classifies invalid licence URLs safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.licenseUrl must be a valid HTTPS URL.')),
    'catalogue-license-url-validation'
  );
});

test('classifies missing copyright metadata safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.copyright must be a non-empty string.')),
    'catalogue-license-copyright-validation'
  );
});

test('classifies missing author metadata safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.author must be a non-empty string.')),
    'catalogue-license-author-validation'
  );
});

test('classifies invalid redistribution and embedding permission metadata safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.embeddingAllowed must be true or false.')),
    'catalogue-license-permission-metadata-validation'
  );
});

test('classifies licence text extension failures safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile must reference a plain-text .txt file.')),
    'catalogue-license-text-extension-validation'
  );
});

test('classifies licence text containment failures safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile must stay inside licenses.')),
    'catalogue-license-text-containment-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile resolves outside licenses.')),
    'catalogue-license-text-containment-validation'
  );
});

test('classifies missing licence directories safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile root directory is missing.')),
    'catalogue-license-text-directory-missing-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile directory is missing.')),
    'catalogue-license-text-directory-missing-validation'
  );
});

test('classifies invalid licence directory types safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile must be a regular, non-symlink directory.')),
    'catalogue-license-text-directory-type-validation'
  );
});

test('classifies licence symlink failures safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile must not pass through symbolic links.')),
    'catalogue-license-text-symlink-validation'
  );
});

test('classifies unsafe licence path segments safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile contains an empty or dot path segment.')),
    'catalogue-license-text-unsafe-path-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile contains an unsafe directory path.')),
    'catalogue-license-text-unsafe-path-validation'
  );
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile must use a portable local font asset path.')),
    'catalogue-license-text-unsafe-path-validation'
  );
});

test('classifies missing licence text files safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile is missing.')),
    'catalogue-license-text-file-missing-validation'
  );
});

test('classifies invalid licence text file types safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile must be a regular file.')),
    'catalogue-license-text-file-type-validation'
  );
});

test('classifies empty licence text files safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile must not be empty.')),
    'catalogue-license-text-file-empty-validation'
  );
});

test('classifies invalid licence text paths safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile must reference a plain-text .txt file.')),
    'catalogue-license-text-extension-validation'
  );
});

test('classifies missing required licence text safely', () => {
  assert.equal(
    classifyFontImportFailure(new Error('Font catalogue: fonts[17].license.textFile does not contain the Ubuntu Font Licence preamble required for SPDX UFL-1.0.')),
    'catalogue-license-required-text-validation'
  );
});
