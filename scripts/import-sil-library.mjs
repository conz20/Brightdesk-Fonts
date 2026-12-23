#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections, reservedFontNamesFromLicense } from './import-google-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE_ROOT = path.join(ROOT, 'vendor', 'sil-font-library');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'sil-library.json');

function fail(message) {
  throw new Error('SIL library import: ' + message);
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

function safeFileWithin(root, relativePath) {
  if (!safeRelative(relativePath)) fail('unsafe SIL source path: ' + relativePath);
  const base = path.resolve(root);
  const absolute = path.resolve(base, ...relativePath.split('/'));
  const relative = path.relative(base, absolute);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    fail('SIL source path escapes its pinned repository: ' + relativePath);
  }
  let cursor = base;
  for (const segment of relativePath.split('/')) {
    cursor = path.join(cursor, segment);
    const stat = fs.lstatSync(cursor);
    if (stat.isSymbolicLink()) fail('symbolic links are not accepted in SIL font source paths: ' + relativePath);
  }
  if (!fs.statSync(absolute).isFile()) fail('SIL source path is not a regular file: ' + relativePath);
  const real = fs.realpathSync(absolute);
  const realRelative = path.relative(fs.realpathSync(base), real);
  if (realRelative === '..' || realRelative.startsWith('..' + path.sep) || path.isAbsolute(realRelative)) {
    fail('SIL source file resolves outside the pinned repository: ' + relativePath);
  }
  return absolute;
}

