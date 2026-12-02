#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = path.join(ROOT, 'sources', 'microsoft-open-fonts.json');

function fail(message) {
  throw new Error('Microsoft open-font import: ' + message);
}

function slug(value) {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unnamed';
}

function readManifest() {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')); }
  catch (error) { fail('cannot read Microsoft source manifest: ' + error.message); }
  if (manifest?.schemaVersion !== 1 || manifest.source?.publisher !== 'Microsoft' ||
      !/^[a-f0-9]{40}$/.test(String(manifest.source.revision || '')) ||
      !Array.isArray(manifest.candidateFamilies) || manifest.candidateFamilies.length === 0) {
    fail('Microsoft source manifest is incomplete or unsupported.');
  }
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned Microsoft source directory is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify the Microsoft source revision: ' + error.message); }
  if (actual !== revision) fail('Microsoft source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

function safeContainedFile(root, relativePath) {
  if (typeof relativePath !== 'string' || !relativePath || relativePath.startsWith('/') ||
      relativePath.includes('\\') || relativePath.includes(':') ||
      relativePath.split('/').some(part => !part || part === '.' || part === '..')) {
    fail('unsafe path in Microsoft source manifest: ' + relativePath);
  }
  const absolute = path.resolve(root, ...relativePath.split('/'));
  const relative = path.relative(path.resolve(root), absolute);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    fail('Microsoft source path escapes its pinned repository: ' + relativePath);
  }
  const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) fail('Microsoft source item is not a regular file: ' + relativePath);
  const real = fs.realpathSync(absolute);
  const realRelative = path.relative(fs.realpathSync(root), real);
  if (realRelative === '..' || realRelative.startsWith('..' + path.sep) || path.isAbsolute(realRelative)) {
    fail('Microsoft source file resolves outside its pinned repository: ' + relativePath);
  }
  return absolute;
}

export function reservedNamesFromLicense(text) {
  const preamble = text.split(/SIL OPEN FONT LICENSE Version 1\.1/i)[0] || '';
  const lines = preamble.split(/\r?\n/).filter(line => /Reserved Font Names?/i.test(line));
  const names = [];
  for (const line of lines) {
    const suffix = line.split(/Reserved Font Names?/i)[1] || '';
    const quoted = [...suffix.matchAll(/["']([^"']+)["']/g)].map(match => match[1]);
    if (quoted.length) names.push(...quoted);
    else {
      const plain = suffix.replace(/[.]\s*$/, '').trim();
      if (plain) names.push(plain);
    }
  }
  return [...new Set(names)];
}

function buildLicense(text, licensePath, manifest) {
  if (classifyFontLicense(text) !== 'OFL-1.1') fail('Microsoft source does not include the full expected OFL 1.1 licence.');
  const copyright = text.split(/\r?\n/).map(line => line.trim()).find(line => /^copyright\b/i.test(line)) || '';
  if (!copyright) fail('Microsoft font licence has no copyright attribution.');
  const reserved = reservedNamesFromLicense(text);
  const expected = manifest.source.reservedFontNames || [];
  if (expected.some(name => !reserved.includes(name))) fail('Microsoft licence Reserved Font Names do not match the pinned manifest.');
  return {
    spdxId: 'OFL-1.1',
    textFile: licensePath,
    licenseUrl: manifest.source.repository + '/blob/' + manifest.source.revision + '/' + manifest.source.licensePath,
    copyright,
    author: 'Microsoft Corporation',
    redistributionAllowed: true,
    embeddingAllowed: true,
    modificationAllowed: true,
    reservedFontName: reserved.length > 0
  };
}

