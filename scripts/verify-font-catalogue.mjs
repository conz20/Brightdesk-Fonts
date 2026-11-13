#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, '..');
const FONT_FORMATS = new Set(['ttf', 'otf', 'ttc', 'woff', 'woff2']);
const FONT_EXTENSIONS = new Set(['.ttf', '.otf', '.ttc', '.woff', '.woff2']);
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;

function fail(message) {
  throw new Error(`Font catalogue: ${message}`);
}

function requireObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be an object.`);
}

function requireKeys(value, allowed, required, label) {
  for (const key of required) if (!Object.hasOwn(value, key)) fail(`${label}.${key} is required.`);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`${label} contains an unsupported property: ${key}.`);
}

function requireText(value, label) {
  if (typeof value !== 'string' || value.trim().length === 0) fail(`${label} must be a non-empty string.`);
  if (value.trim() !== value) fail(`${label} must not contain leading or trailing whitespace.`);
  return value;
}

function requireBoolean(value, label) {
  if (typeof value !== 'boolean') fail(`${label} must be true or false.`);
}

function requireHttps(value, label) {
  const raw = requireText(value, label);
  if (!raw.startsWith('https://')) fail(`${label} must use the lowercase https:// scheme.`);
  let url;
  try { url = new URL(raw); } catch { fail(`${label} must be a valid HTTPS URL.`); }
  if (url.protocol !== 'https:' || url.username || url.password) fail(`${label} must be a valid HTTPS URL without embedded credentials.`);
}

const FONT_FACE_STYLES = new Set(['normal', 'italic', 'oblique']);

function validateFace(face, label, seenFaceIds) {
  requireObject(face, `${label}.face`);
  requireKeys(face, ['id', 'style', 'weight', 'italic', 'oblique', 'axes'], ['id', 'style', 'weight', 'italic', 'oblique', 'axes'], `${label}.face`);

  const faceId = requireText(face.id, `${label}.face.id`);
  if (!ID_PATTERN.test(faceId)) fail(`${label}.face.id must use lowercase letters, numbers and single hyphens.`);
  if (seenFaceIds.has(faceId)) fail(`duplicate face ID within font family: ${faceId}`);
  seenFaceIds.add(faceId);

  const style = requireText(face.style, `${label}.face.style`);
  if (!FONT_FACE_STYLES.has(style)) fail(`${label}.face.style must be normal, italic or oblique.`);
  if (!Number.isInteger(face.weight) || face.weight < 1 || face.weight > 1000) {
    fail(`${label}.face.weight must be an integer from 1 to 1000.`);
  }
  requireBoolean(face.italic, `${label}.face.italic`);
  requireBoolean(face.oblique, `${label}.face.oblique`);

  const flagsMatchStyle =
    (style === 'normal' && face.italic === false && face.oblique === false) ||
    (style === 'italic' && face.italic === true && face.oblique === false) ||
    (style === 'oblique' && face.italic === false && face.oblique === true);
  if (!flagsMatchStyle) fail(`${label}.face has contradictory style flags.`);

  if (!Array.isArray(face.axes)) fail(`${label}.face.axes must be an array.`);
  const seenTags = new Set();
  for (const [axisIndex, axis] of face.axes.entries()) {
    const axisLabel = `${label}.face.axes[${axisIndex}]`;
    requireObject(axis, axisLabel);
    requireKeys(axis, ['tag', 'min', 'default', 'max'], ['tag', 'min', 'default', 'max'], axisLabel);
    const tag = requireText(axis.tag, `${axisLabel}.tag`);
    if (!/^[A-Za-z0-9]{4}$/.test(tag)) fail(`${axisLabel}.tag must be a four-character OpenType axis tag.`);
    if (seenTags.has(tag)) fail(`${label}.face.axes contains duplicate axis tag: ${tag}.`);
    seenTags.add(tag);
    if (![axis.min, axis.default, axis.max].every(value => typeof value === 'number' && Number.isFinite(value)) ||
        axis.min > axis.default || axis.default > axis.max) {
      fail(`${axisLabel} must use finite numbers satisfying min <= default <= max.`);
    }
    if (tag === 'wght' && axis.default !== face.weight) {
      fail(`${label}.wght axis default must match the face weight.`);
    }
  }
}

function resolveContainedDirectory(rootDir, relativePath, label) {
  let resolvedRoot;
  try { resolvedRoot = fs.realpathSync(path.resolve(rootDir)); }
  catch { fail(`${label} root directory is missing.`); }

  const segments = relativePath.split('/');
  if (segments.some(segment => segment.length === 0 || segment === '.' || segment === '..')) {
    fail(`${label} contains an unsafe directory path.`);
  }

  let currentPath = resolvedRoot;
  for (const segment of segments) {
    currentPath = path.join(currentPath, segment);
    let stat;
    try { stat = fs.lstatSync(currentPath); }
    catch { fail(`${label} directory is missing: ${relativePath}`); }
    if (stat.isSymbolicLink()) {
      fail(`${label} must not pass through symbolic links: ${relativePath}`);
    }
    if (!stat.isDirectory()) {
      fail(`${label} must be a regular, non-symlink directory: ${relativePath}`);
    }
  }

  const realPath = fs.realpathSync(currentPath);
  const relativeRealPath = path.relative(resolvedRoot, realPath);
  if (relativeRealPath === '..' ||
      relativeRealPath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativeRealPath)) {
    fail(`${label} resolves outside the repository root.`);
  }
  return currentPath;
}

