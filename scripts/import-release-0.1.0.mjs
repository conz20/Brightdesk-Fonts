#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GOOGLE_FONTS_REVISION, scanGoogleFonts, verifyPinnedSource, withDiscoveryMetadata } from './import-google-fonts.mjs';
import { importMicrosoftOpenFonts } from './import-microsoft-open-fonts.mjs';
import { importMicrosoftSkeena } from './import-microsoft-skeena.mjs';
import { verifyCatalogue } from './verify-font-catalogue.mjs';
import { createFontPackageManifest, verifyFontPackageManifest } from './create-font-package-manifest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUTPUT = path.join(ROOT, 'generated', 'google-fonts-0.1.0');

const RELEASE_PROFILE = Object.freeze({
  id: '0.1.0',
  minimumGoogleFamilies: 1900,
  includedSources: [
    'Google Fonts pinned catalogue',
    'Microsoft Cascadia Code (official OFL source; imported directly from its pinned Microsoft repository)',
    'Microsoft Skeena Indigenous (official OFL release)'
  ],
  installedCompatibility: [
    'Detect Microsoft Windows and Office fonts already installed on the computer',
    'Do not copy proprietary Windows or Office font binaries into Brightdesk'
  ],
  deferredSources: [
    'Microsoft Selawik until its official release is reproducibly inspected and imported',
    'SIL Global and additional language-community families',
    'Noto CJK supplemental families',
    'Independent foundries and designers',
    'Intel One Mono, Hack, Maple Mono, Monaspace, Iosevka and other specialist families',
    'Additional public-institution, accessibility, scientific, symbol and specialist typefaces'
  ],
  fontUpdateDelivery: {
    catalogueVisibleBeforeDownload: true,
    downloadRequired: true,
    localInstallationRequired: true,
    usableBeforeInstallation: false,
    runtimeStreaming: false,
    initialGoogleAndEligibleMicrosoftFontsBundled: true,
    laterFontsAvailableAsOptionalDownloads: true,
    previousInstalledFontsRemainAvailableOffline: true,
    recommendLocalDownloadForFastestUse: true,
    deliveryChannel: 'User-requested download from the pinned official source, or a Brightdesk product update',
    directThirdPartyFontDownloads: 'user-requested-from-pinned-official-source-only'
  }
});

function fail(message) {
  throw new Error('Brightdesk 0.1.0 font import: ' + message);
}

