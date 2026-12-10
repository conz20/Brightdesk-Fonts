#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inspectFontBinary, makeCollections } from './import-google-fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SOURCE_ROOT = path.join(ROOT, 'vendor', 'hack');
const DEFAULT_MANIFEST = path.join(ROOT, 'sources', 'hack.json');

function fail(message) {
  throw new Error('Hack import: ' + message);
}

function slug(value) {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unnamed';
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
    fail('source path escapes the pinned Hack repository: ' + relativePath);
  }
  let cursor = base;
  for (const segment of relativePath.split('/')) {
    cursor = path.join(cursor, segment);
    const stat = fs.lstatSync(cursor);
    if (stat.isSymbolicLink()) fail('symbolic links are not accepted in Hack source paths: ' + relativePath);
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
      manifest.source?.repository !== 'https://github.com/source-foundry/Hack' ||
      !/^[a-f0-9]{40}$/.test(String(manifest.source.revision || '')) ||
      manifest.source?.licensePath !== 'LICENSE.md' ||
      manifest.source?.spdxId !== 'MIT' ||
      !Array.isArray(manifest.source.licenseComponents) ||
      !manifest.source.licenseComponents.includes('Bitstream Vera License') ||
      !Array.isArray(manifest.source.reservedFontNames) ||
      !Array.isArray(manifest.files) || manifest.files.length !== 4) {
    fail('source manifest is incomplete or unsupported.');
  }
  const seenStyles = new Set();
  const seenPaths = new Set();
  for (const file of manifest.files) {
    const key = file.style + ':' + file.weight;
    if (!file || !safeRelative(file.path) || path.extname(file.path).toLowerCase() !== '.ttf' ||
        !/^[a-f0-9]{40}$/.test(String(file.sha || '')) ||
        !Number.isSafeInteger(file.size) || file.size <= 0 ||
        !['normal','italic'].includes(file.style) || ![400,700].includes(file.weight) ||
        seenStyles.has(key) || seenPaths.has(file.path)) {
      fail('invalid pinned Hack face record.');
    }
    seenStyles.add(key);
    seenPaths.add(file.path);
  }
  if (seenStyles.size !== 4) fail('Hack manifest must preserve Regular, Italic, Bold and Bold Italic.');
  return manifest;
}

function verifyPinnedSource(sourceRoot, revision) {
  if (!fs.existsSync(sourceRoot)) fail('pinned Hack source directory is missing: ' + sourceRoot);
  let actual;
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot verify Hack source revision: ' + error.message); }
  if (actual !== revision) fail('source revision ' + actual + ' does not match pinned revision ' + revision + '.');
  return actual;
}

function validateCompositeLicense(text, manifest) {
  const required = [
    'The work in the Hack project is Copyright 2018 Source Foundry Authors',
    'MIT License',
    'Copyright (c) 2018 Source Foundry Authors',
    'BITSTREAM VERA LICENSE',
    'Copyright (c) 2003 by Bitstream, Inc.',
    'The work in the DejaVu project was committed to the public domain',
    'The Font Software may be sold as part of a larger software package',
    'renamed to names not containing either the words "Bitstream" or the word "Vera"'
  ];
  for (const phrase of required) if (!text.includes(phrase)) fail('composite source licence is missing required notice: ' + phrase);
  for (const name of manifest.source.reservedFontNames) {
    if (!text.includes('"' + name + '"')) fail('composite source licence is missing Reserved Font Name ' + name + '.');
  }
}