function resolveContainedFile(rootDir, relativePath, requiredPrefix, label) {
  const raw = requireText(relativePath, label);
  if (raw.includes('\\') || path.posix.isAbsolute(raw) || raw.split('/').includes('..')) {
    fail(`${label} must stay inside ${requiredPrefix}.`);
  }
  if (!raw.startsWith(`${requiredPrefix}/`)) fail(`${label} must stay inside ${requiredPrefix}.`);

  const resolvedRoot = fs.realpathSync(path.resolve(rootDir));
  const prefixPath = resolveContainedDirectory(resolvedRoot, requiredPrefix, label);
  const allowedRoot = prefixPath + path.sep;
  const resolved = path.resolve(resolvedRoot, ...raw.split('/'));
  if (!resolved.startsWith(allowedRoot)) fail(`${label} must stay inside ${requiredPrefix}.`);

  const segments = raw.slice(`${requiredPrefix}/`.length).split('/');
  if (segments.some(segment => segment.length === 0 || segment === '.')) {
    fail(`${label} contains an empty or dot path segment.`);
  }

  const reservedDeviceNames = new Set([
    'CON', 'PRN', 'AUX', 'NUL', 'CONIN
  for (const [index, segment] of segments.entries()) {
    currentPath = path.join(currentPath, segment);
    let stat;
    try { stat = fs.lstatSync(currentPath); } catch { fail(`${label} is missing: ${raw}`); }
    if (stat.isSymbolicLink()) fail(`${label} must not pass through symbolic links: ${raw}`);
    const isLast = index === segments.length - 1;
    if (isLast && !stat.isFile()) fail(`${label} must be a regular file: ${raw}`);
    if (!isLast && !stat.isDirectory()) fail(`${label} contains a non-directory path segment: ${raw}`);
  }

  // macOS may expose /var as an alias for /private/var. Compare both
  // paths after realpath resolution instead of comparing a real path
  // with the unresolved lexical path.
  const realAllowedRoot = fs.realpathSync(prefixPath);
  const realPath = fs.realpathSync(resolved);
  const relativeRealPath = path.relative(realAllowedRoot, realPath);
  if (relativeRealPath === '..' ||
      relativeRealPath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativeRealPath)) {
    fail(`${label} resolves outside ${requiredPrefix}.`);
  }
  return resolved;
}

function walkFontFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const results = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) fail(`font asset directory contains a symbolic link: ${fullPath}`);
    if (entry.isDirectory()) results.push(...walkFontFiles(fullPath));
    else if (entry.isFile() && FONT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) results.push(fullPath);
    else if (entry.isFile() && entry.name !== '.gitkeep') fail(`unsupported or untracked file in assets/fonts: ${entry.name}`);
    else if (!entry.isFile()) fail(`unsupported filesystem entry in assets/fonts: ${entry.name}`);
  }
  return results;
}