export function classifyFontImportFailure(error) {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const requiredMarker = 'license.textFile does not contain ';
  const requiredStart = message.indexOf(requiredMarker);
  const requiredEndMarker = ' required for SPDX OFL-1.1-no-RFN';
  const requiredEnd = message.indexOf(requiredEndMarker, requiredStart + requiredMarker.length);
  if (requiredStart >= 0 && requiredEnd > requiredStart) {
    const term = message.slice(requiredStart + requiredMarker.length, requiredEnd).toLowerCase();
    const termCategories = new Map([
      ['the ofl title', 'title'],
      ['the ofl 1.1 version', 'version'],
      ['the ofl preamble', 'preamble'],
      ['the ofl definitions', 'definitions'],
      ['the ofl permission and conditions', 'permission-and-conditions'],
      ['the ofl termination clause', 'termination'],
      ['the ofl grant of permission', 'grant-of-permission'],
      ['the ofl warranty disclaimer', 'warranty-disclaimer'],
      ['the complete ofl separate-sale restriction', 'separate-sale-restriction'],
      ['the complete ofl software-bundling and notice condition', 'bundling-and-notice-condition'],
      ['the complete ofl contributor-promotion restriction', 'contributor-promotion-restriction'],
      ['the complete ofl same-licence redistribution condition', 'same-license-redistribution-condition']
    ]);
    const termSlug = termCategories.get(term) || 'unclassified';
    const pathMarker = 'licence file: "licenses/ofl/';
    const pathIndex = message.indexOf(pathMarker);
    const sourceSlug = pathIndex >= 0
      ? message.slice(pathIndex + pathMarker.length).split('/', 1)[0]
          .toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 48)
      : '';
    return 'catalogue-ofl-required-text-missing-' + termSlug +
      (sourceSlug ? '-google-' + sourceSlug : '-source-unidentified');
  }
  const oflReservedNameClause = /license\.textFile does not contain the complete OFL Reserved Font Name condition required for SPDX OFL-1\.1/i;
  if (oflReservedNameClause.test(message)) {
    const pathMatch = /licence file: "licenses\/([^/]+)(?:\/([^/"\\]+))?/i.exec(message);
    if (!pathMatch) return 'catalogue-ofl-reserved-name-condition-missing';
    const root = pathMatch[1].toLowerCase();
    const source = root === 'ofl' ? 'google'
      : root.includes('cascadia') ? 'cascadia'
      : root.includes('skeena') ? 'skeena'
      : 'other';
    const slug = root === 'ofl'
      ? pathMatch[2]?.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 48)
      : '';
    return 'catalogue-ofl-reserved-name-condition-missing-' + source +
      (slug ? '-' + slug : '-source-unidentified');
  }

  const standardOflEndMarker = ' required for SPDX OFL-1.1.';
  const standardOflEnd = message.indexOf(standardOflEndMarker, requiredStart + requiredMarker.length);
  if (requiredStart >= 0 && standardOflEnd > requiredStart) {
    const term = message.slice(requiredStart + requiredMarker.length, standardOflEnd).toLowerCase();
    const termCategories = new Map([
      ['the ofl title', 'title'],
      ['the ofl 1.1 version', 'version'],
      ['the ofl preamble', 'preamble'],
      ['the ofl definitions', 'definitions'],
      ['the ofl permission and conditions', 'permission-and-conditions'],
      ['the ofl termination clause', 'termination'],
      ['the ofl disclaimer', 'disclaimer'],
      ['the ofl grant of permission', 'grant-of-permission'],
      ['the ofl warranty disclaimer', 'warranty-disclaimer'],
      ['the complete ofl separate-sale restriction', 'separate-sale-restriction'],
      ['the complete ofl software-bundling and notice condition', 'bundling-and-notice-condition'],
      ['the complete ofl contributor-promotion restriction', 'contributor-promotion-restriction'],
      ['the complete ofl same-licence redistribution condition', 'same-license-redistribution-condition']
    ]);
    const termSlug = termCategories.get(term) || 'unclassified';
    const pathMarker = 'licence file: "licenses/ofl/';
    const pathIndex = message.indexOf(pathMarker);
    const sourceSlug = pathIndex >= 0
      ? message.slice(pathIndex + pathMarker.length).split('/', 1)[0]
          .toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 48)
      : '';
    return 'catalogue-ofl-required-text-missing-' + termSlug +
      (sourceSlug ? '-google-' + sourceSlug : '-source-unidentified');
  }
  const categories = [
    [/Reserved Font Name values do not match between the licence text and generated face details/i, 'catalogue-face-detail-reserved-name-mismatch'],
    [/license\.reservedFontName does not match the Reserved Font Name notice/i, 'catalogue-reserved-name-flag-mismatch'],
    [/Microsoft licence Reserved Font Names do not match the pinned manifest/i, 'microsoft-cascadia-reserved-name-mismatch'],
    [/Microsoft Skeena licence does not match the pinned Reserved Font Name list/i, 'microsoft-skeena-reserved-name-mismatch'],
    [/license\.reservedFontName must be true or false/i, 'catalogue-reserved-name-flag-invalid'],
    [/reservedFontNames must be an array of exact, non-empty names/i, 'catalogue-face-details-reserved-names-invalid'],
    [/reservedFontNames contains duplicate values/i, 'catalogue-face-details-reserved-names-duplicate'],
    [/license\.textFile does not contain .* required for SPDX OFL-1\.1/i, 'catalogue-ofl-required-text-missing']
  ];
  for (const [pattern, category] of categories) {
    if (pattern.test(message)) return category;
  }
  if (/^Font catalogue:/i.test(message)) {
    const catalogueCategories = [
      [/\.license\.spdxId is not supported by the current font release verifier/i, 'catalogue-license-unsupported-spdx'],
      [/\.license\.spdxId/i, 'catalogue-license-spdx-validation'],
      [/\.license\.licenseUrl/i, 'catalogue-license-url-validation'],
      [/\.license\.copyright/i, 'catalogue-license-copyright-validation'],
      [/\.license\.author/i, 'catalogue-license-author-validation'],
      [/\.license\.(?:redistributionAllowed|embeddingAllowed|modificationAllowed)/i, 'catalogue-license-permission-metadata-validation'],
      [/\.license\.textFile does not contain .* required for SPDX/i, 'catalogue-license-required-text-validation'],
      [/\.license\.textFile must reference a plain-text \.txt file/i, 'catalogue-license-text-extension-validation'],
      [/\.license\.textFile (?:must stay inside licenses|resolves outside (?:licenses|the repository root))/i, 'catalogue-license-text-containment-validation'],
      [/\.license\.textFile (?:root )?directory is missing/i, 'catalogue-license-text-directory-missing-validation'],
      [/\.license\.textFile must be a regular, non-symlink directory/i, 'catalogue-license-text-directory-type-validation'],
      [/\.license\.textFile must not pass through symbolic links/i, 'catalogue-license-text-symlink-validation'],
      [/\.license\.textFile contains an empty or dot path segment|\.license\.textFile contains an unsafe directory path|\.license\.textFile must use a portable local font asset path/i, 'catalogue-license-text-unsafe-path-validation'],
      [/\.license\.textFile is missing/i, 'catalogue-license-text-file-missing-validation'],
      [/\.license\.textFile must be a regular file/i, 'catalogue-license-text-file-type-validation'],
      [/\.license\.textFile must not be empty/i, 'catalogue-license-text-file-empty-validation'],
      [/\.license\.textFile/i, 'catalogue-license-text-path-validation'],
      [/Reserved Font Name|reservedFontName/i, 'catalogue-reserved-name-validation'],
      [/license text|licence text|SPDX|OFL|redistribution|embedding/i, 'catalogue-license-validation'],
      [/\.face\.|\.axes\.|OpenType axis|font face|face ID/i, 'catalogue-face-metadata-validation'],
      [/\.source\.|HTTPS URL|retrievedAt|source URL/i, 'catalogue-source-metadata-validation'],
      [/SHA-?256|checksum|font asset|assets\/fonts|unregistered|duplicate font binary|symbolic link|unsupported or untracked file|unsafe .*path|directory|regular file/i, 'catalogue-asset-integrity-validation'],
      [/schemaVersion|font-details\.json|catalogue\/fonts\.json|fonts must be an array|families array/i, 'catalogue-structure-validation'],
      [/\.styles\b|\.scripts\b|\.family\b|\.id\b|\.version\b|\.category\b|\.collections\b|non-empty string|unsupported property|leading or trailing whitespace/i, 'catalogue-family-metadata-validation']
    ];
    for (const [pattern, category] of catalogueCategories) {
      if (pattern.test(message)) return category;
    }
    return 'catalogue-validation-unclassified';
  }
  if (/^Brightdesk font package manifest:/i.test(message)) {
    if (/unsafe path|symbolic links|unsupported filesystem entry/i.test(message)) {
      return 'package-manifest-path-validation';
    }
    if (/counts do not match|familyCount|fileCount/i.test(message)) {
      return 'package-manifest-count-validation';
    }
    if (/cannot read|missing from the generated package|does not match .*package files|not for Brightdesk|does not match schema version/i.test(message)) {
      return 'package-manifest-content-validation';
    }
    return 'package-manifest-validation-unclassified';
  }
  if (/Reserved Font Name|reservedFontName/i.test(message)) return 'reserved-name-validation';
  return 'source-import-validation';
}

