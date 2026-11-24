#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE_ROOT = path.join(ROOT, 'vendor', 'noto-cjk');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'noto-cjk.json');

function fail(message) {
  throw new Error('Noto CJK import: ' + message);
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
  if (!safeRelative(relativePath)) fail('unsafe Noto CJK source path: ' + relativePath);
  const base = path.resolve(root);
  const absolute = path.resolve(base, ...relativePath.split('/'));
  const relative = path.relative(base, absolute);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    fail('Noto CJK source path escapes its pinned repository: ' + relativePath);
  }
  let cursor = base;
  for (const segment of relativePath.split('/')) {
    cursor = path.join(cursor, segment);
    const stat = fs.lstatSync(cursor);
    if (stat.isSymbolicLink()) fail('symbolic links are not accepted in Noto CJK source paths: ' + relativePath);
  }
  if (!fs.statSync(absolute).isFile()) fail('Noto CJK source path is not a regular file: ' + relativePath);
  const real = fs.realpathSync(absolute);
  const realRelative = path.relative(fs.realpathSync(base), real);
  if (realRelative === '..' || realRelative.startsWith('..' + path.sep) || path.isAbsolute(realRelative)) {
    fail('Noto CJK source file resolves outside the pinned repository: ' + relativePath);
  }
  return absolute;
}