function validateFont(font, index, rootDir, seenIds, seenFamilies, registeredFiles) {
  const label = `fonts[${index}]`;
  requireObject(font, label);
  requireKeys(font, ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], label);
  const id = requireText(font.id, `${label}.id`);
  if (!ID_PATTERN.test(id)) fail(`${label}.id must use lowercase letters, numbers and single hyphens.`);
  if (seenIds.has(id)) fail(`duplicate font ID: ${id}`);
  seenIds.add(id);

  const family = requireText(font.family, `${label}.family`);
  const familyKey = family.toLocaleLowerCase('en-AU');
  if (seenFamilies.has(familyKey)) fail(`duplicate font family: ${family}`);
  seenFamilies.add(familyKey);
  const version = requireText(font.version, `${label}.version`);
  if (!/^[A-Za-z0-9][A-Za-z0-9.+_-]{0,63}$/.test(version)) fail(`${label}.version has an invalid format.`);

  const seenFaceIds = new Set();
  requireObject(font.source, `${label}.source`);
  requireKeys(font.source, ['name', 'url', 'retrievedAt'], ['name', 'url', 'retrievedAt'], `${label}.source`);
  requireText(font.source.name, `${label}.source.name`);
  requireHttps(font.source.url, `${label}.source.url`);
  const retrievedAt = requireText(font.source.retrievedAt, `${label}.source.retrievedAt`);
  const parsedDate = new Date(`${retrievedAt}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(retrievedAt) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== retrievedAt) {
    fail(`${label}.source.retrievedAt must be a valid YYYY-MM-DD date.`);
  }

  requireObject(font.license, `${label}.license`);
  requireKeys(font.license, ['spdxId', 'textFile', 'licenseUrl', 'copyright', 'author', 'redistributionAllowed', 'embeddingAllowed', 'modificationAllowed', 'reservedFontName'], ['spdxId', 'textFile', 'licenseUrl', 'copyright', 'author', 'redistributionAllowed', 'embeddingAllowed', 'modificationAllowed', 'reservedFontName'], `${label}.license`);
  const spdxId = requireText(font.license.spdxId, `${label}.license.spdxId`);
  if (!/^[A-Za-z0-9][A-Za-z0-9.+-]*$/.test(spdxId)) fail(`${label}.license.spdxId has an invalid format.`);
  requireHttps(font.license.licenseUrl, `${label}.license.licenseUrl`);
  requireText(font.license.copyright, `${label}.license.copyright`);
  requireText(font.license.author, `${label}.license.author`);
  requireBoolean(font.license.redistributionAllowed, `${label}.license.redistributionAllowed`);
  requireBoolean(font.license.embeddingAllowed, `${label}.license.embeddingAllowed`);
  requireBoolean(font.license.modificationAllowed, `${label}.license.modificationAllowed`);
  requireBoolean(font.license.reservedFontName, `${label}.license.reservedFontName`);
  if (!String(font.license.textFile || '').toLowerCase().endsWith('.txt')) fail(`${label}.license.textFile must reference a plain-text .txt file.`);
  const licenceText = resolveContainedFile(rootDir, font.license.textFile, 'licenses', `${label}.license.textFile`);
  if (fs.statSync(licenceText).size === 0) fail(`${label}.license.textFile must not be empty.`);

  if (!Array.isArray(font.styles) || font.styles.length === 0 || font.styles.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.styles must be a non-empty array of style names.`);
  }
  if (new Set(font.styles.map(value => value.toLowerCase())).size !== font.styles.length) fail(`${label}.styles contains duplicate values.`);
  if (!Array.isArray(font.scripts) || font.scripts.length === 0 || font.scripts.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.scripts must be a non-empty array of script names.`);
  }
  if (new Set(font.scripts.map(value => value.toLowerCase())).size !== font.scripts.length) fail(`${label}.scripts contains duplicate values.`);
  if (!Array.isArray(font.files)) fail(`${label}.files must be an array.`);
  if (font.files.length > 0 && font.license.redistributionAllowed !== true) {
    fail(`${label} has bundled files but redistribution must be explicitly approved.`);
  }
  if (font.files.length > 0 && font.license.embeddingAllowed !== true) {
    fail(`${label} has bundled files but embedding must be explicitly approved.`);
  }

  for (const [fileIndex, file] of font.files.entries()) {
    const fileLabel = `${label}.files[${fileIndex}]`;
    requireObject(file, fileLabel);
    if (!Object.hasOwn(file, 'face')) fail(`${fileLabel}.face metadata is required for Type Preview.`);
    requireKeys(file, ['path', 'format', 'sha256', 'face'], ['path', 'format', 'sha256', 'face'], fileLabel);
    validateFace(file.face, fileLabel, seenFaceIds);
    const assetPath = requireText(file.path, `${fileLabel}.path`);
    const extension = path.extname(assetPath).slice(1).toLowerCase();
    if (!FONT_FORMATS.has(extension) || extension !== String(file.format).toLowerCase()) {
      fail(`${fileLabel}.format must match a supported font-file extension.`);
    }
    if (!SHA256_PATTERN.test(String(file.sha256 || ''))) fail(`${fileLabel}.sha256 must be a 64-character lowercase SHA-256 digest.`);
    const asset = resolveContainedFile(rootDir, assetPath, 'assets/fonts', `${fileLabel}.path`);
    const digest = createHash('sha256').update(fs.readFileSync(asset)).digest('hex');
    if (digest !== file.sha256) fail(`${fileLabel}.sha256 does not match the file contents.`);
    if (registeredFiles.has(asset)) fail(`font asset is registered more than once: ${assetPath}`);
    registeredFiles.add(asset);
  }
}

export function verifyCatalogue({ rootDir = DEFAULT_ROOT } = {}) {
  const absoluteRoot = path.resolve(rootDir);
  const cataloguePath = path.join(absoluteRoot, 'catalogue', 'fonts.json');
  let catalogue;
  try { catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8')); }
  catch (error) { fail(`cannot read catalogue/fonts.json: ${error.message}`); }

  requireObject(catalogue, 'catalogue');
  requireKeys(catalogue, ['schemaVersion', 'fonts'], ['schemaVersion', 'fonts'], 'catalogue');
  if (catalogue.schemaVersion !== 1) fail('schemaVersion must be 1.');
  if (!Array.isArray(catalogue.fonts)) fail('fonts must be an array.');

  const seenIds = new Set();
  const seenFamilies = new Set();
  const registeredFiles = new Set();
  catalogue.fonts.forEach((font, index) => validateFont(font, index, absoluteRoot, seenIds, seenFamilies, registeredFiles));

  const fontDirectory = resolveContainedDirectory(absoluteRoot, 'assets/fonts', 'font asset directory');
  const actualFiles = walkFontFiles(fontDirectory);
  for (const file of actualFiles) {
    if (!registeredFiles.has(file)) fail(`unregistered font asset: ${path.relative(absoluteRoot, file).split(path.sep).join('/')}`);
  }
  if (registeredFiles.size !== actualFiles.length) fail('one or more catalogue font files are missing from assets/fonts.');

  return { fontCount: catalogue.fonts.length, fileCount: registeredFiles.size };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = verifyCatalogue();
    console.log(`Font catalogue verified: ${result.fontCount} font family/families, ${result.fileCount} redistributable font file(s).`);
    if (result.fontCount === 0) console.log('No font files are bundled. Add one only after its exact licence and redistribution rights have been verified.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
, 'CONOUT
  for (const [index, segment] of segments.entries()) {
    currentPath = path.join(currentPath, segment);
    let stat;
    try { stat = fs.lstatSync(currentPath); } catch { fail(`${label} is missing: ${raw}`); }
    if (stat.isSymbolicLink()) fail(`${label} must not pass through symbolic links: ${raw}`);
    const isLast = index === segments.length - 1;
    if (isLast && !stat.isFile()) fail(`${label} must be a regular file: ${raw}`);
    if (!isLast && !stat.isDirectory()) fail(`${label} contains a non-directory path segment: ${raw}`);
  }

  // macOS may expose /var as an alias for /private/var. Compare both
  // paths after realpath resolution instead of comparing a real path
  // with the unresolved lexical path.
  const realAllowedRoot = fs.realpathSync(prefixPath);
  const realPath = fs.realpathSync(resolved);
  const relativeRealPath = path.relative(realAllowedRoot, realPath);
  if (relativeRealPath === '..' ||
      relativeRealPath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativeRealPath)) {
    fail(`${label} resolves outside ${requiredPrefix}.`);
  }
  return resolved;
}

function walkFontFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const results = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) fail(`font asset directory contains a symbolic link: ${fullPath}`);
    if (entry.isDirectory()) results.push(...walkFontFiles(fullPath));
    else if (entry.isFile() && FONT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) results.push(fullPath);
    else if (entry.isFile() && entry.name !== '.gitkeep') fail(`unsupported or untracked file in assets/fonts: ${entry.name}`);
    else if (!entry.isFile()) fail(`unsupported filesystem entry in assets/fonts: ${entry.name}`);
  }
  return results;
}

function validateFont(font, index, rootDir, seenIds, seenFamilies, registeredFiles) {
  const label = `fonts[${index}]`;
  requireObject(font, label);
  requireKeys(font, ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], label);
  const id = requireText(font.id, `${label}.id`);
  if (!ID_PATTERN.test(id)) fail(`${label}.id must use lowercase letters, numbers and single hyphens.`);
  if (seenIds.has(id)) fail(`duplicate font ID: ${id}`);
  seenIds.add(id);

  const family = requireText(font.family, `${label}.family`);
  const familyKey = family.toLocaleLowerCase('en-AU');
  if (seenFamilies.has(familyKey)) fail(`duplicate font family: ${family}`);
  seenFamilies.add(familyKey);
  const version = requireText(font.version, `${label}.version`);
  if (!/^[A-Za-z0-9][A-Za-z0-9.+_-]{0,63}$/.test(version)) fail(`${label}.version has an invalid format.`);

  const seenFaceIds = new Set();
  requireObject(font.source, `${label}.source`);
  requireKeys(font.source, ['name', 'url', 'retrievedAt'], ['name', 'url', 'retrievedAt'], `${label}.source`);
  requireText(font.source.name, `${label}.source.name`);
  requireHttps(font.source.url, `${label}.source.url`);
  const retrievedAt = requireText(font.source.retrievedAt, `${label}.source.retrievedAt`);
  const parsedDate = new Date(`${retrievedAt}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(retrievedAt) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== retrievedAt) {
    fail(`${label}.source.retrievedAt must be a valid YYYY-MM-DD date.`);
  }

  requireObject(font.license, `${label}.license`);
  requireKeys(font.license, ['spdxId', 'textFile', 'licenseUrl', 'copyright', 'author', 'redistributionAllowed', 'embeddingAllowed', 'modificationAllowed', 'reservedFontName'], ['spdxId', 'textFile', 'licenseUrl', 'copyright', 'author', 'redistributionAllowed', 'embeddingAllowed', 'modificationAllowed', 'reservedFontName'], `${label}.license`);
  const spdxId = requireText(font.license.spdxId, `${label}.license.spdxId`);
  if (!/^[A-Za-z0-9][A-Za-z0-9.+-]*$/.test(spdxId)) fail(`${label}.license.spdxId has an invalid format.`);
  requireHttps(font.license.licenseUrl, `${label}.license.licenseUrl`);
  requireText(font.license.copyright, `${label}.license.copyright`);
  requireText(font.license.author, `${label}.license.author`);
  requireBoolean(font.license.redistributionAllowed, `${label}.license.redistributionAllowed`);
  requireBoolean(font.license.embeddingAllowed, `${label}.license.embeddingAllowed`);
  requireBoolean(font.license.modificationAllowed, `${label}.license.modificationAllowed`);
  requireBoolean(font.license.reservedFontName, `${label}.license.reservedFontName`);
  if (!String(font.license.textFile || '').toLowerCase().endsWith('.txt')) fail(`${label}.license.textFile must reference a plain-text .txt file.`);
  const licenceText = resolveContainedFile(rootDir, font.license.textFile, 'licenses', `${label}.license.textFile`);
  if (fs.statSync(licenceText).size === 0) fail(`${label}.license.textFile must not be empty.`);

  if (!Array.isArray(font.styles) || font.styles.length === 0 || font.styles.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.styles must be a non-empty array of style names.`);
  }
  if (new Set(font.styles.map(value => value.toLowerCase())).size !== font.styles.length) fail(`${label}.styles contains duplicate values.`);
  if (!Array.isArray(font.scripts) || font.scripts.length === 0 || font.scripts.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.scripts must be a non-empty array of script names.`);
  }
  if (new Set(font.scripts.map(value => value.toLowerCase())).size !== font.scripts.length) fail(`${label}.scripts contains duplicate values.`);
  if (!Array.isArray(font.files)) fail(`${label}.files must be an array.`);
  if (font.files.length > 0 && font.license.redistributionAllowed !== true) {
    fail(`${label} has bundled files but redistribution must be explicitly approved.`);
  }
  if (font.files.length > 0 && font.license.embeddingAllowed !== true) {
    fail(`${label} has bundled files but embedding must be explicitly approved.`);
  }

  for (const [fileIndex, file] of font.files.entries()) {
    const fileLabel = `${label}.files[${fileIndex}]`;
    requireObject(file, fileLabel);
    if (!Object.hasOwn(file, 'face')) fail(`${fileLabel}.face metadata is required for Type Preview.`);
    requireKeys(file, ['path', 'format', 'sha256', 'face'], ['path', 'format', 'sha256', 'face'], fileLabel);
    validateFace(file.face, fileLabel, seenFaceIds);
    const assetPath = requireText(file.path, `${fileLabel}.path`);
    const extension = path.extname(assetPath).slice(1).toLowerCase();
    if (!FONT_FORMATS.has(extension) || extension !== String(file.format).toLowerCase()) {
      fail(`${fileLabel}.format must match a supported font-file extension.`);
    }
    if (!SHA256_PATTERN.test(String(file.sha256 || ''))) fail(`${fileLabel}.sha256 must be a 64-character lowercase SHA-256 digest.`);
    const asset = resolveContainedFile(rootDir, assetPath, 'assets/fonts', `${fileLabel}.path`);
    const digest = createHash('sha256').update(fs.readFileSync(asset)).digest('hex');
    if (digest !== file.sha256) fail(`${fileLabel}.sha256 does not match the file contents.`);
    if (registeredFiles.has(asset)) fail(`font asset is registered more than once: ${assetPath}`);
    registeredFiles.add(asset);
  }
}