export async function runReleaseStage(stage, operation) {
  try {
    return await operation();
  } catch (error) {
    throw new Error(
      'Brightdesk 0.1.0 font import: ' + stage + ' stage failed (' + classifyFontImportFailure(error) + ').',
      { cause: error }
    );
  }
}

export function getReleaseSourceProfile(id = '0.1.0') {
  if (id !== RELEASE_PROFILE.id) fail('unsupported release profile "' + id + '".');
  return structuredClone(RELEASE_PROFILE);
}

function cssRule(family, fontFile) {
  const face = fontFile.face;
  const weight = face.axes.find(axis => axis.tag === 'wght');
  const width = face.axes.find(axis => axis.tag === 'wdth');
  const safeFamily = family.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const lines = [
    '@font-face {',
    '  font-family: "' + safeFamily + '";',
    '  font-style: ' + face.style + ';',
    '  font-weight: ' + (weight ? weight.min + ' ' + weight.max : String(face.weight)) + ';'
  ];
  if (width) lines.push('  font-stretch: ' + width.min + '% ' + width.max + '%;');
  if (face.axes.some(axis => axis.tag === 'opsz')) lines.push('  font-optical-sizing: auto;');
  lines.push(
    '  font-display: swap;',
    '  src: url("./' + fontFile.path + '") format("' + (fontFile.format === 'otf' ? 'opentype' : 'truetype') + '");',
    '}'
  );
  return lines.join('\n');
}

