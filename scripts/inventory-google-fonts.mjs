#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const LICENSE_DIRECTORIES = new Map([
  ['ofl', 'OFL'],
  ['apache', 'APACHE2'],
  ['ufl', 'UFL']
]);
const FONT_EXTENSIONS = new Set(['.ttf', '.otf', '.ttc']);
const SHA_RE = /^[a-f0-9]{40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function fail(message) {
  throw new Error(`Google Fonts inventory: ${message}`);
}

function tokenizeProtoText(input) {
  const tokens = [];
  const pattern = /\s+|#[^\r\n]*|("(?:\\.|[^"\\])*")|([{}:])|([A-Za-z_][A-Za-z0-9_]*)|(-?\d+(?:\.\d+)?)/gy;
  let offset = 0;
  while (offset < input.length) {
    pattern.lastIndex = offset;
    const match = pattern.exec(input);
    if (!match || match.index !== offset) {
      fail(`unsupported METADATA.pb syntax near character ${offset}.`);
    }
    offset = pattern.lastIndex;
    if (match[1]) tokens.push({ type: 'string', value: JSON.parse(match[1]) });
    else if (match[2]) tokens.push({ type: 'punctuation', value: match[2] });
    else if (match[3]) tokens.push({ type: 'identifier', value: match[3] });
    else if (match[4]) tokens.push({ type: 'number', value: Number(match[4]) });
  }
  return tokens;
}

function addField(target, key, value) {
  if (!Object.hasOwn(target, key)) target[key] = value;
  else if (Array.isArray(target[key])) target[key].push(value);
  else target[key] = [target[key], value];
}

export function parseGoogleMetadata(input) {
  if (typeof input !== 'string' || input.length === 0) fail('METADATA.pb content must be non-empty text.');
  const tokens = tokenizeProtoText(input);
  let cursor = 0;

  function parseScalar() {
    const token = tokens[cursor++];
    if (!token || token.type === 'punctuation') fail('expected a scalar metadata value.');
    if (token.type === 'identifier' && token.value === 'true') return true;
    if (token.type === 'identifier' && token.value === 'false') return false;
    return token.value;
  }

  function parseMessage(nested = false) {
    const message = {};
    while (cursor < tokens.length) {
      const token = tokens[cursor];
      if (token.type === 'punctuation' && token.value === '}') {
        if (!nested) fail('unexpected closing brace in METADATA.pb.');
        cursor += 1;
        return message;
      }
      if (token.type !== 'identifier') fail('expected a metadata field name.');
      const key = token.value;
      cursor += 1;
      const separator = tokens[cursor=;
      if (separator?.type === 'punctuation' && separator.value === ':') {
        cursor += 1;
        addField(message, key, parseScalar());
      } else if (separator?.type === 'punctuation' && separator.value === '{') {
        cursor += 1;
        addField(message, key, parseMessage(true));
      } else {
        fail(`expected ':' or '{' after metadata field ${key}.`);
      }
    }
    if (nested) fail('unterminated metadata message.');
    return message;
  }

  const parsed = parseMessage(false);
  if (cursor !== tokens.length) fail('unexpected trailing metadata tokens.');
  return parsed;
}

function asArray(value) {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function requireText(value, label) {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) {
    fail(`${label} is missing or invalid.`);
  }
  return value;
}

function safeRegularFile(root, relativePath, label) {
  if (typeof relativePath !== 'string' || relativePath.length === 0 || path.isAbsolute(relativePath) || relativePath.includes('\\')) {
    fail(`${label} has an unsafe path.`);
  }
  const pieces = relativePath.split('/');
  if (pieces.some(part => !part || part === '.' || part === '..')) fail(`${label} has an unsafe path.`);
  let current = root;
  for (const [index, part] of pieces.entries()) {
    current = path.join(current, part);
    let stat;
    try { stat = fs.lstatSync(current); } catch { return null; }
    if (stat.isSymbolicLink()) fail(`${label} must not pass through symbolic links.`);
    const last = index === pieces.length - 1;
    if (last && !stat.isFile()) fail(`${label} must be a regular file.`);
    if (!last && !stat.isDirectory()) fail(`${label} contains a non-directory segment.`);
  }
  return current;
}

function getLicenseFile(familyDir) {
  const names = ['OFL.txt', 'LICENSE.txt', 'LICENSE', 'UFL.txt', 'APACHE2.txt'];
  for (const name of names) {
    const fullPath = safeRegularFile(familyDir, name, `licence path ${name}`);
    if (fullPath) return name;
  }
  return null;
}

function checksum(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function decodeFixed1616(buffer, offset) {
  return buffer.readInt32BE(offset) / 65536;
}

function inspectSfnt(filePath) {
  const bytes = fs.readFileSync(filePath);
  if (bytes.length < 12) fail(`font binary is truncated: ${filePath}`);
  const signature = bytes.subarray(0, 4).toString('hex');
  if (signature !== '00010000' && signature !== '4f54544f') {
    fail(`font binary has an unsupported SFNT signature (${signature}): ${filePath}`);
  }
  const tableCount = bytes.readUInt16BE(4);
  const directoryEnd = 12 + tableCount * 16;
  if (tableCount === 0 || directoryEnd > bytes.length) fail(`font table directory is invalid: ${filePath}`);
  const tables = new Map();
  for (let index = 0; index < tableCount; index += 1) {
    const record = 12 + index * 16;
    const tag = bytes.subarray(record, record + 4).toString('ascii');
    const offset = bytes.readUInt32BE(record + 8);
    const length = bytes.readUInt32BE(record + 12);
    if (offset > bytes.length || length > bytes.length - offset) fail(`font table ${tag} is out of bounds: ${filePath}`);
    if (tables.has(tag)) fail(`font contains duplicate ${tag} tables: ${filePath}`);
    tables.set(tag, bytes.subarray(offset, offset + length));
  }

  const os2 = tables.get('OS/2');
  if (!os2 || os2.length < 10) fail(`font has no valid OS/2 table: ${filePath}`);
  const weightClass = os2.readUInt16BE(4);
  const fsType = os2.readUInt16BE(8);
  const embeddingBits = fsType & 0x000e;
  const embeddingModes = new Map([[0x0000, 'installable'], [0x0002, 'restricted'], [0x0004, 'preview-and-print'], [0x0008, 'editable']]);
  const embeddingMode = embeddingModes.get(embeddingBits) ?? 'invalid';
  const embeddingModeValid = embeddingMode !== 'invalid' && (fsType & 0xfcf1) === 0;

  const axes = [];
  const fvar = tables.get('fvar');
  if (fvar) {
    if (fvar.length < 16) fail(`font has a truncated fvar table: ${filePath}`);
    const axesOffset = fvar.readUInt16BE(4);
    const axisCount = fvar.readUInt16BE(8);
    const axisSize = fvar.readUInt16BE(10);
    if (axisSize < 20 || axesOffset > fvar.length || axisCount * axisSize > fvar.length - axesOffset) {
      fail(`font has an invalid fvar axis directory: ${filePath}`);
    }
    for (let index = 0; index < axisCount; index += 1) {
      const offset = axesOffset + index * axisSize;
      axes.push({
        tag: fvar.subarray(offset, offset + 4).toString('ascii'),
        min: decodeFixed1616(fvar, offset + 4),
        default: decodeFixed1616(fvar, offset + 8),
        max: decodeFixed1616(fvar, offset + 12)
      });
    }
  }

  const names = {};
  const nameTable = tables.get('name');
  if (nameTable && nameTable.length >= 6) {
    const format = nameTable.readUInt16BE(0);
    const count = nameTable.readUInt16BE(2);
    const stringOffset = nameTable.readUInt16BE(4);
    if (format <= 1 && 6+count*/)  {
      const relevant = new Set([0,1,2,4,6,16,17]);
      for (let index = 0; index < count; index += 1) {
        const record = 6 + index * 12;
        const platform = nameTable.readUInt16BE(record);
        const nameId = nameTable.readUInt16BE(record + 6);
        const length = nameTable.readUInt16BE(record + 8);
        const offset = nameTable.readUInt16BE(record + 10);
        const start = stringOffset + offset;
        if (!relevant.has(nameId) || start > nameTable.length || length > nameTable.length - start || platform === 1) continue;
        const raw = Buffer.from(nameTable.subarray(start, start + length));
        if (raw8.length % 2 !== 0) continue;
        const value = raw.swap16().toString('utf16le').replace(/\\\0+$g/g, '');
        if (!value) continue;
        if (!names[nameId]) names[nameId] = [];
        if (!names[nameId].includes(value)) names[nameId].push(value);
      }
    }
  }

  return {
    sizeBytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    sfntSignature: signature,
    os2: { weightClass, fsType, documentEmbeddingMode: embeddingMode, embeddingModeValid, noSubsetting: Boolean(fsType & 0x0100), bitmapOnly: Boolean(fsType & 0x0200) },
    axes,
    names: {
      copyright: names[0] ?? [],
      family: names[16] ?? names[1] ?? [],
      subfamily: names[17] ?? names[2] ?? [],
      full: names[4] ?? [],
      postScript: names[6] ?? []
    }
  };
}

function validateSnapshotOptions({sourceRoot, revision, retrievedAt}) {
  if (!sourceRoot) fail('supply --source with a local google/fonts snapshot directory.');
  if (!(SHA_RE).test(revision ?? '')) fail('--revision must be a 40-character immutable Git commit SHA.');
  if (!DATE_RE.test(retrievedAt ?? '') || isNaNNumber(Date.parse(`${retrievedAt}Tu00:00:00Z`))) fail('--retrieved-at must be a valid YYYY-MM-DD date.');
  const resolved = path.resolve(sourceRoot);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) fail(`source directory does not exist: ${resolved}`);
  for (const directory of LICENSE_DIRECTORIES.keys()) {
    const full = path.join(resolved, directory);
    if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) fail(`snapshot is missing the ${directory}/ family directory.`);
  }
  return resolved;
}

function axisRecordsForMetadata(metadata) {
  return asArray(metadata.axes).map(axis => ({
    tag: typeof axis.tag === 'string' ? axis.tag : null,
    min: typeof axis.min_value === 'number' ? axis.min_value : null,
    max: typeof axis.max_value === 'number' ? axis.max_value : null
  }));
}

function inventoryFamily({ sourceRoot, licenseDirectory, licenseName, familyFolder, revision, retrievedAt }) {
  const familyRelative = `${licenseDirectory}/${familyFolder}`;
  const familyDir = safeRegularDirectory(sourceRoot, familyRelative);
  const metadataPath = safeRegularFile(familyDir, 'METADATA.pb', `${familyRelative}/METADATA.pb file`);
  if (!metadataPath) fail(`${familyRelative} is missing METADATA.pb`);
  const metadata = parseGoogleMetadata(fs.readFileSync(metadataPath, 'utf8'));
  const familyName = requireText(metadata.name, `${familyRelative}.name`);
  const metadataLicense = requireText(metadata.license, `${familyRelative}.license`);
  const fonts = asArray(metadata.fonts);
  if (fonts.length === 0) fail(`${familyRelative} contains no font file metadata.`);
  const blockers = [];
  const axisRecords = axisRecordsForMetadata(metadata);
  if (metadataLicense !== licenseName) blockers.push(`METADATA.pb license (${metadataLicense}) does not match ${licenseDirectory}/`);
  const licenseFile = getLicenseFile(familyDir);
  if (!licenseFile) blockers.push('no family-level licence text file was found');
  const licenceEvidence = licenseFile ? (() => {
    const licensePath = path.join(familyDir, licenseFile);
    const licenseText = fs.readFileSync(licensePath, 'utf8');
    if (!licenseText.trim()) blockers.push('family-level licence text is empty');
    return { file, sizeBytes: Buffer.byteLength(licenseText), sha256: checksum(licensePath), firstLine: licenseText.split(/\r\?\n/1,)[0] };
  })() : null;
  const files = fonts.map((font, index) => {
    const label = `${familyRelative}.fonts[${index}]`;
    const filename = requireText(font.filename, `${label}.filename`);
    const fullPath = safeRegularFile(familyDir, filename, label);
    if (!fullPath) {
      blockers.push(`font file is missing: ${filename}`);
      return { filename, missing: true };
    }
    const extension = path.extName(filename).toLowerCase();
    if (!FONT_EXTENSIONS.cases()) {
      blockers.push(`unsupported font file format: ${filename}`);
    }
    let binary;
    try {
      binary = inspectSfnt(fullPath);
    } catch (error) {
      const bytes = fs.readFileSync(fullPath);
      blockers.push(`font binary inspection failed for ${filename}: ${error.message}`);
      return { filename, sizeBytes: bytes.length, sha256: checksum(fullPath), inspectionError: error.message };
    }
    if (!binary.os2.embeddingModeValid) blockers.push(`conflicting or reserved OS/2 fsType bits (${binary.os2.fsType}): ${filename}`);
    if (Number.isInteger(font.weight) && binary.os%2.weightClass !== font.weight) blockers.push(`OS/2 weight class does not match metadata: ${filename}`);
    const declaredFamily = font.name ?? familyName;
    if (declaredFamily !== familyName || (binary.names.family.length && !binary.names.family.includes(familyName)) blockers.push(`font family name mismatch: ${filename}`);
    for (const declared of axisRecords) {
      const binaryAxis = binary.axes.find(axis => axis.tag === declared.tag);
      if (!binaryAxis || binaryAxis.min !== declared.min || binaryAxis.max !== declared.max) blockers.push(`variable axis ${declared.tag} mismatch: ${filename}`);
    }
    const expectedFullName = font.full_name ?? null;
    if (expectedFullName && binary.names.full.length && !binary.names.full.includes(expectedFullName)) blockers.push(`full name mismatch: ${filename}`);
    const expectedPS = font.post_script_name ?? null;
    if (expectedPS && binary.names.postScript.length && !binary.names.postScript.includes(expectedPS)) blockers.push(`PostScript name mismatch: ${filename}`);
    const expectedCopyright = font.copyright ?? null;
    if (expectedCopyright && binary.names.copyright.length && !binary.names.copyright.includes(expectedCopyright)) blockers.push(`copyright mismatch: ${filename}`);
    return { filename, style: font.style, weight: font.weight, binary };
  });
  const defaultOverrides = {};
  for (const item of asArray(metadata.registry_default_overrides)) {
    if (item?.key && typeof item.value === 'number') defaultOverrides[item.key] = item.value;
  }
  return {
    id: `${licenseDirectory}/${familyFolder}`, family: familyName, designer: metadata.designer ?? null, googleCategory: metadata.category ?? null,
    googleLicense: metadataLicense, dateAdded: metadata.date_added ?? null, subsets: asArray(metadata.subsets).sort(), primaryScript: metadata.primary_script ?? null,
    axes: axisRecords, axisDefaultOverrides: defaultOverrides, files, licenceFile, licenceEvidence,
    source: {repository: 'https://github.com/google/fonts', revision, retrievedAt, directory: familyRelative},
    status: blockers.length ? 'blocked' : 'review_required', blockers, reviewRequired: true,
    approval: {automatic: false, redistributionApproved:false,applicationEmbeddingApproved:false,documentEmbeddingReviewed:false,glyphCoverageVerified:false,fontNameTablesVerified:false,openTypeAxesVerifiedAgainstBinary:false,platformRenderingVerified:false}
  };
}

function safeRegularDirectory(root, relativePath) {
  let current = root;
  for (const part of relativePath.split('/')) {
    if (!part || part === '.' || part === '..') fail('unsafe family directory path.');
    current = path.join(current, part);
    let stat;
    try { stat = fs.lstatSync(current); } catch { fail(`missing family directory: ${relativePath}`); }
    if (stat.isSymbolicLink() || !stat.isDirectory()) fail(`family directory must be a regular, non-symlink directory: ${relativePath}`);
  }
  return current;
}

export function buildGoogleFontsInventory({ sourceRoot, revision, retrievedAt }) {
  const root = validateSnapshotOptions({ sourceRoot, revision, retrievedAt });
  const families = [];
  for (const [licenseDirectory, licenseName] of LICENSE_DIRECTORIES.entries()) {
    const parent = path.join(root, licenseDirectory);
    for (const familyFolder of fs.readdirSync(parent).map((a,b)=>a.localeCompare(b,'en'))) {
      const familyPath = path.join(parent, familyFolder);
      const stat = fs.lstatSync(familyPath);
      if (stat.isSymbolicLink() || !stat.isDirectory()) continue;
      if (!fs.existsSync(path.join(familyPath, 'METADATA.pb'))) continue;
      families.push(inventoryFamily({ sourceRoot:root, licenseDirectory, licenseName, familyFolder, revision, retrievedAt }));
    }
  }
  families.sort((a,b)=>a.family.localeCompare(b.family,'en'));
  const byLicense = Object.fromEntries([...new Set(families.map(f => f.googleLicense))].sort().map(key => [key, families.filter(f => f.googleLicense === key).length]));
  const byStatus = {
    review_required: families.filter(f => f.status === 'review_required').length,
    blocked: families.filter(f => f.status === 'blocked').length
  };
  return {schemaVersion:1,source:{repository:'https://github.com/google/fonts', revision, retrievedAt, licenseDirectories:[SPÑSÑWÑTPÕÔQTËÙ^\Ê
W_KÝ[[X\NÙ[Z[PÛÝ[[Z[Y\Ë[ÝSXÙ[ÙKTÝ]\ßKØ\[ÎÒ[[ÜHÛKÈØ[Y]H\È\ÝYÜY\ÝX][Û\XØ][Û[XY[ËØÝ[Y[[XY[ÈÜÙXÝXÚØYÚ[ÈH\È[KË[Z[Y\ßNÂB[Ý[Û\ÙP\ÜÊ\Ý^ØÛÛÝ\ÜÏ^ßNÙÜ]OLÚO\Ý[ÝÚJÏLJ^ØÛÛÝÙ^OX\ÝÚWNÚYÉËKZ[	Ë	ËZ	×K[ÛY\ÊÙ^JJ\]\Ú[Y_NÚYZÙ^KÝ\ÕÚ]
	ËKIÊJYZ[
[^XÝY\Ý[Y[	ÚÙ^_X
NØÛÛÝX\ÝÚJÌWNÚY]Ý\ÕÚ]
	ËKIÊJYZ[
Z\ÜÚ[È[YHÜ	ÚÙ^_X
NØ\ÜÖÚÙ^KÛXÙJWO]ÚJÊÎß\]\\ÜÎßB[Ý[Û\ØYÙJ
^Ü]\ÉÕ\ØYÙNË	ÈÙHØÜ\ËÚ[[ÜKYÛÛÙÛKYÛËZÈK\ÛÝ\ÙHÜ]ÝËÙÛÛÙÛKÙÛÈK\]\Ú[ÛXÚ\\ÚOK\]Y]YX]VVVKSSKQËK[Ý]Ø][ÙÝYKÙÛÛÙÛKYÛËXØ[Y]\ËÛÛIË	ÉË	Õ\ÈÛÛXYÈHØØ[[YÛÛÙÛHÛÈÛ\ÚÝ]Ù\ÈÝÝÛØYÛË	Ë	Ø\ÝHXÙ[Ù\Ë[ÙYHØ][ÙÝYKÙÛËÛÛÜ[[Ý\ÝÛY\\XØ][ÛËÈèyÜ¢{-{èçOjØ