export function importHack({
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
  validateCompositeLicense(licenseText, manifest);

  const priorByDigest = new Map();
  for (const font of catalogueFonts) {
    for (const file of font.files || []) {
      if (priorByDigest.has(file.sha256)) fail('input catalogue contains duplicate SHA-256 ' + file.sha256 + '.');
      priorByDigest.set(file.sha256, font.family);
    }
  }

  const files = [];
  const details = [];
  const styles = new Set();
  const scripts = new Set();
  const copies = [];
  const skipped = [];
  for (const sourceFile of manifest.files) {
    try {
      const absolute = safeContainedFile(sourceRoot, sourceFile.path);
      const bytes = fs.readFileSync(absolute);
      if (bytes.length !== sourceFile.size) fail(sourceFile.path + ' does not match its pinned byte size.');
      if (gitBlobSha1(bytes) !== sourceFile.sha) fail(sourceFile.path + ' does not match its pinned Git blob SHA-1.');
      const inspected = inspectFontBinary(bytes);
      if (inspected.family !== 'Hack') fail(sourceFile.path + ' has unexpected internal family name: ' + inspected.family);
      if (inspected.style !== sourceFile.style || inspected.weight !== sourceFile.weight) {
        fail(sourceFile.path + ' internal style/weight metadata does not match the pinned face record.');
      }
      if (inspected.documentEmbeddingFlags & (0x0002 | 0x0004)) {
        fail(inspected.postScriptName + ' has restricted or preview/print-only embedding flags.');
      }
      if (!inspected.copyright || !/Source Foundry|Bitstream|DejaVu/i.test(inspected.copyright)) {
        fail(inspected.postScriptName + ' is missing the upstream copyright metadata.');
      }
      const digest = createHash('sha256').update(bytes).digest('hex');
      if (priorByDigest.has(digest)) {
        if (priorByDigest.get(digest) !== 'Hack') fail('an exact duplicate binary conflicts with an existing family name.');
        continue;
      }
      const assetPath = path.posix.join('assets/fonts', 'hack', path.basename(sourceFile.path));
      const faceId = 'hack-' + sourceFile.style + '-' + sourceFile.weight;
      const face = {
        id: faceId,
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
        sourceFile: sourceFile.path,
        sourceGitBlobSha1: sourceFile.sha
      });
      copies.push({ path: assetPath, data: bytes });
    } catch (error) {
      skipped.push({ family: 'Hack', file: sourceFile.path, reason: error.message });
    }
  }

  if (requireAll && skipped.length) {
    fail('one or more Hack font faces failed validation: ' + skipped.map(item => item.file + ': ' + item.reason).join('; '));
  }
  if (requireAll && files.length !== 4) fail('the complete four-face Hack family must be retained.');

  const licensePath = 'licenses/hack/LICENSE.txt';
  const font = {
    id: 'hack',
    family: 'Hack',
    version: manifest.source.release,
    source: {
      name: 'Hack official source ' + manifest.source.release + ' at pinned revision ' + manifest.source.revision,
      url: manifest.source.repository + '/tree/' + manifest.source.revision,
      retrievedAt: manifest.source.retrievedAt
    },
    license: {
      spdxId: 'MIT',
      textFile: licensePath,
      licenseUrl: manifest.source.repository + '/blob/' + manifest.source.revision + '/LICENSE.md',
      copyright: 'Source Foundry Authors; Bitstream Inc.; DejaVu Project (public domain contribution). Complete composite licence retained.',
      author: 'Source Foundry Authors and upstream Bitstream Vera / DejaVu contributors.',
      redistributionAllowed: true,
      embeddingAllowed: true,
      modificationAllowed: true,
      reservedFontName: true
    },
    styles: [...styles].sort(),
    scripts: [...scripts].sort().length ? [...scripts].sort() : ['Unknown'],
    files
  };
  const detail = {
    id: font.id,
    family: font.family,
    category: 'Monospace',
    collections: makeCollections(font.family, 'Monospace', [], font.scripts),
    sourceRelease: manifest.source.release,
    sourceRevision: manifest.source.revision,
    reservedFontNames: manifest.source.reservedFontNames,
    licenseComponents: manifest.source.licenseComponents,
    files: details
  };

  if (!dryRun) {
    for (const item of copies) {
      const destination = path.join(outputRoot, ...item.path.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, item.data, { flag: 'wx' });
    }
    const destination = path.join(outputRoot, ...licensePath.split('/'));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    if (fs.existsSync(destination)) {
      if (fs.readFileSync(destination, 'utf8') !== licenseText) fail('existing Hack composite licence differs from pinned source.');
    } else fs.writeFileSync(destination, licenseText, { flag: 'wx' });
  }

  return {
    fonts: [font],
    details: [detail],
    imported: [{ family: 'Hack', fileCount: files.length }],
    skipped,
    familyCount: 1,
    fileCount: files.length,
    binaryBytes: copies.reduce((sum, item) => sum + item.data.length, 0)
  };
}