function publishDirectory(stagingRoot, outputRoot) {
  const target = path.resolve(outputRoot);
  const parent = path.dirname(target);
  const basename = path.basename(target);
  let backupRoot = '';
  fs.mkdirSync(parent, { recursive: true });
  if (fs.existsSync(target)) {
    backupRoot = fs.mkdtempSync(path.join(parent, '.' + basename + '.backup-'));
    fs.rmdirSync(backupRoot);
    fs.renameSync(target, backupRoot);
  }
  try {
    fs.renameSync(stagingRoot, target);
  } catch (error) {
    if (backupRoot && fs.existsSync(backupRoot) && !fs.existsSync(target)) fs.renameSync(backupRoot, target);
    throw error;
  }
  if (backupRoot) fs.rmSync(backupRoot, { recursive: true, force: true });
}

function combineFamilies(groups) {
  const fonts = groups.flatMap(group => group.fonts);
  const details = groups.flatMap(group => group.details);
  const seenNames = new Map();
  const seenIds = new Set();
  for (const font of fonts) {
    const canonical = font.family.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
    if (seenNames.has(canonical)) {
      fail('family identity collision between "' + seenNames.get(canonical) + '" and "' + font.family + '". Review the provenance before adding a second entry.');
    }
    if (seenIds.has(font.id)) fail('duplicate catalogue family ID "' + font.id + '".');
    seenNames.set(canonical, font.family);
    seenIds.add(font.id);
  }
  return {
    fonts: withDiscoveryMetadata(fonts, details).sort((a, b) => a.family.localeCompare(b.family, 'en')),
    details: details.sort((a, b) => a.family.localeCompare(b.family, 'en'))
  };
}

export function createManifest({ profile, google, microsoft, skeena, fonts }) {
  return {
    releaseProfile: profile.id,
    sources: {
      googleFonts: {
        repository: 'https://github.com/google/fonts',
        revision: GOOGLE_FONTS_REVISION,
        familyCount: google.fonts.length,
        fileCount: google.fileCount,
        binaryBytes: google.binaryBytes,
        skipped: google.skipped
      },
      microsoftCascadiaCode: {
        repository: 'https://github.com/microsoft/cascadia-code',
        imported: microsoft.imported,
        familyCount: microsoft.familyCount,
        fileCount: microsoft.fileCount,
        binaryBytes: microsoft.binaryBytes,
        reusedFamilyCount: microsoft.reusedFamilyCount,
        reusedFileCount: microsoft.reusedFileCount,
        reused: microsoft.reused,
        skipped: microsoft.skipped
      },
      microsoftSkeenaIndigenous: {
        repository: 'https://github.com/microsoft/Skeena-Indigenous-Typeface',
        imported: skeena.imported,
        familyCount: skeena.familyCount,
        fileCount: skeena.fileCount,
        binaryBytes: skeena.binaryBytes,
        duplicateBinaryCount: skeena.duplicateBinaryCount,
        ignoredArchiveMetadataCount: skeena.ignoredArchiveMetadataCount,
        skipped: skeena.skipped
      }
    },
    includedSources: profile.includedSources,
    deferredSources: profile.deferredSources,
    fontUpdateDelivery: profile.fontUpdateDelivery,
    familyCount: fonts.length,
    fileCount: fonts.reduce((sum, font) => sum + font.files.length, 0),
    binaryBytes: google.binaryBytes + microsoft.binaryBytes + skeena.binaryBytes
  };
}

