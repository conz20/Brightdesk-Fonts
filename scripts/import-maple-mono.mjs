#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE_ROOT = path.join(ROOT, 'vendor', 'maple-font');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'maple-mono.json');

function fail(message) {
  throw new Error('Maple Mono import: ' + message);
}

function safeRelative(value) {
  if (typeof value !== 'string' || !value || value.startsWith('/') ||
      value.includes('\\') || value.includes('\0') || value.includes(':')) return false;
  return value.split('/').every(segment => segment && segment !== '.' && segment !== '..' &&
    !/[\\%?#:"<>|*\x00-\x1f\x7f]/.test(segment) && !/[ .]$/.test(segment));
}

function safeContainedFile(root, relativePath) {
  if (!safeRelative(relativePath)) fail('unsafe source path: ' + relativePath);
  const base = path.resolve(root);
  const absolute = path.resolve(base, ...relativePath.split('/'));
  const relative = path.relative(base, absolute);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    fail('source path escapes the pinned Maple Mono repository: ' + relativePath);
  }
  let cursor = base;
  for (const segment of relativePath.split('/')) {
    cursor = path.join(cursor, segment);
    const stat = fs.lstatSync(cursor);
    if (stat.isSymbolicLink()) fail('symbolic links are not accepted in Maple Mono source paths: ' + relativePath);
  }
  if (!fs.statSync(absolute).isFile()) fail('source path is not a regular file: ' + relativePath);
  const real = fs.realpathSync(absolute);
  const realRelative = path.relative(fs.realpathSync(base), real);
  if (realRelative === '..' || realRelative.startsWith('..' + path.sep) || path.isAbsolute(realRelative)) {
    fail('source file resolves outside the pinned repository: ' + relativePath);
  }
  return absolute;
}

function gitBlobSha1(bytes) {
  return createHash('sha1').update(Buffer.from('blob ' + bytes.length + '\0')).update(bytes).digest('hex');
}

function readManifest(manifestPath) {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (error) { fail('cannot read source manifest: ' + error.message); }
  if (manifest?.schemaVersion !== 1 ||
      manifest.source?.repository !== 'https://github.com/subframe7536/maple-font' ||
      !/^[a-f0-9]{40}$/.test(String(manifest.source.revision || '')) ||
      manifest.source?.releaseTag !== 'v7.9' ||
      manifest.source?.licensePath !== 'OFL.txt' ||
      manifest.source?.spdxId !== 'OFL-1.1' ||
      !Array.isArray(manifest.files) || manifest.files.length !== 2 ||
      !Array.isArray(manifest.source.reservedFontNames)) {
    fail('source manifest is incomplete or unsupported.');
  }
  const styles = new Set();
  const paths = new Set();
  for (const file of manifest.files) {
    if (!file || !safeRelative(file.path) || path.extname(file.path).toLowerCase() !== '.ttf' ||
        !/^[a-f0-9]{40}$/.test(String(file.sha || '')) ||
        !Number.isSafeInteger(file.size) || file.size <= 0 ||
        !['normal','italic'].includes(file.style) ||
        styles.has(file.style) || paths.has(file.path)) {
      fail('invalid pinned Maple Mono face record.');
    }
    styles.add(file.style);
    paths.add(file.path);
  }
  if (styles.size !== 2) fail('Maple Mono must retain one upright and one italic variable face.');
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned Maple Mono source directory is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify Maple Mono source revision: ' + error.message); }
  if (actual !== revision) fail('source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

function validateLicense(text) {
  if (classifyFontLicense(text) !== 'OFL-1.1' ||
      !['PERMISSION & CONDITIONS', 'TERMINATION', 'DISCLAIMER'].every(section => text.toUpperCase().includes(section))) {
    fail('source does not contain the complete SIL OFL 1.1 licence text.');
  }
  if (!/Copyright 2022 The Maple Mono Project Authors/.test(text)) {
    fail('OFL notice is missing the Maple Mono Project copyright attribution.');
  }
  const header = text.split(/SIL OPEN FONT LICENSE Version 1\.1/i)[0] || '';
  if (/Reserved Font Names?/i.test(header)) fail('unexpected Reserved Font Name was added; update and review the manifest before intake.');
}

export function importMapleMono({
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
  if (!allowUnpinned) verifyPinnedSource(sourceRoot, manifest.source.revision);
  const licenseText = fs.readFileSync(safeContainedFile(sourceRoot, manifest.source.licensePath), 'utf8');
  validateLicense(licenseText);

  const priorDigests = new Map();
  for (const font of catalogueFonts) {
    for (const file of font.files || []) {
      if (priorDigests.has(file.sha256)) fail('input catalogue contains duplicate SHA-256 ' + file.sha256 + '.');
      priorDigests.set(file.sha256, font.family);
    }
  }

  const files = [];
  const details = [];
  const styles = new Set();
  const scripts = new Set();
  const copies = [];
  const skipped = [];
  for (const item of manifest.files) {
    try {
      const absolute = safeContainedFile(sourceRoot, item.path);
      const bytes = fs.readFileSync(absolute);
      if (bytes.length !== item.size) fail(item.path + ' does not match its pinned byte size.');
      if (gitBlobSha1(bytes) !== item.sha) fail(item.path + ' does not match its pinned Git blob SHA-1.');
      const inspected = inspectFontBinary(bytes);
      if (inspected.family !== 'Maple Mono') fail(item.path + ' has unexpected internal family name: ' + inspected.family);
      if (inspected.style !== item.style || inspected.italic !== (item.style === 'italic')) {
        fail(item.path + ' internal upright/italic metadata does not match the manifest.');
      }
      if (!inspected.axes.some(axis => axis.tag === 'wght')) {
        fail(item.path + ' is missing the actual variable weight axis.');
      }
      if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
        fail(inspected.postScriptName + ' has restricted or preview/print-only embedding flags.');
      }
      if (!inspected.copyright || !/Maple Mono Project Authors/i.test(inspected.copyright)) {
        fail(inspected.postScriptName + ' is missing the original Maple Mono copyright metadata.');
      }
      const digest = createHash('sha256').update(bytes).digest('hex');
      if (priorDigests.has(digest)) {
        if (priorDigests.get(digest) !== 'Maple Mono') fail('an exact duplicate binary conflicts with another family name.');
        continue;
      }
      const filename = item.style === 'italic' ? 'MapleMono-Italic-Variable.ttf' : 'MapleMono-Variable.ttf';
      const assetPath = path.posix.join('assets/fonts', 'maple-mono', filename);
      const face = {
        id: 'maple-mono-' + item.style + '-variable',
        style: inspected.style,
        weight: inspected.weight,
        italic: inspected.italic,
        oblique: inspected.oblique,
        axes: inspected.axes
      };
      files.push({ path: assetPath, format: 'ttf', sha256: digest, face });
      styles.add(inspected.style);
      inspected.scripts.forEach(script => scripts.add(script));
      details.push({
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
        sourceFile: item.path,
        sourceGitBlobSha1: item.sha
      });
      copies.push({ path: assetPath, data: bytes });
    } catch (error) {
      skipped.push({ family: 'Maple Mono', file: item.path, reason: error.message });
    }
  }

  if (requireAll && skipped.length) {
    fail('one or more Maple Mono faces failed validation: ' + skipped.map(item => item.file + ': ' + item.reason).join('; '));
  }
  if (requireAll && files.length !== 2) fail('the complete upright and italic Maple Mono variable faces must be retained.');

  const font = {
    id: 'maple-mono',
    family: 'Maple Mono',
    version: manifest.source.release,
    source: {
      name: 'Maple Mono official source ' + manifest.source.release + ' at pinned revision ' + manifest.source.revision,
      url: manifest.source.repository + '/tree/' + manifest.source.revision,
      retrievedAt: manifest.source.retrievedAt
    },
    license: {
      spdxId: 'OFL-1.1',
      textFile: manifest.source.licenseTextFile,
      licenseUrl: manifest.source.repository + '/blob/' + manifest.source.releaseTag + '/OFL.txt',
      copyright: 'Copyright 2022 The Maple Mono Project Authors.',
      author: 'The Maple Mono Project Authors',
      redistributionAllowed: true,
      embeddingAllowed: true,
      modificationAllowed: true,
      reservedFontName: false
    },
    styles: [...styles].sort(),
    scripts: [...scripts].sort().length ? [...scripts].sort() : ['Unknown'],
    files
  };
  const axes = files.flatMap(file => file.face.axes);
  const uniqueAxes = [...new Map(axes.map(axis => [axis.tag, axis])).values()];
  const detail = {
    id: font.id,
    family: font.family,
    category: 'Monospace',
    collections: makeCollections(font.family, 'Monospace', uniqueAxes, font.scripts),
    sourceRelease: manifest.source.release,
    sourceRevision: manifest.source.revision,
    reservedFontNames: manifest.source.reservedFontNames,
    files: details
  };

  if (!dryRun) {
    for (const item of copies) {
      const destination = path.join(outputRoot, ...item.path.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, item.data, { flag: 'wx' });
    }
    const destination = path.join(outputRoot, ...manifest.source.licenseTextFile.split('/'));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    if (fs.existsSync(destination)) {
      if (fs.readFileSync(destination, 'utf8') !== licenseText) fail('existing Maple Mono licence differs from the pinned source.');
    } else fs.writeFileSync(destination, licenseText, { flag: 'wx' });
  }

  return {
    fonts: [font],
    details: [detail],
    imported: [{ family: 'Maple Mono', fileCount: files.length }],
    skipped,
    familyCount: files.length ? 1 : 0,
    fileCount: files.length,
    binaryBytes: copies.reduce((sum, item) => sum + item.data.length, 0)
  };
}