export function verifyCatalogue({ rootDir = DEFAULT_ROOT } = {}) {
  const absoluteRoot = path.resolve(rootDir);
  const cataloguePath = path.join(absoluteRoot, 'catalogue', 'fonts.json');
  let catalogue;
  try { catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8')); }
  catch (error) { fail(`cannot read catalogue/fonts.json: ${error.message}`); }

  requireObject(catalogue, 'catalogue');
  requireKeys(catalogue, ['schemaVersion', 'fonts'], ['schemaVersion', 'fonts'], 'catalogue');
  if (catalogue.schemaVersion !== 1) fail('schemaVersion must be 1.');
  if (!Array.isArray(catalogue.fonts)) fail('fonts must be an array.');

  const seenIds = new Set();
  const seenFamilies = new Set();
  const registeredFiles = new Set();
  catalogue.fonts.forEach((font, index) => validateFont(font, index, absoluteRoot, seenIds, seenFamilies, registeredFiles));

  const fontDirectory = resolveContainedDirectory(absoluteRoot, 'assets/fonts', 'font asset directory');
  const actualFiles = walkFontFiles(fontDirectory);
  for (const file of actualFiles) {
    if (!registeredFiles.has(file)) fail(`unregistered font asset: ${path.relative(absoluteRoot, file).split(path.sep).join('/')}`);
  }
  if (registeredFiles.size !== actualFiles.length) fail('one or more catalogue font files are missing from assets/fonts.');

  return { fontCount: catalogue.fonts.length, fileCount: registeredFiles.size };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = verifyCatalogue();
    console.log(`Font catalogue verified: ${result.fontCount} font family/families, ${result.fileCount} redistributable font file(s).`);
    if (result.fontCount === 0) console.log('No font files are bundled. Add one only after its exact licence and redistribution rights have been verified.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
, 'CLOCK
  for (const [index, segment] of segments.entries()) {
    currentPath = path.join(currentPath, segment);
    let stat;
    try { stat = fs.lstatSync(currentPath); } catch { fail(`${label} is missing: ${raw}`); }
    if (stat.isSymbolicLink()) fail(`${label} must not pass through symbolic links: ${raw}`);
    const isLast = index === segments.length - 1;
    if (isLast && !stat.isFile()) fail(`${label} must be a regular file: ${raw}`);
    if (!isLast && !stat.isDirectory()) fail(`${label} contains a non-directory path segment: ${raw}`);
  }

  // macOS may expose /var as an alias for /private/var. Compare both
  // paths after realpath resolution instead of comparing a real path
  // with the unresolved lexical path.
  const realAllowedRoot = fs.realpathSync(prefixPath);
  const realPath = fs.realpathSync(resolved);
  const relativeRealPath = path.relative(realAllowedRoot, realPath);
  if (relativeRealPath === '..' ||
      relativeRealPath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativeRealPath)) {
    fail(`${label} resolves outside ${requiredPrefix}.`);
  }
  return resolved;
}

function walkFontFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const results = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) fail(`font asset directory contains a symbolic link: ${fullPath}`);
    if (entry.isDirectory()) results.push(...walkFontFiles(fullPath));
    else if (entry.isFile() && FONT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) results.push(fullPath);
    else if (entry.isFile() && entry.name !== '.gitkeep') fail(`unsupported or untracked file in assets/fonts: ${entry.name}`);
    else if (!entry.isFile()) fail(`unsupported filesystem entry in assets/fonts: ${entry.name}`);
  }
  return results;
}