export function canReuseGoogleFamilyFromPinnedMicrosoftSource({
  familyRecord,
  detailRecord,
  source,
  googleLicenseText,
  microsoftLicenseText
}) {
  if (!familyRecord || !detailRecord || !source) return false;
  const expectedFamily = String(familyRecord.family || '').normalize('NFKC').trim().replace(/\\s+/g, ' ').toLocaleLowerCase('en');
  const detailFamily = String(detailRecord.family || '').normalize('NFKC').trim().replace(/\\s+/g, ' ').toLocaleLowerCase('en');
  if (!expectedFamily || expectedFamily !== detailFamily) return false;
  if (detailRecord.upstreamRepository !== source.repository ||
      detailRecord.upstreamRevision !== source.revision) return false;
  if (familyRecord.license?.spdxId !== source.spdxId ||
      familyRecord.license?.redistributionAllowed !== true ||
      familyRecord.license?.embeddingAllowed !== true) return false;
  const reserved = Array.isArray(detailRecord.reservedFontNames) ? detailRecord.reservedFontNames : [];
  if ((source.reservedFontNames || []).some(name => !reserved.includes(name))) return false;
  if (typeof googleLicenseText !== 'string' || typeof microsoftLicenseText !== 'string') return false;
  const normalizeLicense = value => value.replace(/\\r\\n/g, '\\n').trimEnd();
  return normalizeLicense(googleLicenseText) === normalizeLicense(microsoftLicenseText);
}

