#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { inspectFontBinary } from './import-google-fonts.mjs';
import { verifyCatalogue } from './verify-font-catalogue.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DETAILS_PATH = 'catalogue/font-details.json';

function fail(message) {
  throw new Error('Brightdesk font-face details: ' + message);
}

function readJson(filePath, label) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    fail('cannot read ' + label + ': ' + error.message);
  }
}

function containedRegularFile(rootDir, relativePath, prefix, label) {
  if (typeof relativePath !== 'string' ||
      !relativePath.startsWith(prefix + '/') ||
      relativePath.startsWith('/') ||
      relativePath.includes('\\') ||
      relativePath.split('/').some(part => !part || part === '.' || part === '..')) {
    fail(label + ' must use a safe path beneath ' + prefix + '/.');
  }
  const root = fs.realpathSync(rootDir);
  const resolved = path.resolve(root, ...relativePath.split('/'));
  const relative = path.relative(root, resolved);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    fail(label + ' resolves outside the repository root.');
  }
  let info;
  try { info = fs.lstatSync(resolved); } catch { fail(label + ' is missing: ' + relativePath); }
  if (info.isSymbolicLink() || !info.isFile()) fail(label + ' must be a regular, non-symlink file: ' + relativePath);
  const real = fs.realpathSync(resolved);
  const realRelative = path.relative(root, real);
  if (realRelative === '..' || realRelative.startsWith('..' + path.sep) || path.isAbsolute(realRelative)) {
    fail(label + ' resolves outside the repository root.');
  }
  return resolved;
}

function reservedFontNamesFromLicenseText(value) {
  const normalized = value.replace(/\r\n?/g, '\n');
  const preamble = normalized.split(/SIL OPEN FONT LICENSE(?:,?\s+Version\s+|\s+v)\s*1\.1/i)[0] || '';
  const names = [];
  for (const line of preamble.replace(/\bwith[ \t]*\n[ \t]*(?=Reserved Font Name)/gi, 'with ').split('\n')) {
    const match = /with\s+Reserved Font Names?\s*(.*)$/i.exec(line);
    if (!match) continue;
    const suffix = match[1].trim();
    const quoted = [...suffix.matchAll(/["“‘']([^"”’']+)["”’']/g)]
      .map(item => item[1].trim())
      .filter(Boolean);
    if (quoted.length) names.push(...quoted);
    else {
      const plain = suffix.replace(/[.]\s*$/, '').trim();
      if (plain) names.push(plain);
    }
  }
  return [...new Set(names)];
}

// Older static fonts store Thin and ExtraLight as 250 and 275, because old
// versions of Windows drew smaller numbers as bold.
const LEGACY_STATIC_WEIGHTS = new Map([[250, 100], [275, 200]]);

export function sameWeight(inspected, face) {
  return inspected.weight === face.weight ||
    (inspected.axes.length === 0 && LEGACY_STATIC_WEIGHTS.get(inspected.weight) === face.weight);
}

function sameAxes(actual, expected) {
  const normalize = axes => axes.map(axis => ({
    tag: axis.tag,
    min: axis.min,
    default: axis.default,
    max: axis.max
  })).sort((left, right) => left.tag.localeCompare(right.tag));
  return JSON.stringify(normalize(actual)) === JSON.stringify(normalize(expected));
}

export function createFontFaceDetails({ rootDir = ROOT } = {}) {
  const root = path.resolve(rootDir);
  const cataloguePath = containedRegularFile(root, 'catalogue/fonts.json', 'catalogue', 'font catalogue');
  const catalogue = readJson(cataloguePath, 'catalogue/fonts.json');
  if (!catalogue || catalogue.schemaVersion !== 1 || !Array.isArray(catalogue.fonts)) {
    fail('catalogue/fonts.json must use schemaVersion 1 and a fonts array.');
  }

  const families = catalogue.fonts.map((font, familyIndex) => {
    if (!font || typeof font !== 'object' || !Array.isArray(font.files) || font.files.length === 0) {
      fail('catalogue family ' + familyIndex + ' has no registered font files.');
    }
    const licencePath = containedRegularFile(root, font.license?.textFile, 'licenses', font.family + ' licence');
    const reservedFontNames = reservedFontNamesFromLicenseText(fs.readFileSync(licencePath, 'utf8'));
    const files = font.files.map((file, fileIndex) => {
      const label = font.family + '.files[' + fileIndex + ']';
      const filePath = containedRegularFile(root, file.path, 'assets/fonts', label);
      const bytes = fs.readFileSync(filePath);
      const digest = createHash('sha256').update(bytes).digest('hex');
      if (digest !== file.sha256) fail(label + ' SHA-256 does not match catalogue/fonts.json.');
      const inspected = inspectFontBinary(bytes);
      if (inspected.family !== font.family) {
        fail(label + ' internal family name does not match the catalogue family.');
      }
      if (!inspected.fullName || !inspected.postScriptName) {
        fail(label + ' is missing an OpenType full name or PostScript name.');
      }
      if (inspected.style !== file.face.style || !sameWeight(inspected, file.face) ||
          !sameAxes(inspected.axes, file.face.axes)) {
        fail(label + ' inspected style, weight or variable axes do not match catalogue face metadata.');
      }
      if (!Array.isArray(font.scripts) || font.scripts.length === 0 || font.scripts.some(script => typeof script !== 'string' || !script.trim())) {
        fail(font.family + ' must have verified family-level script coverage in catalogue/fonts.json.');
      }
      return {
        path: file.path,
        fullName: inspected.fullName,
        postScriptName: inspected.postScriptName,
        scripts: font.scripts
      };
    });

    if (Boolean(reservedFontNames.length) !== Boolean(font.license?.reservedFontName)) {
      fail(font.family + ' Reserved Font Name metadata does not match the full licence text.');
    }
    return {
      id: font.id,
      family: font.family,
      ...(font.category ? { category: font.category } : {}),
      ...(font.collections ? { collections: [...font.collections] } : {}),
      reservedFontNames,
      files
    };
  });

  return { schemaVersion: 1, families };
}

function main(args) {
  let outputPath = path.join(ROOT, DETAILS_PATH);
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--output') outputPath = path.resolve(args[++index] || '');
    else fail('unknown argument ' + args[index]);
  }
  const details = createFontFaceDetails({ rootDir: ROOT });
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(details, null, 2) + '\n');
  const verification = verifyCatalogue({ rootDir: ROOT });
  console.log('Brightdesk font-face details generated and verified: ' +
    verification.fontCount + ' families, ' + verification.fileCount + ' font files.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