function validateFont(font, index, rootDir, seenIds, seenFamilies, registeredFiles) {
  const label = `fonts[${index}]`;
  requireObject(font, label);
  requireKeys(font, ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], label);
  const id = requireText(font.id, `${label}.id`);
  if (!ID_PATTERN.test(id)) fail(`${label}.id must use lowercase letters, numbers and single hyphens.`);
  if (seenIds.has(id)) fail(`duplicate font ID: ${id}`);
  seenIds.add(id);

  const family = requireText(font.family, `${label}.family`);
  const familyKey = family.toLocaleLowerCase('en-AU');
  if (seenFamilies.has(familyKey)) fail(`duplicate font family: ${family}`);
  seenFamilies.add(familyKey);
  const version = requireText(font.version, `${label}.version`);
  if (!/^[A-Za-z0-9][A-Za-z0-9.+_-]{0,63}$/.test(version)) fail(`${label}.version has an invalid format.`);

  const seenFaceIds = new Set();
  requireObject(font.source, `${label}.source`);
  requireKeys(font.source, ['name', 'url', 'retrievedAt'], ['name', 'url', 'retrievedAt'], `${label}.source`);
  requireText(font.source.name, `${label}.source.name`);
  requireHttps(font.source.url, `${label}.source.url`);
  const retrievedAt = requireText(font.source.retrievedAt, `${label}.source.retrievedAt`);
  const parsedDate = new Date(`${retrievedAt}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(retrievedAt) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== retrievedAt) {
    fail(`${label}.source.retrievedAt must be a valid YYYY-MM-DD date.`);
  }

  requireObject(font.license, `${label}.license`);
  requireKeys(font.license, ['spdxId', 'textFile', 'licenseUrl', 'copyright', 'author', 'redistributionAllowed', 'embeddingAllowed', 'modificationAllowed', 'reservedFontName'], ['spdxId', 'textFile', 'licenseUrl', 'copyright', 'author', 'redistributionAllowed', 'embeddingAllowed', 'modificationAllowed', 'reservedFontName'], `${label}.license`);
  const spdxId = requireText(font.license.spdxId, `${label}.license.spdxId`);
  if (!/^[A-Za-z0-9][A-Za-z0-9.+-]*$/.test(spdxId)) fail(`${label}.license.spdxId has an invalid format.`);
  requireHttps(font.license.licenseUrl, `${label}.license.licenseUrl`);
  requireText(font.license.copyright, `${label}.license.copyright`);
  requireText(font.license.author, `${label}.license.author`);
  requireBoolean(font.license.redistributionAllowed, `${label}.license.redistributionAllowed`);
  requireBoolean(font.license.embeddingAllowed, `${label}.license.embeddingAllowed`);
  requireBoolean(font.license.modificationAllowed, `${label}.license.modificationAllowed`);
  requireBoolean(font.license.reservedFontName, `${label}.license.reservedFontName`);
  if (!String(font.license.textFile || '').toLowerCase().endsWith('.txt')) fail(`${label}.license.textFile must reference a plain-text .txt file.`);
  const licenceText = resolveContainedFile(rootDir, font.license.textFile, 'licenses', `${label}.license.textFile`);
  if (fs.statSync(licenceText).size === 0) fail(`${label}.license.textFile must not be empty.`);

  if (!Array.isArray(font.styles) || font.styles.length === 0 || font.styles.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.styles must be a non-empty array of style names.`);
  }
  if (new Set(font.styles.map(value => value.toLowerCase())).size !== font.styles.length) fail(`${label}.styles contains duplicate values.`);
  if (!Array.isArray(font.scripts) || font.scripts.length === 0 || font.scripts.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.scripts must be a non-empty array of script names.`);
  }
  if (new Set(font.scripts.map(value => value.toLowerCase())).size !== font.scripts.length) fail(`${label}.scripts contains duplicate values.`);
  if (!Array.isArray(font.files)) fail(`${label}.files must be an array.`);
  if (font.files.length > 0 && font.license.redistributionAllowed !== true) {
    fail(`${label} has bundled files but redistribution must be explicitly approved.`);
  }
  if (font.files.length > 0 && font.license.embeddingAllowed !== true) {
    fail(`${label} has bundled files but embedding must be explicitly approved.`);
  }

  for (const [fileIndex, file] of font.files.entries()) {
    const fileLabel = `${label}.files[${fileIndex}]`;
    requireObject(file, fileLabel);
    if (!Object.hasOwn(file, 'face')) fail(`${fileLabel}.face metadata is required for Type Preview.`);
    requireKeys(file, ['path', 'format', 'sha256', 'face'], ['path', 'format', 'sha256', 'face'], fileLabel);
    validateFace(file.face, fileLabel, seenFaceIds);
    const assetPath = requireText(file.path, `${fileLabel}.path`);
    const extension = path.extname(assetPath).slice(1).toLowerCase();
    if (!FONT_FORMATS.has(extension) || extension !== String(file.format).toLowerCase()) {
      fail(`${fileLabel}.format must match a supported font-file extension.`);
    }
    if (!SHA256_PATTERN.test(String(file.sha256 || ''))) fail(`${fileLabel}.sha256 must be a 64-character lowercase SHA-256 digest.`);
    const asset = resolveContainedFile(rootDir, assetPath, 'assets/fonts', `${fileLabel}.path`);
    const digest = createHash('sha256').update(fs.readFileSync(asset)).digest('hex');
    if (digest !== file.sha256) fail(`${fileLabel}.sha256 does not match the file contents.`);
    if (registeredFiles.has(asset)) fail(`font asset is registered more than once: ${assetPath}`);
    registeredFiles.add(asset);
  }
}

export function verifyCatalogue({ rootDir = DEFAULT_ROOT } = {}) {
  const absoluteRoot = path.resolve(rootDir);
  const cataloguePath = path.join(absoluteRoot, 'catalogue', 'fonts.json');
  let catalogue;
  try { catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8')); }
  catch (error) { fail(`cannot read catalogue/fonts.json: ${error.message}`); }

  requireObject(catalogue, 'catalogue');
  requireKeys(catalogue, ['schemaVersion', 'fonts'], ['schemaVersion', 'fonts'], 'catalogue');
  if (catalogue.schemaVersion !== 1) fail('schemaVersion must be 1.');
  if (!Array.isArray(catalogue.fonts)) fail('fonts must be an array.');

  const seenIds = new Set();
  const seenFamilies = new Set();
  const registeredFiles = new Set();
  catalogue.fonts.forEach((font, index) => validateFont(font, index, absoluteRoot, seenIds, seenFamilies, registeredFiles));

  const fontDirectory = resolveContainedDirectory(absoluteRoot, 'assets/fonts', 'font asset directory');
  const actualFiles = walkFontFiles(fontDirectory);
  for (const file of actualFiles) {
    if (!registeredFiles.has(file)) fail(`unregistered font asset: ${path.relative(absoluteRoot, file).split(path.sep).join('/')}`);
  }
  if (registeredFiles.size !== actualFiles.length) fail('one or more catalogue font files are missing from assets/fonts.');

  return { fontCount: catalogue.fonts.length, fileCount: registeredFiles.size };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = verifyCatalogue();
    console.log(`Font catalogue verified: ${result.fontCount} font family/families, ${result.fileCount} redistributable font file(s).`);
    if (result.fontCount === 0) console.log('No font files are bundled. Add one only after its exact licence and redistribution rights have been verified.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
,
    'COM¹', 'COM²', 'COM³', 'LPT¹', 'LPT²', 'LPT³'
  ]);
  const hasUnsafeSegment = segments.some(segment => {
    if (segment.endsWith('.') || segment.endsWith(' ')) return true;
    if ([...segment].some(character => {
      const code = character.codePointAt(0);
      return ['%', '?', '#', ':', '<', '>', '"', '|', '*'].includes(character)
        || character === String.fromCharCode(92) || code < 0x20 || code === 0x7f;
    })) return true;
    const stem = segment.split('.')[0].replace(/[ .]+$/g, '').toUpperCase();
    return reservedDeviceNames.has(stem) || /^(?:COM|LPT)[1-9]$/.test(stem);
  });
  if (hasUnsafeSegment) {
    fail(`${label} must use a portable local font asset path.`);
  }

  let currentPath = prefixPath;
  for (const [index, segment] of segments.entries()) {
    currentPath = path.join(currentPath, segment);
    let stat;
    try { stat = fs.lstatSync(currentPath); } catch { fail(`${label} is missing: ${raw}`); }
    if (stat.isSymbolicLink()) fail(`${label} must not pass through symbolic links: ${raw}`);
    const isLast = index === segments.length - 1;
    if (isLast && !stat.isFile()) fail(`${label} must be a regular file: ${raw}`);
    if (!isLast && !stat.isDirectory()) fail(`${label} contains a non-directory path segment: ${raw}`);
  }

  // macOS may expose /var as an alias for /private/var. Compare both
  // paths after realpath resolution instead of comparing a real path
  // with the unresolved lexical path.
  const realAllowedRoot = fs.realpathSync(prefixPath);
  const realPath = fs.realpathSync(resolved);
  const relativeRealPath = path.relative(realAllowedRoot, realPath);
  if (relativeRealPath === '..' ||
      relativeRealPath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativeRealPath)) {
    fail(`${label} resolves outside ${requiredPrefix}.`);
  }
  return resolved;
}

function walkFontFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const results = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) fail(`font asset directory contains a symbolic link: ${fullPath}`);
    if (entry.isDirectory()) results.push(...walkFontFiles(fullPath));
    else if (entry.isFile() && FONT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) results.push(fullPath);
    else if (entry.isFile() && entry.name !== '.gitkeep') fail(`unsupported or untracked file in assets/fonts: ${entry.name}`);
    else if (!entry.isFile()) fail(`unsupported filesystem entry in assets/fonts: ${entry.name}`);
  }
  return results;
}

function validateFont(font, index, rootDir, seenIds, seenFamilies, registeredFiles) {
  const label = `fonts[${index}]`;
  requireObject(font, label);
  requireKeys(font, ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], label);
  const id = requireText(font.id, `${label}.id`);
  if (!ID_PATTERN.test(id)) fail(`${label}.id must use lowercase letters, numbers and single hyphens.`);
  if (seenIds.has(id)) fail(`duplicate font ID: ${id}`);
  seenIds.add(id);

  const family = requireText(font.family, `${label}.family`);
  const familyKey = family.toLocaleLowerCase('en-AU');
  if (seenFamilies.has(familyKey)) fail(`duplicate font family: ${family}`);
  seenFamilies.add(familyKey);
  const version = requireText(font.version, `${label}.version`);
  if (!/^[A-Za-z0-9][A-Za-z0-9.+_-]{0,63}$/.test(version)) fail(`${label}.version has an invalid format.`);

  const seenFaceIds = new Set();
  requireObject(font.source, `${label}.source`);
  requireKeys(font.source, ['name', 'url', 'retrievedAt'], ['name', 'url', 'retrievedAt'], `${label}.source`);
  requireText(font.source.name, `${label}.source.name`);
  requireHttps(font.source.url, `${label}.source.url`);
  const retrievedAt = requireText(font.source.retrievedAt, `${label}.source.retrievedAt`);
  const parsedDate = new Date(`${retrievedAt}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(retrievedAt) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== retrievedAt) {
    fail(`${label}.source.retrievedAt must be a valid YYYY-MM-DD date.`);
  }

  requireObject(font.license, `${label}.license`);
  requireKeys(font.license, ['spdxId', 'textFile', 'licenseUrl', 'copyright', 'author', 'redistributionAllowed', 'embeddingAllowed', 'modificationAllowed', 'reservedFontName'], ['spdxId', 'textFile', 'licenseUrl', 'copyright', 'author', 'redistributionAllowed', 'embeddingAllowed', 'modificationAllowed', 'reservedFontName'], `${label}.license`);
  const spdxId = requireText(font.license.spdxId, `${label}.license.spdxId`);
  if (!/^[A-Za-z0-9][A-Za-z0-9.+-]*$/.test(spdxId)) fail(`${label}.license.spdxId has an invalid format.`);
  requireHttps(font.license.licenseUrl, `${label}.license.licenseUrl`);
  requireText(font.license.copyright, `${label}.license.copyright`);
  requireText(font.license.author, `${label}.license.author`);
  requireBoolean(font.license.redistributionAllowed, `${label}.license.redistributionAllowed`);
  requireBoolean(font.license.embeddingAllowed, `${label}.license.embeddingAllowed`);
  requireBoolean(font.license.modificationAllowed, `${label}.license.modificationAllowed`);
  requireBoolean(font.license.reservedFontName, `${label}.license.reservedFontName`);
  if (!String(font.license.textFile || '').toLowerCase().endsWith('.txt')) fail(`${label}.license.textFile must reference a plain-text .txt file.`);
  const licenceText = resolveContainedFile(rootDir, font.license.textFile, 'licenses', `${label}.license.textFile`);
  if (fs.statSync(licenceText).size === 0) fail(`${label}.license.textFile must not be empty.`);

  if (!Array.isArray(font.styles) || font.styles.length === 0 || font.styles.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.styles must be a non-empty array of style names.`);
  }
  if (new Set(font.styles.map(value => value.toLowerCase())).size !== font.styles.length) fail(`${label}.styles contains duplicate values.`);
  if (!Array.isArray(font.scripts) || font.scripts.length === 0 || font.scripts.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.scripts must be a non-empty array of script names.`);
  }
  if (new Set(font.scripts.map(value => value.toLowerCase())).size !== font.scripts.length) fail(`${label}.scripts contains duplicate values.`);
  if (!Array.isArray(font.files)) fail(`${label}.files must be an array.`);
  if (font.files.length > 0 && font.license.redistributionAllowed !== true) {
    fail(`${label} has bundled files but redistribution must be explicitly approved.`);
  }
  if (font.files.length > 0 && font.license.embeddingAllowed !== true) {
    fail(`${label} has bundled files but embedding must be explicitly approved.`);
  }

  for (const [fileIndex, file] of font.files.entries()) {
    const fileLabel = `${label}.files[${fileIndex}]`;
    requireObject(file, fileLabel);
    if (!Object.hasOwn(file, 'face')) fail(`${fileLabel}.face metadata is required for Type Preview.`);
    requireKeys(file, ['path', 'format', 'sha256', 'face'], ['path', 'format', 'sha256', 'face'], fileLabel);
    validateFace(file.face, fileLabel, seenFaceIds);
    const assetPath = requireText(file.path, `${fileLabel}.path`);
    const extension = path.extname(assetPath).slice(1).toLowerCase();
    if (!FONT_FORMATS.has(extension) || extension !== String(file.format).toLowerCase()) {
      fail(`${fileLabel}.format must match a supported font-file extension.`);
    }
    if (!SHA256_PATTERN.test(String(file.sha256 || ''))) fail(`${fileLabel}.sha256 must be a 64-character lowercase SHA-256 digest.`);
    const asset = resolveContainedFile(rootDir, assetPath, 'assets/fonts', `${fileLabel}.path`);
    const digest = createHash('sha256').update(fs.readFileSync(asset)).digest('hex');
    if (digest !== file.sha256) fail(`${fileLabel}.sha256 does not match the file contents.`);
    if (registeredFiles.has(asset)) fail(`font asset is registered more than once: ${assetPath}`);
    registeredFiles.add(asset);
  }
}