export function importMicrosoftOpenFonts({
  sourceRoot = path.join(ROOT, 'vendor', 'microsoft-cascadia-code'),
  outputRoot,
  catalogueFonts = [],
  catalogueDetails = [],
  dryRun = false,
  requireAll = false
} = {}) {
  if (!outputRoot) fail('an output directory is required.');
  const manifest = readManifest();
  verifyPinnedSource(sourceRoot, manifest.source.revision);
  const licenseSourcePath = safeContainedFile(sourceRoot, manifest.source.licensePath);
  const licenseText = fs.readFileSync(licenseSourcePath, 'utf8');
  const fonts = [];
  const details = [];
  const imported = [];
  const reused = [];
  const skipped = [];
  const seen = new Map();
  let binaryBytes = 0;
  for (const font of catalogueFonts) {
    for (const file of font.files || []) seen.set(file.sha256, { file, font });
  }

  for (const candidate of manifest.candidateFamilies) {
    try {
      if (!candidate.family || !Array.isArray(candidate.sourceFiles) || candidate.sourceFiles.length === 0) {
        fail('candidate family record is incomplete.');
      }
      const familyId = 'microsoft-' + slug(candidate.family);
      const oldFamily = catalogueFonts.find(font => font.family === candidate.family);
      if (oldFamily) {
        const oldDetail = catalogueDetails.find(detail => detail.family === candidate.family);
        const existingLicensePath = oldFamily.license?.textFile;
        const existingLicense = typeof existingLicensePath === 'string'
          ? path.join(outputRoot, ...existingLicensePath.split('/'))
          : '';
        const googleLicenseText = existingLicense && fs.existsSync(existingLicense)
          ? fs.readFileSync(existingLicense, 'utf8')
          : null;
        if (!canReuseGoogleFamilyFromPinnedMicrosoftSource({
          familyRecord: oldFamily,
          detailRecord: oldDetail,
          source: manifest.source,
          googleLicenseText,
          microsoftLicenseText: licenseText
        })) {
          fail('Google Fonts already contains "' + candidate.family +
            '" but its upstream revision or licence evidence does not match the pinned Microsoft source.');
        }
        reused.push({
          family: candidate.family,
          version: manifest.source.release,
          sourceRevision: manifest.source.revision,
          fileCount: oldFamily.files.length,
          status: 'already-included-from-pinned-google-upstream'
        });
        continue;
      }
      const files = [];
      const fileDetails = [];
      const styles = new Set();
      const scripts = new Set();
      const pendingCopies = [];
      const faceHashes = new Set();
      for (const relativePath of candidate.sourceFiles) {
        const absolute = safeContainedFile(sourceRoot, relativePath);
        const extension = path.extname(absolute).toLowerCase();
        if (extension !== '.ttf' && extension !== '.otf') fail('unsupported Cascadia desktop font format: ' + relativePath);
        const bytes = fs.readFileSync(absolute);
        const inspected = inspectFontBinary(bytes);
        if (inspected.family !== candidate.family) {
          fail('source binary "' + relativePath + '" has internal family "' + inspected.family + '" rather than "' + candidate.family + '".');
        }
        if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
          fail(inspected.postScriptName + ' has restricted or preview/print-only embedding in OS/2 fsType.');
        }
        const sha256 = createHash('sha256').update(bytes).digest('hex');
        if (faceHashes.has(sha256)) continue;
        faceHashes.add(sha256);
        const faceId = familyId + '-' + slug(relativePath);
        let file;
        const duplicate = seen.get(sha256);
        if (duplicate) {
          if (oldFamily && duplicate.font.id === oldFamily.id) {
            file = structuredClone(duplicate.file);
            file.face.id = faceId;
          } else {
            continue;
          }
        } else {
          const filename = path.basename(relativePath);
          const assetPath = path.posix.join('assets/fonts', 'microsoft', slug(candidate.family), filename);
          if (/[\\%?#:"<>|*\x00-\x1f\x7f]/.test(assetPath) || /[ .]$/.test(filename)) {
            fail('non-portable source filename: ' + relativePath);
          }
          file = {
            path: assetPath,
            format: extension.slice(1),
            sha256,
            face: {
              id: faceId,
              style: inspected.style,
              weight: inspected.weight,
              italic: inspected.italic,
              oblique: inspected.oblique,
              axes: inspected.axes
            }
          };
          pendingCopies.push({ path: assetPath, data: bytes });
          binaryBytes += bytes.length;
        }
        files.push(file);
        styles.add(inspected.style);
        inspected.scripts.forEach(script => scripts.add(script));
        fileDetails.push({
          path: file.path,
          fullName: inspected.fullName,
          postScriptName: inspected.postScriptName,
          fontVersion: inspected.version,
          features: inspected.features,
          layoutFeatures: inspected.layoutFeatures,
          scripts: inspected.scripts,
          unicodeCoverage: inspected.unicodeCoverage,
          documentEmbeddingFlags: inspected.documentEmbeddingFlags,
          sourceFile: relativePath
        });
      }
      if (!files.length) fail(candidate.family + ' has no unique font files after exact SHA-256 de-duplication.');
      const licensePath = path.posix.join('licenses', 'microsoft', slug(candidate.family), 'OFL.txt');
      const font = {
        id: familyId,
        family: candidate.family,
        version: manifest.source.release,
        source: {
          name: 'Microsoft ' + manifest.source.project + ' ' + manifest.source.release,
          url: manifest.source.repository + '/tree/' + manifest.source.revision,
          retrievedAt: manifest.source.retrievedAt
        },
        license: buildLicense(licenseText, licensePath, manifest),
        styles: [...styles].sort(),
        scripts: [...scripts].sort().length ? [...scripts].sort() : ['Unknown'],
        files
      };
      const axes = files.flatMap(file => file.face.axes);
      const uniqueAxes = [...new Map(axes.map(axis => [axis.tag, axis])).values()];
      const detail = {
        id: familyId,
        family: candidate.family,
        category: 'Monospace',
        collections: makeCollections(candidate.family, 'Monospace', uniqueAxes, [...scripts]),
        sourceRelease: manifest.source.release,
        sourceRevision: manifest.source.revision,
        reservedFontNames: reservedNamesFromLicense(licenseText),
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
        fs.writeFileSync(licenseDestination, licenseText, { flag: 'wx' });
      }
      fonts.push(font);
      details.push(detail);
      files.forEach(file => seen.set(file.sha256, { file, font }));
      imported.push({ family: candidate.family, version: manifest.source.release, fileCount: files.length });
    } catch (error) {
      if (error?.code) throw error;
      skipped.push({ family: candidate.family || 'unknown', reason: error.message });
    }
  }
  if (requireAll && skipped.length) {
    fail('one or more pinned Microsoft font candidates failed validation: ' + skipped.map(item => item.family + ': ' + item.reason).join('; '));
  }
  return {
    fonts,
    details,
    imported,
    reused,
    skipped,
    familyCount: fonts.length + reused.length,
    fileCount: fonts.reduce((sum, font) => sum + font.files.length, 0) +
      reused.reduce((sum, item) => sum + item.fileCount, 0),
    reusedFamilyCount: reused.length,
    reusedFileCount: reused.reduce((sum, item) => sum + item.fileCount, 0),
    binaryBytes
  };
}