function readManifest(manifestPath) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read SIL library source manifest: ' + error.message); }
  const revision = String(manifest?.source?.revision || '');
  const retrievedAt = String(manifest?.source?.retrievedAt || '');
  const date = new Date(retrievedAt + 'T00:00:00.000Z');
  if (manifest?.schemaVersion !== 1 || manifest.source?.repository !== 'https://github.com/silnrsi/fonts' ||
      !/^[a-f0-9]{40}$/.test(revision) || retrievedAt.length !== 10 ||
      Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== retrievedAt ||
      manifest.intakePolicy?.acceptedSpdxIds?.join(',') !== 'OFL-1.1') {
    fail('SIL library source manifest is invalid or has unsupported licence policy.');
  }
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned SIL library submodule is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify the SIL library source revision: ' + error.message); }
  if (actual !== revision) fail('SIL library source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

function licenseHeader(licenseText) {
  const preamble = licenseText.split(/SIL OPEN FONT LICENSE Version 1\.1/i)[0] || '';
  const headerLines = preamble.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const notices = headerLines.filter(line => /copyright/i.test(line) || /Reserved Font Names?/i.test(line));
  const copyright = [...new Set(notices)].join(' ');
  if (!copyright || !/copyright/i.test(copyright)) fail('OFL header is missing copyright attribution.');
  const reserved = reservedFontNamesFromLicense(licenseText);
  return { copyright, reserved };
}
function licenseAuthor(baseRecord, header) {
  const source = String(baseRecord.source || '').trim();
  return source === 'SIL' ? 'SIL Global' : source || 'SIL Global and partner publisher';
}

function categoryForFamily(family) {
  if (/mono(space)?|code/i.test(family)) return 'Monospace';
  if (/script|hand|calligraphy/i.test(family)) return 'Handwriting';
  return 'Other';
}

function readDirectoryNames(sourceRoot, category) {
  const root = path.join(sourceRoot, 'fonts', category);
  if (!fs.existsSync(root)) return [];
  const names = fs.readdirSync(root, { withFileTypes: true });
  return names.filter(item => item.isDirectory() && !item.isSymbolicLink())
    .map(item => item.name).sort();
}

function readJsonFile(root, relativePath) {
  const absolute = safeFileWithin(root, relativePath);
  try { return JSON.parse(fs.readFileSync(absolute, 'utf8')); }
  catch (error) { fail('invalid JSON in ' + relativePath + ': ' + error.message); }
}

function formatStyle(face) {
  return face.style;
}

function mergeUniqueText(original, incoming) {
  const parts = [String(original || ''), String(incoming || '')].filter(Boolean);
  return [...new Set(parts)].join('\n');
}

export function importSILLibrary({
  sourceRoot = DEFAULT_SOURCE_ROOT,
  manifestPath = DEFAULT_MANIFEST,
  outputRoot,
  catalogueFonts = [],
  catalogueDetails = [],
  dryRun = false,
  requireGitRevision = true
} = {}) {
  if (!outputRoot) fail('an output directory is required.');
  const manifest = readManifest(manifestPath);
  if (requireGitRevision) verifyPinnedSource(sourceRoot, manifest.source.revision);

  const fontsById = new Map(catalogueFonts.map(font => [font.id, structuredClone(font)]));
  const initialIds = new Set(fontsById.keys());
  const detailsById = new Map(catalogueDetails.map(detail => [detail.id, structuredClone(detail)]));
  const idsByFamily = new Map();
  const seenDigests = new Map();
  const skipped = [];
  const importedFolders = [];
  let binaryBytes = 0;
  let fileCount = 0;

  for (const font of fontsById.values()) {
    const existing = idsByFamily.get(font.family) || [];
    existing.push(font.id);
    idsByFamily.set(font.family, existing);
    for (const file of font.files || []) seenDigests.set(file.sha256, { family: font.family, id: font.id });
  }

  const candidateFolders = [
    ...readDirectoryNames(sourceRoot, 'sil').map(name => ({ category: 'sil', id: name })),
    ...readDirectoryNames(sourceRoot, 'other').map(name => ({ category: 'other', id: name }))
  ];

  for (const folder of candidateFolders) {
    const folderPath = 'fonts/' + folder.category + '/' + folder.id;
    const fontSnapshots = new Map();
    const detailSnapshots = new Map();
    const createdFontIds = new Set();
    const createdDetailIds = new Set();
    const familyIdSnapshots = new Map();
    const addedDigests = new Set();
    const createdOutputFiles = new Set();
    try {
      const manifestRel = folderPath + '/fontmanifest.json';
      const licenseRel = folderPath + '/OFL.txt';
      const baseRel = 'basefiles/' + folder.id + '_base.json';
      for (const required of [manifestRel, licenseRel, baseRel]) {
        if (!fs.existsSync(path.join(sourceRoot, required))) {
          fail('family is missing required file ' + required + '.');
        }
      }

      const rawManifest = readJsonFile(sourceRoot, manifestRel);
      const manifestKeys = Object.keys(rawManifest);
      if (manifestKeys.length !== 1) fail('family manifest must contain exactly one family record.');
      const familyMetadata = rawManifest[manifestKeys[0]];
      if (!familyMetadata || typeof familyMetadata.family !== 'string' ||
          typeof familyMetadata.version !== 'string' || !familyMetadata.files ||
          typeof familyMetadata.files !== 'object' || Array.isArray(familyMetadata.files)) {
        fail('family manifest has incomplete family or file metadata.');
      }

      const rawBase = readJsonFile(sourceRoot, baseRel);
      const baseKeys = Object.keys(rawBase);
      const baseRecord = rawBase[baseKeys[0]];
      if (!baseRecord || baseRecord.distributable !== true ||
          String(baseRecord.license || '').toUpperCase() !== 'OFL' ||
          String(baseRecord.status || '').toLowerCase() !== 'current' ||
          baseRecord.family !== familyMetadata.family ||
          (baseRecord.familyid && baseRecord.familyid !== folder.id)) {
        fail('family metadata does not explicitly mark this font current, distributable and OFL-licensed.');
      }

      const licenseText = fs.readFileSync(safeFileWithin(sourceRoot, licenseRel), 'utf8');
      if (classifyFontLicense(licenseText) !== 'OFL-1.1') fail('family OFL.txt is not a complete OFL 1.1 licence.');
      const header = licenseHeader(licenseText);
      const licenseAuthorName = licenseAuthor(baseRecord, header);
      const sourceUrl = manifest.source.repository + '/tree/' + manifest.source.revision + '/' + folderPath;
      const licensePath = 'licenses/sil-library/' + folder.category + '/' + folder.id + '/OFL.txt';

      const entries = Object.entries(familyMetadata.files)
        .filter(([filename, item]) => {
          const extension = path.extname(String(item?.packagepath || filename)).toLowerCase();
          return extension === '.ttf' || extension === '.otf';
        });

      if (!entries.length) fail('family manifest contains no desktop TTF/OTF files.');
      const newFiles = [];
      const sourceFilePaths = new Set();

      for (const [filename, fileMetadata] of entries) {
        if (!fileMetadata || typeof fileMetadata !== 'object') fail('font face metadata is invalid for ' + filename + '.');
        const packagePath = String(fileMetadata.packagepath || filename);
        if (!safeRelative(packagePath)) fail('unsafe package path in SIL family manifest: ' + packagePath);
        const sourceRelative = folderPath + '/' + packagePath;
        if (sourceFilePaths.has(sourceRelative)) fail('duplicate source path in family manifest: ' + sourceRelative);
        sourceFilePaths.add(sourceRelative);
        const sourcePath = safeFileWithin(sourceRoot, sourceRelative);
        const bytes = fs.readFileSync(sourcePath);
        const inspected = inspectFontBinary(bytes);
        const allowedInternalNames = [familyMetadata.family, fileMetadata.altfamily].filter(Boolean);
        if (!allowedInternalNames.includes(inspected.family)) {
          fail('font binary "' + sourceRelative + '" has internal family "' + inspected.family +
            '", which does not match the family manifest or its explicit altfamily name.');
        }
        const extension = path.extname(sourceRelative).toLowerCase();
        if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
          fail(inspected.postScriptName + ' has restricted or preview/print-only embedding flags.');
        }

        const digest = createHash('sha256').update(bytes).digest('hex');
        const seen = seenDigests.get(digest);
        if (seen) {
          skipped.push({ folder: folderPath, family: inspected.family, file: filename, reason: seen.family === familyMetadata.family ? 'exact-binary-duplicate-in-family' : 'exact-binary-already-shipped-for-other-family' });
          continue;
        }

        const displayFamily = familyMetadata.family;
        const familyIds = idsByFamily.get(displayFamily) || [];
        if (familyIds.length > 1) fail('multiple catalogue entries already use family name "' + displayFamily + '".');
        let font = familyIds.length ? fontsById.get(familyIds[0]) : null;
        let details = font ? detailsById.get(font.id) : null;
        if (font && !createdFontIds.has(font.id) && !fontSnapshots.has(font.id)) {
          fontSnapshots.set(font.id, structuredClone(font));
        }
        if (details && !createdDetailIds.has(details.id) && !detailSnapshots.has(details.id)) {
          detailSnapshots.set(details.id, structuredClone(details));
        }

        if (font) {
          if (font.license.spdxId !== 'OFL-1.1') {
            skipped.push({ folder: folderPath, family: displayFamily, file: filename, reason: 'existing-family-licence-conflict' });
            continue;
          }
        } else {
          const newId = 'sil-library-' + slug(displayFamily);
          const existingById = fontsById.get(newId);
          if (existingById && existingById.family !== displayFamily) {
            fail('generated catalogue ID collision for family "' + displayFamily + '".');
          }
          font = {
            id: newId,
            family: displayFamily,
            version: 'sil-library-' + familyMetadata.version,
            source: { name: 'SIL Global maintained font collection', url: sourceUrl, retrievedAt: manifest.source.retrievedAt },
            license: {
              spdxId: 'OFL-1.1',
              textFile: licensePath,
              licenseUrl: sourceUrl + '/OFL.txt',
              copyright: header.copyright,
              author: licenseAuthorName,
              redistributionAllowed: true,
              embeddingAllowed: true,
              modificationAllowed: true,
              reservedFontName: header.reserved.length > 0
            },
            styles: [],
            scripts: [],
            files: []
          };
          fontsById.set(font.id, font);
          createdFontIds.add(font.id);
          if (!familyIdSnapshots.has(displayFamily)) {
            familyIdSnapshots.set(displayFamily, idsByFamily.has(displayFamily) ? [...idsByFamily.get(displayFamily)] : null);
          }
          idsByFamily.set(displayFamily, [font.id]);
        }

        if (font.license.spdxId === 'OFL-1.1') {
          font.license.copyright = mergeUniqueText(font.license.copyright, header.copyright);
          font.license.author = mergeUniqueText(font.license.author, licenseAuthorName);
          font.license.reservedFontName = font.license.reservedFontName || header.reserved.length > 0;
        }

        const assetPath = 'assets/fonts/sil-library/' + folder.category + '/' + folder.id + '/' + packagePath;
        if (!safeRelative(assetPath)) fail('non-portable generated asset path for ' + sourceRelative + '.');
        const faceId = slug(displayFamily) + '-' + slug(packagePath.replace(/\//g, '-').replace(/\.[^.]+$/, '')) + '-' + digest.slice(0, 8);
        const asset = {
          path: assetPath,
          format: extension.slice(1),
          sha256: digest,
          face: {
            id: faceId,
            style: inspected.style,
            weight: inspected.weight,
            italic: inspected.italic,
            oblique: inspected.oblique,
            axes: inspected.axes
          }
        };
        newFiles.push({ asset, bytes });

        font.files.push(asset);
        font.styles = [...new Set([...(font.styles || []), formatStyle(inspected)])].sort();
        const combinedScripts = [...new Set([...(font.scripts || []).filter(item => item !== 'Unknown'), ...inspected.scripts])].sort();
        font.scripts = combinedScripts.length ? combinedScripts : ['Unknown'];

        const fileDetail = {
          path: assetPath,
          fullName: inspected.fullName,
          postScriptName: inspected.postScriptName,
          fontVersion: inspected.version,
          internalFamily: inspected.family,
          alternateFamily: fileMetadata.altfamily || '',
          manifestFamily: displayFamily,
          features: inspected.features,
          layoutFeatures: inspected.layoutFeatures,
          scripts: inspected.scripts,
          unicodeCoverage: inspected.unicodeCoverage,
          documentEmbeddingFlags: inspected.documentEmbeddingFlags,
          sourceFolder: folderPath,
          sourceRevision: manifest.source.revision,
          sourceVersion: familyMetadata.version,
          sourceFile: sourceRelative,
          licenseTextFile: licensePath
        };

        if (!details) {
          const axes = font.files.flatMap(item => item.face.axes);
          details = {
            id: font.id,
            family: font.family,
            category: categoryForFamily(font.family),
            collections: makeCollections(font.family, categoryForFamily(font.family), axes, font.scripts),
            sourceRelease: familyMetadata.version,
            sourceRevision: manifest.source.revision,
            reservedFontNames: header.reserved,
            files: []
          };
          detailsById.set(font.id, details);
          if (createdFontIds.has(font.id)) createdDetailIds.add(font.id);
        }
        if (!Array.isArray(details.files)) details.files = [];
        details.files.push(fileDetail);
        details.reservedFontNames = [...new Set([...(details.reservedFontNames || []), ...header.reserved])];
        details.collections = makeCollections(font.family, details.category || categoryForFamily(font.family),
          font.files.flatMap(item => item.face.axes), font.scripts);

        if (!seenDigests.has(digest)) addedDigests.add(digest);
        seenDigests.set(digest, { family: displayFamily, id: font.id });
      }

      if (!newFiles.length) {
        skipped.push({ folder: folderPath, family: familyMetadata.family, reason: 'no-new-unique-desktop-font-files' });
        continue;
      }

      if (!dryRun) {
        const licenseDestination = path.join(outputRoot, ...licensePath.split('/'));
        fs.mkdirSync(path.dirname(licenseDestination), { recursive: true });
        if (!fs.existsSync(licenseDestination)) {
          createdOutputFiles.add(licenseDestination);
          fs.writeFileSync(licenseDestination, licenseText, { flag: 'wx' });
        }
        for (const item of newFiles) {
          const destination = path.join(outputRoot, ...item.asset.path.split('/'));
          fs.mkdirSync(path.dirname(destination), { recursive: true });
          createdOutputFiles.add(destination);
          fs.writeFileSync(destination, item.bytes, { flag: 'wx' });
        }
      }

      binaryBytes += newFiles.reduce((sum, item) => sum + item.bytes.length, 0);
      fileCount += newFiles.length;
      importedFolders.push({ folder: folderPath, family: familyMetadata.family, version: familyMetadata.version, fileCount: newFiles.length });
    } catch (error) {
      for (const [id, snapshot] of fontSnapshots) fontsById.set(id, snapshot);
      for (const [id, snapshot] of detailSnapshots) detailsById.set(id, snapshot);
      for (const id of createdFontIds) fontsById.delete(id);
      for (const id of createdDetailIds) detailsById.delete(id);
      for (const [family, previousIds] of familyIdSnapshots) {
        if (previousIds === null) idsByFamily.delete(family);
        else idsByFamily.set(family, previousIds);
      }
      for (const digest of addedDigests) seenDigests.delete(digest);
      for (const outputFile of createdOutputFiles) fs.rmSync(outputFile, { force: true });
      skipped.push({ folder: folderPath, reason: error.message });
    }
  }

  const changedIds = new Set([...fontsById.keys()].filter(id => !initialIds.has(id)));
  for (const [id, font] of fontsById) {
    if (!initialIds.has(id)) continue;
    const original = catalogueFonts.find(item => item.id === id);
    if (JSON.stringify(font) !== JSON.stringify(original)) changedIds.add(id);
  }
  return {
    fonts: [...changedIds].map(id => fontsById.get(id)),
    details: [...changedIds].map(id => detailsById.get(id)).filter(Boolean),
    importedFolders,
    skipped,
    familyCount: new Set(importedFolders.map(item => item.family)).size,
    folderCount: importedFolders.length,
    fileCount,
    binaryBytes
  };
}
