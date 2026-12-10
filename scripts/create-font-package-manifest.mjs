#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { verifyCatalogue } from './verify-font-catalogue.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_NAME = 'font-package.json';

function fail(message) {
  throw new Error('Brightdesk font package manifest: ' + message);
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function safeRelativePath(relativePath) {
  return typeof relativePath === 'string' &&
    relativePath.length > 0 &&
    !relativePath.startsWith('/') &&
    !relativePath.includes('\\') &&
    !relativePath.split('/').some(segment => !segment || segment === '.' || segment === '..');
}

function collectFiles(rootDir, currentDir = rootDir, result = []) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name, 'en'));
  for (const entry of entries) {
    const absolute = path.join(currentDir, entry.name);
    const relative = path.relative(rootDir, absolute).split(path.sep).join('/');
    if (!safeRelativePath(relative)) fail('unsafe path in generated font package: ' + relative);
    const info = fs.lstatSync(absolute);
    if (info.isSymbolicLink()) fail('symbolic links are not accepted in generated font packages: ' + relative);
    if (info.isDirectory()) {
      collectFiles(rootDir, absolute, result);
    } else if (info.isFile()) {
      if (relative !== OUTPUT_NAME) {
        const bytes = fs.readFileSync(absolute);
        result.push({ path: relative, size: bytes.length, sha256: sha256(bytes) });
      }
    } else {
      fail('unsupported filesystem entry in generated font package: ' + relative);
    }
  }
  return result;
}

export function createFontPackageManifest({ rootDir = path.join(ROOT, 'generated', 'google-fonts-0.1.0') } = {}) {
  const absoluteRoot = path.resolve(rootDir);
  const releaseManifestPath = path.join(absoluteRoot, 'manifest.json');
  const cataloguePath = path.join(absoluteRoot, 'catalogue', 'fonts.json');
  let releaseManifest;
  let catalogue;
  try {
    releaseManifest = JSON.parse(fs.readFileSync(releaseManifestPath, 'utf8'));
    catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  } catch (error) {
    fail('cannot read the generated release manifest or catalogue: ' + error.message);
  }
  if (!releaseManifest || releaseManifest.releaseProfile !== '0.1.0') {
    fail('the generated source manifest is not for Brightdesk 0.1.0.');
  }
  if (!catalogue || catalogue.schemaVersion !== 1 || !Array.isArray(catalogue.fonts)) {
    fail('the generated font catalogue does not match schema version 1.');
  }

  const verified = verifyCatalogue({ rootDir: absoluteRoot });
  const files = collectFiles(absoluteRoot);
  const catalogueFile = files.find(file => file.path === 'catalogue/fonts.json');
  if (!catalogueFile) fail('catalogue/fonts.json is missing from the generated package.');
  const fontFileCount = catalogue.fonts.reduce((sum, font) => sum + font.files.length, 0);
  if (verified.fontCount !== catalogue.fonts.length || verified.fileCount !== fontFileCount) {
    fail('catalogue verification counts do not match the package contents.');
  }

  return {
    schemaVersion: 1,
    packageId: 'brightdesk-font-library',
    version: '0.1.0',
    releaseProfile: '0.1.0',
    integrity: 'SHA-256',
    catalogue: {
      path: 'catalogue/fonts.json',
      sha256: catalogueFile.sha256,
      familyCount: verified.fontCount,
      fontFileCount: verified.fileCount
    },
    fileCount: files.length,
    totalBytes: files.reduce((sum, file) => sum + file.size, 0),
    files
  };
}

export function verifyFontPackageManifest({ rootDir = path.join(ROOT, 'generated', 'google-fonts-0.1.0') } = {}) {
  const absoluteRoot = path.resolve(rootDir);
  const manifestPath = path.join(absoluteRoot, OUTPUT_NAME);
  let actual;
  try { actual = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read font-package.json: ' + error.message); }
  const expected = createFontPackageManifest({ rootDir: absoluteRoot });
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    fail('font-package.json does not match the actual package files; rebuild the manifest after correcting the package.');
  }
  return expected;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const options = { rootDir: path.join(ROOT, 'generated', 'google-fonts-0.1.0') };
    let verify = false;
    for (let index = 0; index < args.length; index += 1) {
      if (args[index] === '--root') options.rootDir = path.resolve(args[++index] || '');
      else if (args[index] === '--verify') verify = true;
      else fail('unknown argument: ' + args[index]);
    }
    if (verify) {
      const result = verifyFontPackageManifest(options);
      console.log('Brightdesk 0.1.0 font package manifest verified: ' + result.fileCount + ' files, ' + result.totalBytes + ' bytes.');
    } else {
      const result = createFontPackageManifest(options);
      fs.writeFileSync(path.join(path.resolve(options.rootDir), OUTPUT_NAME), JSON.stringify(result, null, 2) + '\n');
      console.log('Brightdesk 0.1.0 font package manifest created: ' + result.fileCount + ' files, ' + result.totalBytes + ' bytes.');
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
