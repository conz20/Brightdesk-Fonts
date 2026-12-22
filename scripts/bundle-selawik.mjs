#!/usr/bin/env node
/**
 * Bundle Microsoft Selawik, Microsoft's open-licence look-alike for Segoe UI,
 * from its official 1.01 release archive. The archive must match the pinned
 * size and SHA-256 exactly, and the licence comes from the pinned source
 * repository, because the release archive carries none.
 *
 *   node scripts/bundle-selawik.mjs <path to Selawik_Release.zip>
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifyFontLicense, inspectFontBinary, makeCollections } from './import-google-fonts.mjs';
import { readZipEntries } from './import-sil-fonts.mjs';
import { createFontFaceDetails } from './create-font-face-details.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAMILY = 'Selawik';

function fail(message) {
  throw new Error('Microsoft Selawik bundle: ' + message);
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function checkArchive(bytes, release) {
  if (bytes.length !== release.assetSize) fail('archive is ' + bytes.length + ' bytes; expected ' + release.assetSize + '.');
  if (sha256(bytes) !== release.sha256) fail('archive SHA-256 does not match the pinned official release.');
}

export function checkLicence(text, source) {
  if (classifyFontLicense(text) !== 'OFL-1.1') fail('licence is not the full SIL OFL 1.1.');
  const header = text.split(/SIL OPEN FONT LICENSE Version 1\.1/i)[0] || '';
  if (!/Microsoft Corporation/.test(header)) fail('licence is missing the Microsoft copyright notice.');
  for (const name of source.reservedFontNames) {
    if (!new RegExp('Reserved Font Name ' + name + '\\b').test(header)) fail('licence does not reserve the name ' + name + '.');
  }
  return header.split(/\r?\n/).map(line => line.trim()).filter(Boolean)[0];
}

export function selawikRecord({ archive, licenceText, manifest }) {
  checkArchive(archive, manifest.release);
  const copyright = checkLicence(licenceText, manifest.source);
  const wanted = manifest.expected.faces;
  const files = [];
  const data = [];
  for (const entry of readZipEntries(archive).filter(item => /\.ttf$/i.test(item.name))) {
    const font = inspectFontBinary(entry.data);
    if (font.postScriptName in (manifest.expected.leftOut || {})) continue;
    if (font.family !== FAMILY) fail(entry.name + ' is family "' + font.family + '", not ' + FAMILY + '.');
    if (!(font.postScriptName in wanted)) fail(entry.name + ' is an unexpected face ' + font.postScriptName + '.');
    if (font.documentEmbeddingFlags & (0x0002 | 0x0004)) fail(font.postScriptName + ' has restricted embedding flags.');
    if (!/Microsoft Corporation/.test(font.copyright || '')) fail(font.postScriptName + ' lacks the Microsoft copyright notice.');
    const digest = sha256(entry.data);
    const filePath = 'assets/fonts/microsoft-selawik/selawik/' + digest.slice(0, 12) + '.ttf';
    files.push({
      path: filePath,
      format: 'ttf',
      sha256: digest,
      face: {
        id: 'microsoft-selawik-selawik-' + digest.slice(0, 12),
        style: 'normal',
        weight: wanted[font.postScriptName],
        italic: false,
        oblique: false,
        axes: []
      }
    });
    data.push({ path: filePath, bytes: entry.data, scripts: font.scripts });
  }
  const names = files.map(file => file.face.weight);
  if (files.length !== Object.keys(wanted).length || new Set(names).size !== files.length) {
    fail('the release did not hold exactly one file for each of the ' + Object.keys(wanted).length + ' Selawik faces.');
  }
  files.sort((a, b) => a.face.weight - b.face.weight);
  const scripts = [...new Set(data.flatMap(item => item.scripts))].sort();
  const record = {
    id: 'microsoft-selawik-selawik',
    family: FAMILY,
    version: 'microsoft-selawik-' + manifest.source.releaseTag,
    source: {
      name: 'Microsoft Selawik official release ' + manifest.source.releaseTag,
      url: manifest.release.assetUrl,
      retrievedAt: manifest.source.retrievedAt
    },
    license: {
      spdxId: 'OFL-1.1',
      textFile: manifest.source.licenseTextFile,
      licenseUrl: manifest.source.repository + '/blob/' + manifest.source.revision + '/' + manifest.source.licensePath,
      copyright,
      author: 'Microsoft Corporation; see the retained licence for the full notice.',
      redistributionAllowed: true,
      embeddingAllowed: true,
      modificationAllowed: true,
      reservedFontName: true
    },
    styles: ['normal'],
    scripts,
    files,
    category: 'Sans Serif',
    collections: makeCollections(FAMILY, 'Sans Serif', [], scripts)
  };
  return { record, data };
}

function pinnedRevision(sourceRoot) {
  return execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const archivePath = process.argv[2];
  if (!archivePath) fail('give the path to the downloaded Selawik_Release.zip.');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'microsoft-selawik.json'), 'utf8'));
  const sourceRoot = path.join(ROOT, 'vendor', 'microsoft-selawik');
  if (pinnedRevision(sourceRoot) !== manifest.source.revision) fail('vendor/microsoft-selawik is not at the pinned revision.');
  const licenceText = fs.readFileSync(path.join(sourceRoot, manifest.source.licensePath), 'utf8');
  const { record, data } = selawikRecord({ archive: fs.readFileSync(archivePath), licenceText, manifest });
  for (const item of data) {
    const destination = path.join(ROOT, item.path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, item.bytes);
  }
  const licenceDestination = path.join(ROOT, manifest.source.licenseTextFile);
  fs.mkdirSync(path.dirname(licenceDestination), { recursive: true });
  fs.writeFileSync(licenceDestination, licenceText);
  const cataloguePath = path.join(ROOT, 'catalogue', 'fonts.json');
  const catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8'));
  catalogue.fonts = catalogue.fonts.filter(item => item.family !== FAMILY).concat(record);
  fs.writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + '\n');
  // Read back from the written files, so the details describe exactly what ships.
  const detailsPath = path.join(ROOT, 'catalogue', 'font-details.json');
  fs.writeFileSync(detailsPath, JSON.stringify(createFontFaceDetails({ rootDir: ROOT }), null, 2) + '\n');
  console.log('Bundled ' + FAMILY + ': ' + record.files.length + ' files.');
}
