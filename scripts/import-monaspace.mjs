#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE_ROOT = path.join(ROOT, 'vendor', 'monaspace');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'monaspace.json');

function fail(message) {
  throw new Error('Monaspace import: ' + message);
}

function slug(value) {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unnamed';
}

function safeRelative(value) {
  if (typeof value !== 'string' || !value || value.startsWith('/') ||
      value.includes('\\') || value.includes('\0') || value.includes(':')) return false;
  return value.split('/').every(segment =>
    segment && segment !== '.' && segment !== '..' &&
    !/[\\%?#:"<>|*\x00-\x1f\x7f]/.test(segment) &&
    !/[ .]$/.test(segment) &&
    !/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\..*)?$/i.test(segment)
  );
}

function safeContainedFile(root, relativePath) {
  if (!safeRelative(relativePath)) fail('unsafe source path: ' + relativePath);
  const base = path.resolve(root);
  const absolute = path.resolve(base, ...relativePath.split('/'));
  const relative = path.relative(base, absolute);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    fail('source path escapes its pinned repository: ' + relativePath);
  }
  let cursor = base;
  for (const segment of relativePath.split('/')) {
    cursor = path.join(cursor, segment);
    const stat = fs.lstatSync(cursor);
    if (stat.isSymbolicLink()) fail('symbolic links are not accepted in Monaspace source paths: ' + relativePath);
  }
  if (!fs.statSync(absolute).isFile()) fail('source path is not a regular file: ' + relativePath);
  const real = fs.realpathSync(absolute);
  const realRelative = path.relative(fs.realpathSync(base), real);
  if (realRelative === '..' || realRelative.startsWith('..' + path.sep) || path.isAbsolute(realRelative)) {
    fail('source file resolves outside the pinned repository: ' + relativePath);
  }
  return absolute;
}

