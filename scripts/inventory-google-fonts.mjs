#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const LICENSE_DIRS = { ofl: 'OFL', apache: 'APACHE2', ufl: 'UFL' };
const EXTENSIONS = new Set(['.ttf', '.otf']);
const fail = message => { throw new Error('Google Fonts inventory: ' + message); };
const list = value => value === undefined ? [] : Array.isArray(value) ? value : [value];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function parseProto(input) {
  const tokens = [];
  const re = /\s+|#[^\r\n]*|("(?:\\.|[^"\\])*")|([{}:])|([A-Za-z_][A-Za-z0-9_]*)|(-?\d+(?:\.\d+)?)/gy;
  let offset = 0;
  while (offset < input.length) {
    re.lastIndex = offset;
    const m = re.exec(input);
    if (!m || m.index !== offset) fail('unsupported METADATA.pb syntax at ' + offset);
    offset = re.lastIndex;
    if (m[1]) tokens.push(JSON.parse(m[1]));
    else if (m[2]) tokens.push(m[2]);
    else if (m[3]) tokens.push(m[3]);
    else if (m[4]) tokens.push(Number(m[4]));
  }
  let i = 0;
  function scalar() {
    const v = tokens[i++];
    if (v === undefined || v === '{' || v === '}' || v === ':') fail('invalid scalar in METADATA.pb');
    if (v === 'true') return true;
    if (v === 'false') return false;
    return v;
  }
  function message(nested) {
    const out = {};
    while (i < tokens.length) {
      if (tokens[i] === '}') {
        if (!nested) fail('unexpected closing brace in METADATA.pb');
        i++;
        return out;
      }
      const key = tokens[i++];
      if (typeof key !== 'string' || !/^[A-Za-z_]/.test(key)) fail('invalid metadata field name');
      const sep = tokens[i++];
      const value = sep === ':' ? scalar() : sep === '{' ? message(true) : fail('invalid metadata field separator');
      if (!Object.hasOwn(out, key)) out[key] = value;
      else if (Array.isArray(out[key])) out[key].push(value);
      else out[key] = [out[key], value];
    }
    if (nested) fail('unterminated metadata message');
    return out;
  }
  const result = message(false);
  if (i !== tokens.length) fail('trailing metadata tokens');
  return result;
}

function safePath(root, relative, label) {
  if (typeof relative !== 'string' || !relative || relative.includes('\\') || path.posix.isAbsolute(relative)) fail('unsafe ' + label);
  const pieces = relative.split('/');
  if (pieces.some(x => !x || x === '.' || x === '..')) fail('unsafe ' + label);
  let current = root;
  for (let n = 0; n < pieces.length; n++) {
    current = path.join(current, pieces[n]);
    const st = fs.lstatSync(current);
    if (st.isSymbolicLink()) fail('symlink in ' + label + ': ' + relative);
    if (n < pieces.length - 1 && !st.isDirectory()) fail('non-directory path segment in ' + label);
    if (n === pieces.length - 1 && !st.isFile()) fail('not a regular file: ' + relative);
  }
  return current;
}