function readManifest(manifestPath) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read Noto CJK source manifest: ' + error.message); }
  if (manifest?.schemaVersion !== 1 ||
      manifest.source?.repository !== 'https://github.com/notofonts/noto-cjk' ||
      !/^[a-f0-9]{40}$/.test(String(manifest.source.revision || '')) ||
      manifest.source.spdxId !== 'OFL-1.1' ||
      manifest.source.licensePath !== 'Sans/LICENSE' ||
      !Array.isArray(manifest.candidateFamilies) || manifest.candidateFamilies.length === 0 ||
      !Array.isArray(manifest.source.reservedFontNames || [])) {
    fail('Noto CJK source manifest is incomplete or unsupported.');
  }
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned Noto CJK source directory is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify the Noto CJK source revision: ' + error.message); }
  if (actual !== revision) fail('Noto CJK source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

export function reservedNamesFromCopyright(value) {
  const names = [];
  const expression = /Reserved Font Names?\s*([^\r\n]*)/ig;
  let match;
  while ((match = expression.exec(String(value || '')))) {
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

function validateManifestCandidates(manifest) {
  const seenNames = new Set();
  const seenPaths = new Set();
  for (const candidate of manifest.candidateFamilies) {
    if (!candidate || typeof candidate.family !== 'string' || !candidate.family ||
        !Array.isArray(candidate.sourceFiles) || candidate.sourceFiles.length === 0) {
      fail('candidate family record is incomplete.');
    }
    if (seenNames.has(candidate.family)) fail('duplicate candidate family name: ' + candidate.family);
    seenNames.add(candidate.family);
    for (const file of candidate.sourceFiles) {
      if (!safeRelative(file)) fail('unsafe Noto CJK source path: ' + file);
      if (path.extname(file).toLowerCase() !== '.ttf' && path.extname(file).toLowerCase() !== '.otf') {
        fail('Noto CJK desktop import supports TTF and OTF only: ' + file);
      }
      if (seenPaths.has(file)) fail('source font path is assigned to more than one family: ' + file);
      seenPaths.add(file);
    }
  }
}

export function importNotoCJK({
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
  validateManifestCandidates(manifest);
  if (!allowUnpinned) verifyPinnedSource(sourceRoot, manifest.source.revision);

  const licenseSourcePath = safeContainedFile(sourceRoot, manifest.source.licensePath);
  const licenseText = fs.readFileSync(licenseSourcePath, 'utf8');
  if (classifyFontLicense(licenseText) !== 'OFL-1.1') {
    fail('pinned Noto CJK source does not contain the expected full SIL OFL 1.1 text.');
  }

  const fonts = [];
  const details = [];
  const imported = [];
  const skipped = [];
  const seenDigests = new Map();
  for (const font of catalogueFonts) {
    for (const file of font.files || []) {
      if (seenDigests.has(file.sha256)) {
        fail('input catalogue already contains multiple entries for SHA-256 ' + file.sha256 + '.');
      }
      seenDigests.set(file.sha256, { family: font.family, id: font.id, file });
    }
  }

  let binaryBytes = 0;
  for (const candidate of manifest.candidateFamilies) {
    try {
      const familyId = 'noto-cjk-' + slug(candidate.family);
      const priorFamily = catalogueFonts.find(font => font.family === candidate.family);
      const priorById = catalogueFonts.find(font => font.id === familyId);
      if (priorById && !priorFamily) {
        fail('catalogue ID is already assigned to a different family: ' + familyId);
      }
      const familyFiles = [];
      const fileDetails = [];
      const styles = new Set();
      const scripts = new Set();
      const pendingCopies = [];
      const pendingDigests = new Set();

      for (const relativePath of candidate.sourceFiles) {
        const absolute = safeContainedFile(sourceRoot, relativePath);
        const extension = path.extname(absolute).toLowerCase();
        const bytes = fs.readFileSync(absolute);
        const inspected = inspectFontBinary(bytes);
        if (inspected.family !== candidate.family) {
          fail('source binary "' + relativePath + '" has internal family "' +
            inspected.family + '" rather than "' + candidate.family + '".');
        }
        if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
          fail(inspected.postScriptName + ' has restricted or preview/print-only embedding in OS/2 fsType.');
        }
        if (!inspected.copyright) {
          fail(inspected.postScriptName + ' is missing an embedded OpenType copyright notice.');
        }
        const reservedNames = reservedNamesFromCopyright(inspected.copyright);
        const expectedReserved = manifest.source.reservedFontNames || [];
        if (expectedReserved.some(name => !reservedNames.includes(name))) {
          fail(inspected.postScriptName + ' is missing an expected Reserved Font Name from the pinned manifest.');
        }

        const digest = createHash('sha256').update(bytes).digest('hex');
        if (pendingDigests.has(digest)) continue;
        pendingDigests.add(digest);
        const duplicate = seenDigests.get(digest);
        if (duplicate) {
          if (priorFamily && duplicate.id === priorFamily.id) {
            const previous = familyFiles.find(item => item.sha256 === digest) ||
              priorFamily.files.find(item => item.sha256 === digest);
            if (previous && !familyFiles.some(item => item.sha256 === digest)) {
              familyFiles.push(structuredClone(previous));
            }
            continue;
          }
          fail('exact duplicate binary is already assigned to another catalogue family (' + duplicate.family + '); review family identity instead of storing a duplicate.');
        }

        const filename = path.basename(relativePath);
        const assetPath = path.posix.join('assets/fonts', 'noto-cjk', slug(candidate.family), filename);
        if (/[\\%?#:"<>|*\x00-\x1f\x7f]/.test(assetPath) || /[ .]$/.test(filename)) {
          fail('non-portable Noto CJK source filename: ' + relativePath);
        }
        const faceId = familyId + '-' + slug(relativePath) + '-' + digest.slice(0, 8);
        const face = {
          id: faceId,
          style: inspected.style,
          weight: inspected.weight,
          italic: inspected.italic,
          oblique: inspected.oblique,
          axes: inspected.axes
        };
        familyFiles.push({ path: assetPath, format: extension.slice(1), sha256: digest, face });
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
          sourceFile: relativePath
        });
        pendingCopies.push({ path: assetPath, data: bytes });
      }

      if (!familyFiles.length) fail('family has no unique font binary after exact SHA-256 de-duplication.');
      const copyrightNotices = [...new Set(fileDetails.map(item => item.copyright))];
      const copyright = copyrightNotices.join('\n');
      const licensePath = manifest.source.licenseTextFile || 'licenses/noto-cjk/OFL.txt';
      const font = {
        id: familyId,
        family: candidate.family,
        version: 'noto-cjk-' + manifest.source.revision.slice(0, 8),
        source: {
          name: 'Noto CJK official source ' + manifest.source.release + ' at pinned revision ' + manifest.source.revision,
          url: manifest.source.repository + '/tree/' + manifest.source.revision,
          retrievedAt: manifest.source.retrievedAt
        },
        license: {
          spdxId: 'OFL-1.1',
          textFile: licensePath,
          licenseUrl: 'https://openfontlicense.org/open-font-license-official-text/',
          copyright,
          author: copyright,
          redistributionAllowed: true,
          embeddingAllowed: true,
          modificationAllowed: true,
          reservedFontName: copyrightNotices.some(item => reservedNamesFromCopyright(item).length > 0)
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
        reservedFontNames: [...new Set(copyrightNotices.flatMap(reservedNamesFromCopyright))],
        files: fileDetails
      };

      if (!dryRun) {
        for (const item of pendingCopies) {
          const destination = path.join(outputRoot, ...item.path.split('/'));
          fs.mkdirSync(path.dirname(destination), { recursive: true });
          fs.writeFileSync(destination, item.data, { flag: 'wx' });
        }
        const licenseDestination = path.join(outputRoot, ...licensePath.split('/'));
        fs.mkdirSync(path.dirname(licenseDestination), { recursive: true });
        if (!fs.existsSync(licenseDestination)) {
          fs.writeFileSync(licenseDestination, licenseText, { flag: 'wx' });
        } else if (fs.readFileSync(licenseDestination, 'utf8') !== licenseText) {
          fail('an existing Noto CJK licence file does not match the pinned source text.');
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
    fail('one or more pinned Noto CJK families failed validation: ' +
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