export function verifyCatalogue({ rootDir = DEFAULT_ROOT } = {}) {
  const absoluteRoot = path.resolve(rootDir);
  const cataloguePath = path.join(absoluteRoot, 'catalogue', 'fonts.json');
  let catalogue;
  try { catalogue = JSON.parse(fs.readFileSync(cataloguePath, 'utf8')); }
  catch (error) { fail(`cannot read catalogue/fonts.json: ${error.message}`); }

  requireObject(catalogue, 'catalogue');
  requireKeys(catalogue, ['schemaVersion', 'fonts'], ['schemaVersion', 'fonts'], 'catalogue');
  if (catalogue.schemaVersion !== 1) fail('schemaVersion must be 1.');
  if (!Array.isArray(catalogue.fonts)) fail('fonts must be an array.');

  const seenIds = new Set();
  const seenFamilies = new Set();
  const registeredFiles = new Set();
  catalogue.fonts.forEach((font, index) => validateFont(font, index, absoluteRoot, seenIds, seenFamilies, registeredFiles));

  const fontDirectory = resolveContainedDirectory(absoluteRoot, 'assets/fonts', 'font asset directory');
  const actualFiles = walkFontFiles(fontDirectory);
  for (const file of actualFiles) {
    if (!registeredFiles.has(file)) fail(`unregistered font asset: ${path.relative(absoluteRoot, file).split(path.sep).join('/')}`);
  }
  if (registeredFiles.size !== actualFiles.length) fail('one or more catalogue font files are missing from assets/fonts.');

  return { fontCount: catalogue.fonts.length, fileCount: registeredFiles.size };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = verifyCatalogue();
    console.log(`Font catalogue verified: ${result.fontCount} font family/families, ${result.fileCount} redistributable font file(s).`);
    if (result.fontCount === 0) console.log('No font files are bundled. Add one only after its exact licence and redistribution rights have been verified.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