function inspectFont(file) {
  const b = fs.readFileSync(file);
  if (b.length < 12) fail('truncated font: ' + file);
  const signature = b.toString('hex', 0, 4);
  if (signature !== '00010000' && signature !== '4f54544f') fail('unsupported SFNT signature ' + signature);
  const count = b.readUInt16BE(4);
  if (count < 1 || 12 + count * 16 > b.length) fail('invalid SFNT table directory: ' + file);
  const tables = new Map();
  for (let i = 0; i < count; i++) {
    const p = 12 + i * 16;
    const tag = b.toString('ascii', p, p + 4);
    const offset = b.readUInt32BE(p + 8);
    const length = b.readUInt32BE(p + 12);
    if (offset > b.length || length > b.length - offset || tables.has(tag)) fail('invalid SFNT table ' + tag);
    tables.set(tag, b.subarray(offset, offset + length));
  }
  const os2 = tables.get('OS/2');
  if (!os2 || os2.length < 10) fail('missing or invalid OS/2 table');
  const weight = os2.readUInt16BE(4);
  const fsType = os2.readUInt16BE(8);
  const usage = fsType & 0x000e;
  const modes = [0, 2, 4, 8].filter(bit => usage === bit).length;
  const reserved = (fsType & 0x00f0) !== 0;
  const embeddingValid = modes === 1 && !reserved;
  const modeName = usage === 0 ? 'installable' : usage === 2 ? 'restricted' : usage === 4 ? 'preview-print' : usage === 8 ? 'editable' : 'invalid';
  const axes = [];
  const fvar = tables.get('fvar');
  if (fvar) {
    if (fvar.length < 16) fail('truncated fvar table');
    const start = fvar.readUInt16BE(4);
    const axisCount = fvar.readUInt16BE(8);
    const axisSize = fvar.readUInt16BE(10);
    if (axisSize < 20 || start > fvar.length || axisCount * axisSize > fvar.length - start) fail('invalid fvar axis directory');
    for (let i = 0; i < axisCount; i++) {
      const p = start + i * axisSize;
      axes.push({
        tag: fvar.toString('ascii', p, p + 4),
        min: fvar.readInt32BE(p + 4) / 65536,
        default: fvar.readInt32BE(p + 8) / 65536,
        max: fvar.readInt32BE(p + 12) / 65536
      });
    }
  }
  const names = {};
  const name = tables.get('name');
  if (name && name.length >= 6) {
    const format = name.readUInt16BE(0);
    const n = name.readUInt16BE(2);
    const storage = name.readUInt16BE(4);
    if (format > 1 || 6 + n * 12 > name.length) fail('invalid name table');
    const ids = { 0: 'copyright', 1: 'family', 2: 'subfamily', 4: 'full', 6: 'postscript', 16: 'typographicFamily', 17: 'typographicSubfamily' };
    for (let i = 0; i < n; i++) {
      const p = 6 + i * 12;
      const platform = name.readUInt16BE(p);
      const language = name.readUInt16BE(p + 4);
      const id = name.readUInt16BE(p + 6);
      const length = name.readUInt16BE(p + 8);
      const offset = name.readUInt16BE(p + 10);
      if (!ids[id] || (platform !== 0 && platform !== 3) || (platform === 3 && language !== 0x0409 && language !== 0)) continue;
      const from = storage + offset;
      if (from > name.length || length > name.length - from) continue;
      const text = name.subarray(from, from + length).toString('utf16le').replace(/\0+$/g, '');
      if (text && !list(names[ids[id]]).includes(text)) {
        if (!names[ids[id]]) names[ids[id]] = [];
        names[ids[id]].push(text);
      }
    }
  }
  return {
    sizeBytes: b.length,
    sha256: sha256(b),
    signature,
    os2: { weightClass: weight, fsType, embeddingMode: modeName, embeddingFlagsValid: embeddingValid, noSubsetting: Boolean(fsType & 0x0100), bitmapOnly: Boolean(fsType & 0x0200) },
    axes,
    names
  };
}