export async function importRelease010({
  sourceRoot = path.join(ROOT, 'vendor', 'google-fonts'),
  outputRoot = DEFAULT_OUTPUT,
  dryRun = false,
  fetchImpl = globalThis.fetch
} = {}) {
  const profile = getReleaseSourceProfile('0.1.0');
  if (!sourceRoot || !fs.existsSync(sourceRoot)) fail('pinned Google Fonts source is missing.');
  verifyPinnedSource(sourceRoot);
  if (!dryRun) fs.mkdirSync(path.dirname(path.resolve(outputRoot)), { recursive: true });
  const stagingRoot = dryRun
    ? fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-fonts-0.1.0-dryrun-'))
    : fs.mkdtempSync(path.join(path.dirname(path.resolve(outputRoot)), '.' + path.basename(outputRoot) + '.staging-'));

  try {
    const google = await runReleaseStage('google-fonts', () =>
      scanGoogleFonts(sourceRoot, stagingRoot, { dryRun, preferExternalFamilies: ['Cascadia Code'] })
    );
    if (google.fonts.length < profile.minimumGoogleFamilies) {
      fail('only ' + google.fonts.length + ' Google Fonts families passed; at least ' + profile.minimumGoogleFamilies +
        ' are required for 0.1.0. Skip counts: ' + JSON.stringify(google.skipped) +
        '. Sample skipped families: ' + JSON.stringify((google.skippedFamilySamples || []).slice(0, 30)) +
        '. Sample invalid families: ' + JSON.stringify((google.invalidFamilyErrors || []).slice(0, 12)) + '.');
    }

    const microsoft = await runReleaseStage('microsoft-cascadia-code', () =>
      importMicrosoftOpenFonts({
        sourceRoot: path.join(ROOT, 'vendor', 'microsoft-cascadia-code'),
        outputRoot: stagingRoot,
        catalogueFonts: google.fonts,
        catalogueDetails: google.details,
        dryRun,
        requireAll: true
      })
    );
    const skeena = await runReleaseStage('microsoft-skeena-indigenous', () =>
      importMicrosoftSkeena({
        sourceRoot: path.join(ROOT, 'vendor', 'microsoft-skeena'),
        outputRoot: stagingRoot,
        catalogueFonts: google.fonts.concat(microsoft.fonts),
        dryRun,
        fetchImpl,
        requireAll: true
      })
    );

    const combined = await runReleaseStage('family-combination', () => combineFamilies([google, microsoft, skeena]));
    const manifest = createManifest({ profile, google, microsoft, skeena, fonts: combined.fonts });
    if (dryRun) return { ...manifest, dryRun: true };

    fs.mkdirSync(path.join(stagingRoot, 'catalogue'), { recursive: true });
    fs.writeFileSync(path.join(stagingRoot, 'catalogue', 'fonts.json'), JSON.stringify({ schemaVersion: 1, fonts: combined.fonts }, null, 2) + '\n');
    fs.writeFileSync(path.join(stagingRoot, 'catalogue', 'font-details.json'), JSON.stringify({ schemaVersion: 1, families: combined.details }, null, 2) + '\n');
    fs.writeFileSync(
      path.join(stagingRoot, 'fonts.css'),
      combined.fonts.flatMap(font => font.files.map(file => cssRule(font.family, file))).join('\n\n') + '\n'
    );
    fs.writeFileSync(path.join(stagingRoot, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    const packageManifest = await runReleaseStage('staged-package-manifest-generation', () => createFontPackageManifest({ rootDir: stagingRoot }));
    fs.writeFileSync(path.join(stagingRoot, 'font-package.json'), JSON.stringify(packageManifest, null, 2) + '\n');

    const verified = await runReleaseStage('staged-catalogue-verification', () => verifyCatalogue({ rootDir: stagingRoot }));
    if (verified.fontCount !== manifest.familyCount || verified.fileCount !== manifest.fileCount) {
      fail('the staged catalogue verification counts do not match the import manifest.');
    }
    const packageVerified = await runReleaseStage('staged-package-manifest-verification', () => verifyFontPackageManifest({ rootDir: stagingRoot }));
    if (packageVerified.catalogue.familyCount !== verified.fontCount ||
        packageVerified.catalogue.fontFileCount !== verified.fileCount) {
      fail('the staged package manifest counts do not match the verified catalogue.');
    }
    publishDirectory(stagingRoot, outputRoot);
    return { ...manifest, dryRun: false };
  } finally {
    fs.rmSync(stagingRoot, { recursive: true, force: true });
  }
}

async function main(args) {
  const options = { outputRoot: DEFAULT_OUTPUT, dryRun: false };
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--dry-run') options.dryRun = true;
    else if (args[index] === '--output') options.outputRoot = path.resolve(args[++index] || '');
    else fail('unknown argument ' + args[index]);
  }
  if (!options.dryRun) {
    const relative = path.relative(ROOT, path.resolve(options.outputRoot));
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) fail('output must be a child of the repository root.');
  }
  const result = await importRelease010(options);
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write(error.message + '\n');
    process.exitCode = 1;
  });
}