function readManifest(manifestPath) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read source manifest: ' + error.message); }
  if (manifest?.schemaVersion !== 1 ||
      manifest.source?.repository !== 'https://github.com/githubnext/monaspace' ||
      !/^[a-f0-9]{40}$/.test(String(manifest.source.revision || '')) ||
      manifest.source.spdxId !== 'OFL-1.1' ||
      manifest.source.licensePath !== 'LICENSE' ||
      manifest.source.authorsPath !== 'AUTHORS.txt' ||
      manifest.source.contributorsPath !== 'CONTRIBUTORS.txt' ||
      !Array.isArray(manifest.source.reservedFontNames) ||
      !Array.isArray(manifest.candidateFamilies) || manifest.candidateFamilies.length !== 5) {
    fail('source manifest is incomplete or unsupported.');
  }
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned source directory is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify the source revision: ' + error.message); }
  if (actual !== revision) fail('source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

export function reservedNamesFromLicenseHeader(value) {
  const header = String(value || '');
  const names = [];
  const expression = /Reserved Font Name?s?\s*([^\r\n]*)/ig;
  let match;
  while ((match = expression.exec(header))) {
    const suffix = match[1] || '';
    const quoted = [...suffix.matchAll(/["']([^"']+)["']/g)].map(item => item[1]);
    if (quoted.length) names.push(...quoted);
    else {
      const plain = suffix.replace(/[.]\s*$/, '').trim();
      if (plain) names.push(plain);
    }
  }
  return [...new Set(names)];
}

function gitBlobSha1(bytes) {
  const header = Buffer.from('blob ' + bytes.length + '\0', 'utf8');
  return createHash('sha1').update(header).update(bytes).digest('hex');
}

function validateCandidates(manifest) {
  const names = new Set();
  const ids = new Set();
  const paths = new Set();
  for (const candidate of manifest.candidateFamilies) {
    if (!candidate || typeof candidate.family !== 'string' || !candidate.family ||
        !Array.isArray(candidate.sourceFiles) || candidate.sourceFiles.length !== 1) {
      fail('each Monaspace family must contain exactly one official variable font.');
    }
    const familyId = 'monaspace-' + slug(candidate.family);
    if (names.has(candidate.family) || ids.has(familyId)) fail('duplicate family name or ID: ' + candidate.family);
    names.add(candidate.family);
    ids.add(familyId);
    for (const file of candidate.sourceFiles) {
      if (!file || !safeRelative(file.path) || path.extname(file.path).toLowerCase() !== '.ttf' ||
          !/^[a-f0-9]{40}$/.test(String(file.gitBlobSha1 || '')) ||
          !Number.isSafeInteger(file.size) || file.size <= 0) {
        fail('invalid pinned source-file evidence in ' + candidate.family + '.');
      }
      if (paths.has(file.path)) fail('source file is assigned to more than one family: ' + file.path);
      paths.add(file.path);
    }
  }
}

export function importMonaspace({
  sourceRoot = DEFAULT_SOURCE_ROOT,
  manifestPath = DEFAULT_MANIFEST,
  outputRoot,
  catalogueFonts = [],
  dryRun = false,
  requireAll = false,
  allowUnpinned = false
} = {}) {
  if (!outputRoot) fail('an output directory is required.');
  const manifest = readManifest(manifestPath);
  validateCandidates(manifest);
  if (!allowUnpinned) verifyPinnedSource(sourceRoot, manifest.source.revision);

  const licenseText = fs.readFileSync(safeContainedFile(sourceRoot, manifest.source.licensePath), 'utf8');
  if (classifyFontLicense(licenseText) !== 'OFL-1.1' ||
      !['PERMISSION & CONDITIONS', 'TERMINATION', 'DISCLAIMER'].every(section => licenseText.includes(section))) {
    fail('source does not contain the complete SIL OFL 1.1 licence text.');
  }
  const licenceStart = licenseText.search(/This Font Software is licensed under the SIL Open Font License/i);
  if (licenceStart < 0) fail('licence is missing its OFL grant statement.');
  const copyrightHeader = licenseText.slice(0, licenceStart).trim();
  if (!/Copyright \(c\) 2023, GitHub https:\/\/github\.com\/githubnext\/monaspace/i.test(copyrightHeader)) {
    fail('licence is missing the original GitHub Monaspace copyright attribution.');
  }
  const reservedFontNames = reservedNamesFromLicenseHeader(copyrightHeader);
  const expectedNames = manifest.source.reservedFontNames;
  if (expectedNames.some(name => !reservedFontNames.includes(name)) ||
      reservedFontNames.some(name => !expectedNames.includes(name))) {
    fail('licence Reserved Font Names do not match the pinned source manifest.');
  }

  const authorsText = fs.readFileSync(safeContainedFile(sourceRoot, manifest.source.authorsPath), 'utf8');
  const contributorsText = fs.readFileSync(safeContainedFile(sourceRoot, manifest.source.contributorsPath), 'utf8');
  if (!/GitHub Next/.test(authorsText) || !contributorsText.trim()) {
    fail('original author or contributor notices are missing.');
  }

  const fonts = [];
  const details = [];
  const imported = [];
  const skipped = [];
  const seenDigests = new Map();
  for (const font of catalogueFonts) {
    for (const file of font.files || []) {
      if (seenDigests.has(file.sha256)) fail('input catalogue already contains multiple entries for SHA-256 ' + file.sha256 + '.');
      seenDigests.set(file.sha256, { family: font.family, id: font.id, file });
    }
  }
  let binaryBytes = 0;

  for (const candidate of manifest.candidateFamilies) {
    try {
      const familyId = 'monaspace-' + slug(candidate.family);
      const existingFamily = catalogueFonts.find(font => font.family === candidate.family);
      const existingId = catalogueFonts.find(font => font.id === familyId);
      if (existingId && !existingFamily) fail('catalogue ID is already assigned to a different family: ' + familyId);

      const familyFiles = [];
      const fileDetails = [];
      const styles = new Set();
      const scripts = new Set();
      const pendingCopies = [];

      for (const sourceFile of candidate.sourceFiles) {
        const absolute = safeContainedFile(sourceRoot, sourceFile.path);
        const bytes = fs.readFileSync(absolute);
        if (bytes.length !== sourceFile.size) fail(sourceFile.path + ' size differs from the pinned upstream file size.');
        if (gitBlobSha1(bytes) !== sourceFile.gitBlobSha1) fail(sourceFile.path + ' Git blob SHA-1 differs from the pinned upstream evidence.');
        const inspected = inspectFontBinary(bytes);
        if (inspected.family !== candidate.family) {
          fail(sourceFile.path + ' internal family name "' + inspected.family + '" does not match "' + candidate.family + '".');
        }
        if (!inspected.axes.some(axis => axis.tag === 'wght')) {
          fail(sourceFile.path + ' is not a complete weight-variable Monaspace font.');
        }
        if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
          fail(inspected.postScriptName + ' has restricted or preview/print-only embedding in OS/2 fsType.');
        }
        if (!inspected.copyright) fail(inspected.postScriptName + ' is missing its embedded OpenType copyright name.');
        const digest = createHash('sha256').update(bytes).digest('hex');
        const duplicate = seenDigests.get(digest);
        if (duplicate) {
          if (duplicate.family === candidate.family) continue;
          fail('exact binary is already assigned to another catalogue family: ' + duplicate.family);
        }
        const assetPath = path.posix.join('assets/fonts', 'monaspace', slug(candidate.family), path.basename(sourceFile.path).replace(/ /g, '-'));
        const face = {
          id: familyId + '-variable-' + digest.slice(0, 8),
          style: inspected.style,
          weight: inspected.weight,
          italic: inspected.italic,
          oblique: inspected.oblique,
          axes: inspected.axes
        };
        familyFiles.push({ path: assetPath, format: 'ttf', sha256: digest, face });
        styles.add(inspected.style);
        inspected.scripts.forEach(script => scripts.add(script));
        fileDetails.push({
          path: assetPath,
          fullName: inspected.fullName,
          postScriptName: inspected.postScriptName,
          fontVersion: inspected.version,
          copyright: inspected.copyright,
          features: inspected.features,
          layoutFeatures: inspected.layoutFeatures,
          scripts: inspected.scripts,
          unicodeCoverage: inspected.unicodeCoverage,
          documentEmbeddingFlags: inspected.documentEmbeddingFlags,
          axes: inspected.axes,
          sourceFile: sourceFile.path,
          sourceGitBlobSha1: sourceFile.gitBlobSha1
        });
        pendingCopies.push({ path: assetPath, data: bytes });
      }

      if (!familyFiles.length) fail('family has no unique variable font after exact SHA-256 de-duplication.');
      const licensePath = 'licenses/monaspace/LICENSE.txt';
      const font = {
        id: familyId,
        family: candidate.family,
        version: manifest.source.release + '-' + manifest.source.revision.slice(0, 8),
        source: {
          name: 'Monaspace official source ' + manifest.source.release + ' at pinned revision ' + manifest.source.revision,
          url: manifest.source.repository + '/tree/' + manifest.source.revision,
          retrievedAt: manifest.source.retrievedAt
        },
        license: {
          spdxId: 'OFL-1.1',
          textFile: licensePath,
          licenseUrl: 'https://openfontlicense.org/open-font-license-official-text/',
          copyright: copyrightHeader,
          author: 'GitHub Next; individual contributors are listed in the retained contributor notice.',
          redistributionAllowed: true,
          embeddingAllowed: true,
          modificationAllowed: true,
          reservedFontName: reservedFontNames.length > 0
        },
        styles: [...styles].sort(),
        scripts: [...scripts].sort().length ? [...scripts].sort() : ['Unknown'],
        files: familyFiles
      };
      const axes = familyFiles.flatMap(file => file.face.axes);
      const uniqueAxes = [...new Map(axes.map(axis => [axis.tag, axis])).values()];
      const detail = {
        id: familyId,
        family: candidate.family,
        category: 'Monospace',
        collections: makeCollections(candidate.family, 'Monospace', uniqueAxes, [...scripts]),
        sourceRelease: manifest.source.release,
        sourceRevision: manifest.source.revision,
        reservedFontNames,
        authors: authorsText,
        contributors: contributorsText,
        files: fileDetails
      };

      if (!dryRun) {
        for (const item of pendingCopies) {
          const destination = path.join(outputRoot, ...item.path.split('/'));
          fs.mkdirSync(path.dirname(destination), { recursive: true });
          fs.writeFileSync(destination, item.data, { flag: 'wx' });
        }
        const noticeFiles = [
          { destination: 'LICENSE.txt', text: licenseText },
          { destination: 'AUTHORS.txt', text: authorsText },
          { destination: 'CONTRIBUTORS.txt', text: contributorsText }
        ];
        for (const notice of noticeFiles) {
          const destination = path.join(outputRoot, 'licenses', 'monaspace', notice.destination);
          fs.mkdirSync(path.dirname(destination), { recursive: true });
          if (fs.existsSync(destination)) {
            if (fs.readFileSync(destination, 'utf8') !== notice.text) fail('existing Monaspace attribution file differs from the pinned source: ' + notice.destination);
          } else {
            fs.writeFileSync(destination, notice.text, { flag: 'wx' });
          }
        }
      }

      fonts.push(font);
      details.push(detail);
      for (const file of familyFiles) seenDigests.set(file.sha256, { family: candidate.family, id: familyId, file });
      imported.push({ family: candidate.family, version: manifest.source.release, fileCount: familyFiles.length });
      binaryBytes += pendingCopies.reduce((sum, item) => sum + item.data.length, 0);
    } catch (error) {
      skipped.push({ family: candidate.family || 'unknown', reason: error.message });
    }
  }

  if (requireAll && skipped.length) {
    fail('one or more pinned Monaspace variable families failed validation: ' +
      skipped.map(item => item.family + ': ' + item.reason).join('; '));
  }
  return {
    fonts,
    details,
    imported,
    skipped,
    familyCount: fonts.length,
    fileCount: fonts.reduce((sum, font) => sum + font.files.length, 0),
    binaryBytes
  };
}