function inventoryFamily(root, licenseDir, licenseId, folder, revision, retrievedAt) {
  const rel = licenseDir + '/' + folder;
  const dir = path.join(root, rel);
  const metaPath = safePath(root, rel + '/METADATA.pb', 'family metadata');
  const meta = parseProto(fs.readFileSync(metaPath, 'utf8'));
  const family = String(meta.name || '').trim();
  const googleLicense = String(meta.license || '');
  const blockers = [];
  if (!family) blockers.push('missing family name');
  if (googleLicense !== licenseId) blockers.push('licence directory does not match METADATA.pb');
  const licenseFile = ['OFL.txt', 'LICENSE.txt', 'LICENSE'].find(name => fs.existsSync(path.join(dir, name)));
  let license = null;
  if (!licenseFile) blockers.push('missing family-level licence text');
  else {
    const licensePath = safePath(root, rel + '/' + licenseFile, 'licence file');
    const bytes = fs.readFileSync(licensePath);
    license = { path: rel + '/' + licenseFile, sizeBytes: bytes.length, sha256: sha256(bytes) };
    if (!bytes.length) blockers.push('empty licence text');
  }
  const faces = list(meta.fonts).map((font, index) => {
    const filename = String(font.filename || '');
    const ext = path.extname(filename).toLowerCase();
    if (!filename || !EXTENSIONS.has(ext)) {
      blockers.push('unsupported or missing font file name: ' + filename);
      return { index, filename, blocked: true };
    }
    let actual;
    try {
      const file = safePath(root, rel + '/' + filename, 'font file');
      actual = inspectFont(file);
    } catch (error) {
      blockers.push(error.message);
      return { index, filename, blocked: true };
    }
    if (Number.isInteger(font.weight) && actual.os2.weightClass !== font.weight) blockers.push('OS/2 weight differs from metadata: ' + filename);
    if (actual.axes.length !== list(meta.axes).length) blockers.push('fvar axis count differs from family metadata: ' + filename);
    for (const axis of actual.axes) {
      const declared = list(meta.axes).find(x => x.tag === axis.tag);
      if (!declared || declared.min_value !== axis.min || declared.max_value !== axis.max) blockers.push('fvar axis range differs from METADATA.pb: ' + filename + ' ' + axis.tag);
    }
    if (actual.os2.embeddingMode === 'restricted' || actual.os2.embeddingMode === 'invalid' || !actual.os2.embeddingFlagsValid) blockers.push('OS/2 embedding flags require exclusion or manual review: ' + filename);
    const declaredFamily = actual.names.typographicFamily || actual.names.family || [];
    if (family && declaredFamily.length && !declaredFamily.includes(family)) blockers.push('font family name differs from METADATA.pb: ' + filename);
    return {
      filename,
      style: font.style || null,
      weight: font.weight || null,
      postscriptName: font.post_script_name || null,
      fullName: font.full_name || null,
      sizeBytes: actual.sizeBytes,
      sha256: actual.sha256,
      signature: actual.signature,
      os2: actual.os2,
      axes: actual.axes,
      names: actual.names
    };
  });
  return {
    id: rel.replace('/', '-').replace(/[^a-z0-9-]/gi, '-').toLowerCase(),
    family,
    source: { repository: 'https://github.com/google/fonts', revision, retrievedAt, path: rel },
    googleLicense,
    license,
    designer: meta.designer || null,
    category: meta.category || null,
    primaryScript: meta.primary_script || null,
    subsets: list(meta.subsets).sort(),
    faces,
    status: blockers.length ? 'blocked' : 'review_required',
    blockers,
    approval: { redistribution: false, applicationEmbedding: false, documentEmbedding: false, glyphCoverage: false, platformRendering: false, approvedForPackaging: false }
  };
}

function run({ source, revision, retrievedAt }) {
  if (!source || !revision || !retrievedAt) fail('supply --source, --revision and --retrieved-at');
  if (!/^[a-f0-9]{40}$/.test(revision)) fail('--revision must be a full immutable Git SHA');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(retrievedAt) || Number.isNaN(Date.parse(retrievedAt + 'T00:00:00Z'))) fail('--retrieved-at must be YYYY-MM-DD');
  const root = fs.realpathSync(path.resolve(source));
  const families = [];
  for (const [licenseDir, licenseId] of Object.entries(LICENSE_DIRS)) {
    const parent = path.join(root, licenseDir);
    if (!fs.existsSync(parent)) continue;
    for (const folder of fs.readdirSync(parent).sort()) {
      const p = path.join(parent, folder);
      const st = fs.lstatSync(p);
      if (!st.isSymbolicLink() && st.isDirectory() && fs.existsSync(path.join(p, 'METADATA.pb'))) {
        families.push(inventoryFamily(root, licenseDir, licenseId, folder, revision, retrievedAt));
      }
    }
  }
  families.sort((a, b) => a.family.localeCompare(b.family, 'en'));
  const counts = { review_required: 0, blocked: 0 };
  const byLicense = {};
  for (const family of families) {
    counts[family.status]++;
    byLicense[family.googleLicense] = (byLicense[family.googleLicense] || 0) + 1;
  }
  return {
    schemaVersion: 1,
    source: { repository: 'https://github.com/google/fonts', revision, retrievedAt },
    summary: { familyCount: families.length, byLicense, byStatus: counts },
    warning: 'Inventory only. No family is approved for redistribution, application embedding, document embedding or product packaging by this tool.',
    families
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i];
    if (!key || !key.startsWith('--') || !process.argv[i + 1]) fail('invalid command-line arguments');
    args[key.slice(2)] = process.argv[i + 1];
  }
  try {
    const result = run({ source: args.source, revision: args.revision, retrievedAt: args['retrieved-at'] });
    const output = path.resolve(args.out || 'catalogue/google-fonts-candidates.json');
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
    process.stdout.write('Wrote ' + result.summary.familyCount + ' candidate families; all require manual rights review.\n');
  } catch (error) {
    process.stderr.write(error.message + '\n');
    process.exitCode = 1;
  }
}

export { run as buildGoogleFontsInventory, parseProto as parseGoogleMetadata, inspectFont };
