#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifyCatalogue } from './verify-font-catalogue.mjs';

export const GOOGLE_FONTS_REVISION = '06bfe0d62a98375cb09c942fa18e68bd32cff057';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOTS = [
  { directory: 'ofl', token: 'OFL', spdx: 'OFL-1.1' },
  { directory: 'apache', token: 'APACHE2', spdx: 'Apache-2.0' },
  { directory: 'ufl', token: 'UFL', spdx: 'UFL-1.0' }
];
const LICENSE_FILES = ['OFL.txt', 'UFL.txt', 'LICENSE.txt', 'License.txt', 'LICENSE', 'COPYING.txt'];
const FONT_EXTENSIONS = new Set(['.ttf', '.otf']);
const SCRIPT_BLOCKS = [
  ['Latin', [[0x0041,0x024f],[0x1e00,0x1eff],[0x2c60,0x2c7f],[0xa720,0xa7ff],[0xab30,0xab6f]]],
  ['Greek', [[0x0370,0x03ff],[0x1f00,0x1fff]]],
  ['Cyrillic', [[0x0400,0x052f],[0x2de0,0x2dff],[0xa640,0xa69f]]],
  ['Armenian', [[0x0530,0x058f]]],
  ['Hebrew', [[0x0590,0x05ff],[0xfb1d,0xfb4f]]],
  ['Arabic', [[0x0600,0x06ff],[0x0750,0x077f],[0x08a0,0x08ff],[0xfb50,0xfdff],[0xfe70,0xfeff]]],
  ['Syriac', [[0x0700,0x074f]]], ['Thaana', [[0x0780,0x07bf]]],
  ['Devanagari', [[0x0900,0x097f],[0xa8e0,0xa8ff]]], ['Bengali', [[0x0980,0x09ff]]],
  ['Gurmukhi', [[0x0a00,0x0a7f]]], ['Gujarati', [[0x0a80,0x0aff]]],
  ['Oriya', [[0x0b00,0x0b7f]]], ['Tamil', [[0x0b80,0x0bff]]],
  ['Telugu', [[0x0c00,0x0c7f]]], ['Kannada', [[0x0c80,0x0cff]]],
  ['Malayalam', [[0x0d00,0x0d7f]]], ['Sinhala', [[0x0d80,0x0dff]]],
  ['Thai', [[0x0e00,0x0e7f]]], ['Lao', [[0x0e80,0x0eff]]],
  ['Tibetan', [[0x0f00,0x0fff]]], ['Myanmar', [[0x1000,0x109f],[0xaa60,0xaa7f],[0xa9e0,0xa9ff]]],
  ['Georgian', [[0x10a0,0x10ff],[0x2d00,0x2d2f]]], ['Ethiopic', [[0x1200,0x137f],[0x1380,0x139f],[0x2d80,0x2ddf]]],
  ['Cherokee', [[0x13a0,0x13ff],[0xab70,0xabbf]]], ['Canadian Aboriginal', [[0x1400,0x167f],[0x18b0,0x18ff]]],
  ['Khmer', [[0x1780,0x17ff],[0x19e0,0x19ff]]], ['Mongolian', [[0x1800,0x18af]]],
  ['Hiragana', [[0x3040,0x309f]]], ['Katakana', [[0x30a0,0x30ff],[0x31f0,0x31ff]]],
  ['Bopomofo', [[0x3100,0x312f],[0x31a0,0x31bf]]], ['Hangul', [[0x1100,0x11ff],[0x3130,0x318f],[0xac00,0xd7af]]],
  ['Han', [[0x3400,0x4dbf],[0x4e00,0x9fff],[0xf900,0xfaff],[0x20000,0x2a6df]]],
  ['Mathematical Symbols', [[0x2200,0x22ff],[0x27c0,0x27ef],[0x2980,0x29ff],[0x1d400,0x1d7ff]]],
  ['Symbols', [[0x2000,0x206f],[0x20a0,0x20cf],[0x2100,0x214f],[0x2190,0x21ff],[0x2600,0x27bf],[0x1f300,0x1faff]]]
];
const MICROSOFT_COMPATIBILITY = new Map([
  ['carlito', ['Calibri']], ['caladea', ['Cambria']], ['arimo', ['Arial']],
  ['cousine', ['Courier New']], ['selawik', ['Segoe UI']]
]);

function fail(message) { throw new Error('Google Fonts import: ' + message); }
function escapeRegex(value) { return value.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'); }
function u16(bytes, offset) { return bytes.readUInt16BE(offset); }
function u32(bytes, offset) { return bytes.readUInt32BE(offset); }
function i32(bytes, offset) { return bytes.readInt32BE(offset); }
function fixed(bytes, offset) { return i32(bytes, offset) / 65536; }

export function parseProtoScalar(source, key) {
  const match = new RegExp('^\\s*' + escapeRegex(key) + ':\\s*("(?:\\\\.|[^"\\\\])*"|[^\\s#]+)\\s*$', 'm').exec(source);
  if (!match) return '';
  if (!match[1].startsWith('"')) return match[1];
  return match[1].slice(1, -1).replace(/\\([\\'"nrt])/g, (_, value) => {
    if (value === 'n') return '\n';
    if (value === 'r') return '\r';
    if (value === 't') return '\t';
    return value;
  });
}
export function parseProtoRepeated(source, key) {
  const expression = new RegExp('^\\s*' + escapeRegex(key) + ':\\s*("(?:\\\\.|[^"\\\\])*")\\s*$', 'gm');
  const values = [];
  let match;
  while ((match = expression.exec(source))) values.push(match[1].slice(1, -1));
  return values;
}
export function parseBlocks(source, key) {
  const expression = new RegExp('\\b' + escapeRegex(key) + '\\s*\\{', 'g');
  const values = [];
  let match;
  while ((match = expression.exec(source))) {
    const open = source.indexOf('{', match.index);
    let depth = 1;
    let quoted = false;
    let escaped = false;
    let end = open + 1;
    for (; end < source.length && depth > 0; end += 1) {
      const character = source[end];
      if (quoted) {
        if (escaped) escaped = false;
        else if (character === '\\') escaped = true;
        else if (character === '"') quoted = false;
      } else if (character === '"') quoted = true;
      else if (character === '{') depth += 1;
      else if (character === '}') depth -= 1;
    }
    if (depth !== 0) fail('unterminated ' + key + ' metadata block.');
    values.push(source.slice(open + 1, end - 1));
    expression.lastIndex = end;
  }
  return values;
}
export function classifyFontLicense(text) {
  if (/SIL OPEN FONT LICENSE(?:,?\s+Version|\s+v)\s*1\.1/i.test(text)) {
    const header = String(text).split(/This license is copied below/i, 1)[0] || '';
    const noReservedFontName = /\(\s*with\s+no\s+Reserved\s+Font\s+Names?\s*\)/i.test(header);
    const reservedNames = reservedFontNamesFromLicense(text);
    if (noReservedFontName && reservedNames.length === 0) return 'OFL-1.1-no-RFN';
    return 'OFL-1.1';
  }
  if (/UBUNTU FONT LICEN[CS]E Version 1\.0/i.test(text)) return 'UFL-1.0';
  if (/Apache License\s+Version 2\.0/i.test(text)) return 'Apache-2.0';
  return '';
}
export function familyCategory(value) {
  const map = { SANS_SERIF: 'Sans Serif', SERIF: 'Serif', DISPLAY: 'Display', HANDWRITING: 'Handwriting', MONOSPACE: 'Monospace', SYMBOLS: 'Symbols', SLAB_SERIF: 'Slab Serif' };
  return map[String(value || '').toUpperCase()] || 'Other';
}
function slug(value) {
  const clean = String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return clean || 'unnamed';
}
function parseTables(bytes) {
  const signature = bytes.toString('binary', 0, 4);
  if (bytes.length < 12 || (signature !== '\u0000\u0001\u0000\u0000' && signature !== 'OTTO')) fail('unsupported or invalid OpenType signature.');
  const count = u16(bytes, 4);
  const tables = new Map();
  for (let index = 0; index < count; index += 1) {
    const offset = 12 + index * 16;
    if (offset + 16 > bytes.length) fail('truncated OpenType table directory.');
    const tag = bytes.toString('ascii', offset, offset + 4);
    const start = u32(bytes, offset + 8);
    const length = u32(bytes, offset + 12);
    if (start + length > bytes.length) fail('OpenType table is outside the font binary: ' + tag);
    tables.set(tag, { offset: start, length });
  }
  return tables;
}
function parseNames(bytes, tables) {
  const record = tables.get('name');
  if (!record || record.length < 6) return {};
  const base = record.offset;
  const count = u16(bytes, base + 2);
  const storage = u16(bytes, base + 4);
  const names = new Map();
  for (let index = 0; index < count; index += 1) {
    const row = base + 6 + index * 12;
    if (row + 12 > base + record.length) break;
    const platform = u16(bytes, row);
    const nameId = u16(bytes, row + 6);
    const length = u16(bytes, row + 8);
    const relative = u16(bytes, row + 10);
    const start = base + storage + relative;
    if (start + length > base + record.length) continue;
    let value = '';
    if (platform === 0 || platform === 3) {
      const units = [];
      for (let pos = 0; pos + 1 < length; pos += 2) units.push(u16(bytes, start + pos));
      value = String.fromCharCode(...units);
    } else if (platform === 1) value = bytes.toString('latin1', start, start + length);
    value = value.replace(/\u0000/g, '').trim();
    if (value && (!names.has(nameId) || platform === 3)) names.set(nameId, { value, platform });
  }
  const get = (...ids) => {
    for (const id of ids) if (names.has(id)) return names.get(id).value;
    return '';
  };
  return { family: get(16, 1), fullName: get(4), postScriptName: get(6), version: get(5), copyright: get(0) };
}
function parseAxes(bytes, tables) {
  const table = tables.get('fvar');
  if (!table || table.length < 16) return [];
  const base = table.offset;
  const axesOffset = u16(bytes, base + 4);
  const count = u16(bytes, base + 8);
  const size = u16(bytes, base + 10);
  if (size < 20) fail('invalid fvar axis record size.');
  const axes = [];
  for (let index = 0; index < count; index += 1) {
    const row = base + axesOffset + index * size;
    if (row + 20 > base + table.length) fail('truncated fvar axis record.');
    axes.push({ tag: bytes.toString('ascii', row, row + 4), min: fixed(bytes, row + 4), default: fixed(bytes, row + 8), max: fixed(bytes, row + 12) });
  }
  return axes;
}
function parseFeatures(bytes, tables, tableTag) {
  const table = tables.get(tableTag);
  if (!table || table.length < 10) return [];
  const offset = table.offset + u16(bytes, table.offset + 6);
  if (!offset || offset + 2 > table.offset + table.length) return [];
  const count = u16(bytes, offset);
  const features = [];
  for (let index = 0; index < count; index += 1) {
    const row = offset + 2 + index * 6;
    if (row + 6 > table.offset + table.length) break;
    features.push(bytes.toString('ascii', row, row + 4));
  }
  return [...new Set(features)].sort();
}
function parseCmap(bytes, tables) {
  const table = tables.get('cmap');
  if (!table || table.length < 4) return [];
  const base = table.offset;
  const count = u16(bytes, base + 2);
  const formats = [];
  for (let index = 0; index < count; index += 1) {
    const row = base + 4 + index * 8;
    if (row + 8 > base + table.length) break;
    const platform = u16(bytes, row);
    const encoding = u16(bytes, row + 2);
    const offset = base + u32(bytes, row + 4);
    if (offset + 2 > base + table.length) continue;
    const format = u16(bytes, offset);
    if (format === 12 || format === 13 || format === 4) formats.push({ offset, format, platform, encoding });
  }
  const selected = formats.find(item => item.format === 12 && item.platform === 3 && item.encoding === 10) ||
    formats.find(item => item.format === 12 || item.format === 13) ||
    formats.find(item => item.format === 4 && (item.platform === 3 && item.encoding === 1 || item.platform === 0));
  if (!selected) return [];
  const ranges = [];
  const start = selected.offset;
  if (selected.format === 12 || selected.format === 13) {
    const length = u32(bytes, start + 4);
    const groups = u32(bytes, start + 12);
    if (length > base + table.length - (start - base)) fail('truncated Unicode cmap subtable.');
    for (let index = 0; index < groups; index += 1) {
      const row = start + 16 + index * 12;
      if (row + 12 > start + length) break;
      let first = u32(bytes, row);
      const last = u32(bytes, row + 4);
      const glyph = u32(bytes, row + 8);
      if (first > last || (selected.format === 13 && glyph === 0)) continue;
      if (selected.format === 12 && glyph === 0) first += 1;
      if (first <= last) ranges.push([first, last]);
    }
  } else {
    const subLength = u16(bytes, start + 2);
    const segmentsX2 = u16(bytes, start + 6);
    if (subLength < 16 || start + subLength > base + table.length || segmentsX2 < 2 || segmentsX2 % 2 !== 0) {
      fail('invalid format-4 Unicode cmap subtable.');
    }
    const segments = segmentsX2 / 2;
    const endBase = start + 14;
    const startBase = endBase + segments * 2 + 2;
    const deltaBase = startBase + segments * 2;
    const rangeBase = deltaBase + segments * 2;
    if (rangeBase + segments * 2 > start + subLength) fail('truncated format-4 cmap segment arrays.');
    for (let index = 0; index < segments; index += 1) {
      const first = u16(bytes, startBase + index * 2);
      const last = u16(bytes, endBase + index * 2);
      const delta = bytes.readInt16BE(deltaBase + index * 2);
      const rangeOffset = u16(bytes, rangeBase + index * 2);
      if (first > last || last === 0xffff) continue;
      let runStart = -1;
      let runEnd = -1;
      const flush = () => {
        if (runStart >= 0) ranges.push([runStart, runEnd]);
        runStart = -1;
        runEnd = -1;
      };
      for (let codePoint = first; codePoint <= last; codePoint += 1) {
        let glyph = 0;
        if (rangeOffset === 0) {
          glyph = (codePoint + delta) & 0xffff;
        } else {
          const glyphAddress = rangeBase + index * 2 + rangeOffset + (codePoint - first) * 2;
          if (glyphAddress + 2 > start + subLength) fail('format-4 cmap glyph array is out of bounds.');
          glyph = u16(bytes, glyphAddress);
          if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
        }
        if (glyph !== 0) {
          if (runStart < 0) runStart = codePoint;
          runEnd = codePoint;
        } else {
          flush();
        }
      }
      flush();
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of ranges) {
    const prior = merged[merged.length - 1];
    if (prior && range[0] <= prior[1] + 1) prior[1] = Math.max(prior[1], range[1]);
    else merged.push([...range]);
  }
  return merged;
}
function scriptsFromRanges(ranges) {
  return SCRIPT_BLOCKS.filter((entry) => entry[1].some(([first, last]) => ranges.some(([a, b]) => a <= last && b >= first))).map(entry => entry[0]);
}
export function inspectFontBinary(input) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const tables = parseTables(bytes);
  const names = parseNames(bytes, tables);
  const os2 = tables.get('OS/2');
  if (!os2 || os2.length < 64) fail('font binary is missing a complete OS/2 table.');
  if (!names.family) fail('font binary is missing its internal family name.');
  const axes = parseAxes(bytes, tables);
  const selection = u16(bytes, os2.offset + 62);
  const oblique = (selection & 0x0200) !== 0;
  const italic = (selection & 0x0001) !== 0 || axes.some(axis => axis.tag === 'ital' && axis.default >= 0.5);
  const style = oblique ? 'oblique' : italic ? 'italic' : 'normal';
  const weightAxis = axes.find(axis => axis.tag === 'wght');
  const weight = Math.round(weightAxis ? weightAxis.default : u16(bytes, os2.offset + 4));
  const ranges = parseCmap(bytes, tables);
  const scripts = scriptsFromRanges(ranges);
  const gsub = parseFeatures(bytes, tables, 'GSUB');
  const gpos = parseFeatures(bytes, tables, 'GPOS');
  return {
    family: names.family,
    fullName: names.fullName || '',
    postScriptName: names.postScriptName || '',
    version: names.version || '',
    copyright: names.copyright || '',
    style,
    weight,
    italic,
    oblique,
    axes,
    scripts,
    unicodeCoverage: {
      rangeCount: ranges.length,
      codePointCount: ranges.reduce((sum, range) => sum + range[1] - range[0] + 1, 0),
      ranges
    },
    layoutFeatures: { GSUB: gsub, GPOS: gpos },
    features: [...new Set(gsub.concat(gpos))].sort(),
    documentEmbeddingFlags: u16(bytes, os2.offset + 8)
  };
}
function metadata(file) {
  const text = fs.readFileSync(file, 'utf8');
  const sourceBlock = parseBlocks(text, 'source')[0] || '';
  const fonts = parseBlocks(text, 'fonts').map((block) => ({
    filename: parseProtoScalar(block, 'filename'),
    style: parseProtoScalar(block, 'style'),
    weight: Number(parseProtoScalar(block, 'weight')) || 400,
    fullName: parseProtoScalar(block, 'full_name'),
    postScriptName: parseProtoScalar(block, 'post_script_name'),
    copyright: parseProtoScalar(block, 'copyright')
  })).filter(face => face.filename);
  return {
    name: parseProtoScalar(text, 'name'),
    designer: parseProtoScalar(text, 'designer'),
    license: parseProtoScalar(text, 'license'),
    category: familyCategory(parseProtoScalar(text, 'category')),
    subsets: parseProtoRepeated(text, 'subsets'),
    upstream: parseProtoScalar(sourceBlock, 'repository_url'),
    upstreamRevision: parseProtoScalar(sourceBlock, 'commit'),
    fonts
  };
}
function reservedFontNamesFromLicense(text) {
  const normalized = text.replace(/\r\n?/g, '\n');
  const preamble = normalized.split(/SIL OPEN FONT LICENSE(?:,?\s+Version\s+|\s+v)\s*1\.1/i)[0] || '';
  const names = [];

  for (const line of preamble.split('\n')) {
    const match = /with\s+Reserved Font Names?\s*(.*)$/i.exec(line);
    if (!match) continue;
    const suffix = match[1].trim();
    const quoted = [...suffix.matchAll(/["“‘']([^"”’']+)["”’]/g)]
      .map(item => item[1].trim())
      .filter(Boolean);
    if (quoted.length) {
      names.push(...quoted);
    } else {
      const plain = suffix.replace(/[.]\s*$/, '').trim();
      if (plain) names.push(plain);
    }
  }
  return [...new Set(names)];
}

function licenseFor(directory, expectedToken, expectedSpdx) {
  const file = LICENSE_FILES.map(name => path.join(directory, name)).find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
  if (!file) return null;
  const text = fs.readFileSync(file, 'utf8');
  const spdx = classifyFontLicense(text);
  if (expectedToken === 'OFL') {
    if (!['OFL-1.1', 'OFL-1.1-no-RFN'].includes(spdx)) return null;
  } else if (spdx !== expectedSpdx) {
    return null;
  }
  if (expectedToken === 'UFL' && spdx !== 'UFL-1.0') return null;
  if (expectedToken === 'APACHE2' && spdx !== 'Apache-2.0') return null;
  const copyright = text.split(/\r?\n/).map(line => line.trim()).find(line => /^copyright\b/i.test(line)) || '';
  const reservedFontNames = reservedFontNamesFromLicense(text);
  return { file, text, spdx, copyright, reservedFontNames };
}
function walkFontFiles(directory) {
  const output = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) fail('family directory contains a symbolic link: ' + full);
    if (entry.isDirectory()) output.push(...walkFontFiles(full));
    else if (entry.isFile() && FONT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) output.push(full);
  }
  return output.sort();
}
function findFaceMetadata(meta, relativePath) {
  const base = path.basename(relativePath);
  return meta.fonts.find(face => face.filename === base) || meta.fonts.find(face => relativePath.endsWith('/' + face.filename)) || null;
}
function cssRule(family, fontFile) {
  const face = fontFile.face;
  const weight = face.axes.find(axis => axis.tag === 'wght');
  const width = face.axes.find(axis => axis.tag === 'wdth');
  const lines = [
    '@font-face {',
    '  font-family: "' + family.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '";',
    '  font-style: ' + face.style + ';',
    '  font-weight: ' + (weight ? weight.min + ' ' + weight.max : String(face.weight)) + ';'
  ];
  if (width) lines.push('  font-stretch: ' + width.min + '% ' + width.max + '%;');
  if (face.axes.some(axis => axis.tag === 'opsz')) lines.push('  font-optical-sizing: auto;');
  lines.push('  font-display: swap;', '  src: url("./' + fontFile.path + '") format("' + (fontFile.format === 'otf' ? 'opentype' : 'truetype') + '");', '}');
  return lines.join('\n');
}
export function makeCollections(family, category, axes, scripts) {
  const values = [category];
  if (axes.length) values.push('Variable Fonts');
  if (/condensed|narrow/i.test(family) || axes.some(axis => axis.tag === 'wdth' && axis.min < 90)) values.push('Condensed and Expanded');
  if (scripts.some(script => script !== 'Latin')) values.push('International and Script-specific');
  if (scripts.includes('Symbols') || scripts.includes('Mathematical Symbols')) values.push('Symbols, Icons and Emoji');
  if (category === 'Monospace') values.push('Monospace and Coding');
  if (category === 'Display' || category === 'Handwriting') values.push('Display and Decorative');
  if (MICROSOFT_COMPATIBILITY.has(slug(family))) values.push('Microsoft Compatibility');
  return [...new Set(values)];
}
/** Carry each family's inspected category and collections into its catalogue record. */
export function withDiscoveryMetadata(fonts, details) {
  const byId = new Map(details.map(item => [item.id, item]));
  return fonts.map(font => {
    const detail = byId.get(font.id);
    return {
      ...font,
      ...(detail?.category ? { category: detail.category } : {}),
      ...(detail?.collections ? { collections: [...detail.collections] } : {})
    };
  });
}
export function portableRelativePath(value) {
  const segments = value.split('/');
  if (!segments.length) return false;
  return segments.every(segment => {
    if (!segment || segment === '.' || segment === '..' || /[\\%?#:"<>|*]/.test(segment) || /[\x00-\x1f\x7f]/.test(segment) || /[ .]$/.test(segment)) return false;
    const stem = segment.split('.')[0].replace(/[ .]+$/g, '').toUpperCase();
    return !/^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])$/.test(stem);
  });
}
export function declaredFaceWeightMatches(declaredWeight, binaryWeight, weightAxis) {
  const validWeight = value => Number.isInteger(value) && value >= 1 && value <= 1000;
  if (!validWeight(declaredWeight) || !validWeight(binaryWeight)) return false;
  return !weightAxis || (declaredWeight >= weightAxis.min && declaredWeight <= weightAxis.max);
}

export function hasFontFamilyIdentity(binaryFamily) {
  return typeof binaryFamily === 'string' && binaryFamily.trim().length > 0;
}
function prepareFamily(familyDirectory, rootInfo, sourceRoot, outputRoot, dryRun, seenBinaryDigests) {
  const metaPath = path.join(familyDirectory, 'METADATA.pb');
  if (!fs.existsSync(metaPath)) return { skip: 'missing-metadata' };
  const meta = metadata(metaPath);
  if (!meta.name) return { skip: 'missing-family-name' };
  if (meta.license !== rootInfo.token) return { skip: 'licence-token-mismatch', detail: 'metadata=' + meta.license + '; sourceRoot=' + rootInfo.token };
  const licence = licenseFor(familyDirectory, rootInfo.token, rootInfo.spdx);
  if (!licence) return { skip: 'missing-or-mismatched-licence-text', detail: 'No exact family licence text matched ' + rootInfo.spdx };
  const sourceFiles = walkFontFiles(familyDirectory);
  if (!sourceFiles.length) return { skip: 'no-supported-font-files' };
  const familySlug = slug(path.basename(familyDirectory));
  const rootName = rootInfo.directory;
  const familyId = rootName + '-' + familySlug;
  const familyFiles = [];
  const fileDetails = [];
  const copyPlan = [];
  const pendingBinaryDigests = new Set();
  let duplicateBinaryCount = 0;
  const allStyles = new Set();
  const allScripts = new Set();
  let binaryBytes = 0;
  for (const sourceFile of sourceFiles) {
    const relative = path.relative(familyDirectory, sourceFile).split(path.sep).join('/');
    const bytes = fs.readFileSync(sourceFile);
    const tables = parseTables(bytes);
    const names = parseNames(bytes, tables);
    const os2 = tables.get('OS/2');
    if (!os2 || os2.length < 64) return { skip: 'missing-OS2-table' };
    const axes = parseAxes(bytes, tables);
    const declaredFace = findFaceMetadata(meta, relative);
    if (!declaredFace) return { skip: 'missing-face-metadata', detail: relative + ': no matching METADATA.pb face entry' };
    if (!hasFontFamilyIdentity(names.family)) return { skip: 'missing-internal-family-name', detail: relative + ': the font binary contains no family name' };
    // Google Fonts METADATA.pb is the authoritative face identity at the pinned
    // source revision. Binary family strings may be localized (for example CJK
    // names), so retain both names rather than rejecting the official face.
    const selection = u16(bytes, os2.offset + 62);
    const oblique = (selection & 0x0200) !== 0;
    const italic = (selection & 0x0001) !== 0 || axes.some(axis => axis.tag === 'ital' && axis.default >= 0.5);
    const style = oblique ? 'oblique' : italic ? 'italic' : 'normal';
    const weightAxis = axes.find(axis => axis.tag === 'wght');
    const binaryWeight = Math.round(weightAxis ? weightAxis.default : u16(bytes, os2.offset + 4));
    if (!declaredFaceWeightMatches(declaredFace.weight, binaryWeight, weightAxis)) return { skip: 'font-weight-metadata-mismatch', detail: relative + ': declared=' + declaredFace.weight + '; binary=' + binaryWeight + '; axes=' + JSON.stringify(axes) };
    const weight = weightAxis ? binaryWeight : declaredFace.weight;
    if (declaredFace.style && declaredFace.style !== style) return { skip: 'font-style-metadata-mismatch', detail: relative + ': declared=' + declaredFace.style + '; binary=' + style };
    const ranges = parseCmap(bytes, tables);
    const scripts = scriptsFromRanges(ranges);
    for (const item of scripts) allScripts.add(item);
    allStyles.add(style);
    const filenameStem = path.basename(sourceFile, path.extname(sourceFile));
    const faceId = familyId + '-' + slug(filenameStem);
    const relativeAsset = path.posix.join('assets/fonts', rootName, familySlug, relative);
    if (!portableRelativePath(relativeAsset)) return { skip: 'non-portable-font-path' };
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (seenBinaryDigests.has(digest) || pendingBinaryDigests.has(digest)) {
      duplicateBinaryCount += 1;
      continue;
    }
    pendingBinaryDigests.add(digest);
    const face = { id: faceId, style, weight, italic, oblique, axes };
    familyFiles.push({ path: relativeAsset, format: path.extname(sourceFile).slice(1).toLowerCase(), sha256: digest, face });
    binaryBytes += bytes.length;
    const gsub = parseFeatures(bytes, tables, 'GSUB');
    const gpos = parseFeatures(bytes, tables, 'GPOS');
    fileDetails.push({
      path: relativeAsset,
      fullName: names.fullName || '',
      postScriptName: names.postScriptName || '',
      binaryFamilyName: names.family,
      binaryWeight,
      features: [...new Set(gsub.concat(gpos))].sort(),
      layoutFeatures: { GSUB: gsub, GPOS: gpos },
      scripts,
      unicodeCoverage: { rangeCount: ranges.length, codePointCount: ranges.reduce((sum, range) => sum + range[1] - range[0] + 1, 0), ranges },
      documentEmbeddingFlags: u16(bytes, os2.offset + 8),
      metadataFace: declaredFace
    });
    if (!dryRun) copyPlan.push({ source: sourceFile, relative: relativeAsset });
  }
  if (!familyFiles.length) {
    return { skip: duplicateBinaryCount ? 'duplicate-only-family' : 'no-unique-font-files', duplicateBinaryCount };
  }
  const licencePath = path.posix.join('licenses', rootName, familySlug, 'LICENSE.txt');
  if (!dryRun) {
    for (const item of copyPlan) {
      const destination = path.join(outputRoot, ...item.relative.split('/'));
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(item.source, destination);
    }
    const destination = path.join(outputRoot, ...licencePath.split('/'));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(licence.file, destination);
    const notice = path.join(familyDirectory, 'NOTICE');
    if (fs.existsSync(notice) && fs.statSync(notice).isFile()) fs.copyFileSync(notice, path.join(path.dirname(destination), 'NOTICE.txt'));
  }
  const category = meta.category;
  const axes = familyFiles.flatMap(file => file.face.axes);
  const uniqueAxes = [...new Map(axes.map(axis => [axis.tag, axis])).values()];
  const copyright = licence.copyright || (meta.fonts.find(face => face.copyright) || {}).copyright || meta.designer || meta.name;
  const font = {
    id: familyId,
    family: meta.name,
    version: 'google-fonts-' + GOOGLE_FONTS_REVISION.slice(0, 8),
    source: {
      name: 'Google Fonts official repository, pinned revision ' + GOOGLE_FONTS_REVISION,
      url: 'https://github.com/google/fonts/tree/' + GOOGLE_FONTS_REVISION + '/' + rootName + '/' + path.basename(familyDirectory),
      retrievedAt: '2026-11-24'
    },
    license: {
      spdxId: licence.spdx,
      textFile: licencePath,
      licenseUrl: licence.spdx === 'Apache-2.0' ? 'https://www.apache.org/licenses/LICENSE-2.0' :
        licence.spdx === 'UFL-1.0' ? 'https://ubuntu.com/legal/font-licence' : 'https://openfontlicense.org/open-font-license-official-text/',
      copyright,
      author: meta.designer || copyright,
      redistributionAllowed: true,
      embeddingAllowed: true,
      modificationAllowed: true,
      reservedFontName: licence.reservedFontNames.length > 0
    },
    styles: [...allStyles].sort(),
    scripts: [...allScripts].sort().length ? [...allScripts].sort() : ['Unknown'],
    files: familyFiles
  };
  const details = {
    id: familyId,
    family: meta.name,
    category,
    collections: makeCollections(meta.name, category, uniqueAxes, [...allScripts]),
    sourceSubsets: meta.subsets,
    upstreamRepository: meta.upstream,
    upstreamRevision: meta.upstreamRevision,
    reservedFontNames: licence.reservedFontNames,
    files: fileDetails
  };
  return { font, details, binaryBytes, binaryDigests: [...pendingBinaryDigests], duplicateBinaryCount };
}
function familySourceKey(value) {
  return String(value || '').normalize('NFKC').toLocaleLowerCase('en').replace(/[^a-z0-9]+/g, '');
}

export function scanGoogleFonts(sourceRoot, outputRoot, {
  dryRun = false,
  preferExternalFamilies = []
} = {}) {
  if (!Array.isArray(preferExternalFamilies) ||
      preferExternalFamilies.some(value => typeof value !== 'string' || !value.trim())) {
    fail('preferred external family names must be a list of non-empty strings.');
  }
  const externallySourced = new Set(preferExternalFamilies.map(familySourceKey));

  const fonts = [];
  const details = [];
  const seenBinaryDigests = new Set();
  const skipped = {};
  const invalidFamilyErrors = [];
  const skippedFamilySamples = [];
  let fileCount = 0;
  let binaryBytes = 0;
  for (const rootInfo of ROOTS) {
    const sourceDirectory = path.join(sourceRoot, rootInfo.directory);
    if (!fs.existsSync(sourceDirectory)) fail('missing source directory ' + rootInfo.directory);
    const entries = fs.readdirSync(sourceDirectory, { withFileTypes: true }).filter(entry => entry.isDirectory()).sort((a,b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const familyDirectory = path.join(sourceDirectory, entry.name);
      if (externallySourced.has(familySourceKey(entry.name))) {
        skipped['preferred-publisher-source'] = (skipped['preferred-publisher-source'] || 0) + 1;
        if (skippedFamilySamples.length < 60) {
          skippedFamilySamples.push({
            family: entry.name,
            reason: 'preferred-publisher-source',
            detail: 'Imported separately from its explicitly pinned authoritative publisher repository.'
          });
        }
        continue;
      }
      try {
        const result = prepareFamily(familyDirectory, rootInfo, sourceRoot, outputRoot, dryRun, seenBinaryDigests);
        if (result.duplicateBinaryCount) {
          skipped['duplicate-font-binary'] = (skipped['duplicate-font-binary'] || 0) + result.duplicateBinaryCount;
        }
        if (!result.font) {
          const reason = result.skip || 'unknown';
          skipped[reason] = (skipped[reason] || 0) + 1;
          if (skippedFamilySamples.length < 60) {
            skippedFamilySamples.push({ family: entry.name, reason, detail: result.detail || null });
          }
          continue;
        }
        result.binaryDigests.forEach(digest => seenBinaryDigests.add(digest));
        fonts.push(result.font);
        details.push(result.details);
        fileCount += result.font.files.length;
        binaryBytes += result.binaryBytes;
      } catch (error) {
        skipped['invalid-family'] = (skipped['invalid-family'] || 0) + 1;
        if (invalidFamilyErrors.length < 30) {
          invalidFamilyErrors.push({
            family: entry.name,
            reason: error instanceof Error ? error.name + ': ' + error.message : 'Unknown import error'
          });
        }
      }
    }
  }
  fonts.sort((a,b) => a.family.localeCompare(b.family, 'en'));
  details.sort((a,b) => a.family.localeCompare(b.family, 'en'));
  return { fonts, details, skipped, skippedFamilySamples, invalidFamilyErrors, fileCount, binaryBytes };
}
export function verifyPinnedSource(sourceRoot) {
  let actual = '';
  try { actual = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); }
  catch (error) { fail('cannot read Google Fonts submodule revision: ' + error.message); }
  if (actual !== GOOGLE_FONTS_REVISION) fail('Google Fonts source revision ' + actual + ' does not match pinned revision ' + GOOGLE_FONTS_REVISION + '.');
  return actual;
}
function publishDirectory(stagingRoot, outputRoot) {
  const target = path.resolve(outputRoot);
  const parent = path.dirname(target);
  const basename = path.basename(target);
  fs.mkdirSync(parent, { recursive: true });

  let backupRoot = '';
  if (fs.existsSync(target)) {
    backupRoot = fs.mkdtempSync(path.join(parent, '.' + basename + '.backup-'));
    fs.rmdirSync(backupRoot);
    fs.renameSync(target, backupRoot);
  }

  try {
    fs.renameSync(stagingRoot, target);
  } catch (error) {
    if (backupRoot && fs.existsSync(backupRoot) && !fs.existsSync(target)) {
      fs.renameSync(backupRoot, target);
    }
    throw error;
  }

  if (backupRoot) fs.rmSync(backupRoot, { recursive: true, force: true });
}

export async function importGoogleFonts({ sourceRoot, outputRoot, dryRun = false, allowUnpinned = false, includeIosevka = false } = {}) {
  if (!sourceRoot || !fs.existsSync(sourceRoot)) fail('Google Fonts source is missing: ' + sourceRoot);
  if (!outputRoot) fail('an output directory is required.');
  if (!allowUnpinned) verifyPinnedSource(sourceRoot);

  const { importSILFonts } = await import('./import-sil-fonts.mjs');
  const { importMicrosoftOpenFonts } = await import('./import-microsoft-open-fonts.mjs');
  const { importMicrosoftSkeena } = await import('./import-microsoft-skeena.mjs');
  const { importIntelOneMono } = await import('./import-intel-one-mono.mjs');
  const { importHack } = await import('./import-hack.mjs');
  const { importMapleMono } = await import('./import-maple-mono.mjs');
  const { importSILLibrary } = await import('./import-sil-library.mjs');
  const { importNotoCJK } = await import('./import-noto-cjk.mjs');
  const { importSunghyunSans } = await import('./import-sunghyun-sans.mjs');
  const { importMonaspace } = await import('./import-monaspace.mjs');
  const { importIosevka } = await import('./import-iosevka.mjs');
  if (dryRun) {
    const google = scanGoogleFonts(sourceRoot, outputRoot, { dryRun: true });
    if (google.fonts.length < 1900) {
      fail('only ' + google.fonts.length + ' Google Fonts families passed; expected at least 1,900. Skip counts: ' +
        JSON.stringify(google.skipped) + '. Sample invalid families: ' +
        JSON.stringify((google.invalidFamilyErrors || []).slice(0, 12)) + '.');
    }
    const sil = await importSILFonts({ outputRoot, catalogueFonts: google.fonts, dryRun: true, requireAll: true });
    const replaced = new Set(sil.replacedFamilies);
    const fontsBeforeMicrosoft = google.fonts.filter(font => !replaced.has(font.family)).concat(sil.fonts);
    const microsoft = importMicrosoftOpenFonts({
      sourceRoot: path.join(ROOT, 'vendor', 'microsoft-cascadia-code'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft,
      dryRun: true,
      requireAll: true
    });
    const microsoftSkeena = await importMicrosoftSkeena({
      sourceRoot: path.join(ROOT, 'vendor', 'microsoft-skeena'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts),
      dryRun: true,
      requireAll: true
    });
    const intelOneMono = await importIntelOneMono({
      sourceRoot: path.join(ROOT, 'vendor', 'intel-one-mono'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts),
      dryRun: true,
      requireAll: true
    });
    const hack = importHack({
      sourceRoot: path.join(ROOT, 'vendor', 'hack'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts),
      dryRun: true,
      requireAll: true
    });
    const mapleMono = importMapleMono({
      sourceRoot: path.join(ROOT, 'vendor', 'maple-font'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts),
      dryRun: true,
      requireAll: true
    });
    const notoCjk = importNotoCJK({
      sourceRoot: path.join(ROOT, 'vendor', 'noto-cjk'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts),
      dryRun: true,
      requireAll: true
    });
    const sunghyunSans = importSunghyunSans({
      sourceRoot: path.join(ROOT, 'vendor', 'sunghyun-sans'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts, notoCjk.fonts),
      dryRun: true,
      requireAll: true
    });
    const monaspace = importMonaspace({
      sourceRoot: path.join(ROOT, 'vendor', 'monaspace'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts, notoCjk.fonts, sunghyunSans.fonts),
      dryRun: true,
      requireAll: true
    });
    const iosevka = includeIosevka ? await importIosevka({
      sourceRoot: path.join(ROOT, 'vendor', 'iosevka'),
      outputRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts, notoCjk.fonts, sunghyunSans.fonts, monaspace.fonts),
      dryRun: true,
      requireAll: true
    }) : { fonts: [], details: [], imported: [], skipped: [], familyCount: 0, fileCount: 0, binaryBytes: 0 };
    const detailsBeforeSILLibrary = google.details.filter(item => !replaced.has(item.family)).concat(sil.details, microsoft.details, microsoftSkeena.details, intelOneMono.details, hack.details, mapleMono.details, notoCjk.details, sunghyunSans.details, monaspace.details, iosevka.details);
    const fontsBeforeSILLibrary = fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts, notoCjk.fonts, sunghyunSans.fonts, monaspace.fonts, iosevka.fonts);
    const silLibrary = importSILLibrary({
      sourceRoot: path.join(ROOT, 'vendor', 'sil-font-library'),
      outputRoot,
      catalogueFonts: fontsBeforeSILLibrary,
      catalogueDetails: detailsBeforeSILLibrary,
      dryRun: true
    });
    const fontMap = new Map(fontsBeforeSILLibrary.map(font => [font.id, font]));
    silLibrary.fonts.forEach(font => fontMap.set(font.id, font));
    const fonts = [...fontMap.values()].sort((a, b) => a.family.localeCompare(b.family, 'en'));
    return {
      source: 'https://github.com/google/fonts',
      sourceRevision: GOOGLE_FONTS_REVISION,
      retrievedAt: '2026-11-24',
      familyCount: fonts.length,
      fileCount: fonts.reduce((sum, font) => sum + font.files.length, 0),
      binaryBytes: google.binaryBytes + sil.binaryBytes + microsoft.binaryBytes + microsoftSkeena.binaryBytes + intelOneMono.binaryBytes + hack.binaryBytes + mapleMono.binaryBytes + notoCjk.binaryBytes + sunghyunSans.binaryBytes + monaspace.binaryBytes + iosevka.binaryBytes + silLibrary.binaryBytes,
      skipped: google.skipped,
      supplementalSources: {
        sil: { imported: sil.imported, skipped: sil.skipped },
        microsoftOpenFonts: { imported: microsoft.imported, skipped: microsoft.skipped },
        microsoftSkeena: {
          familyCount: microsoftSkeena.familyCount,
          fileCount: microsoftSkeena.fileCount,
          binaryBytes: microsoftSkeena.binaryBytes,
          imported: microsoftSkeena.imported,
          skipped: microsoftSkeena.skipped,
          manifest: 'sources/microsoft-skeena.json'
        },
        intelOneMono: {
          familyCount: intelOneMono.familyCount,
          fileCount: intelOneMono.fileCount,
          binaryBytes: intelOneMono.binaryBytes,
          imported: intelOneMono.imported,
          skipped: intelOneMono.skipped,
          manifest: 'sources/intel-one-mono.json'
        },
        hack: {
          familyCount: hack.familyCount,
          fileCount: hack.fileCount,
          binaryBytes: hack.binaryBytes,
          imported: hack.imported,
          skipped: hack.skipped,
          manifest: 'sources/hack.json'
        },
        mapleMono: {
          familyCount: mapleMono.familyCount,
          fileCount: mapleMono.fileCount,
          binaryBytes: mapleMono.binaryBytes,
          imported: mapleMono.imported,
          skipped: mapleMono.skipped,
          manifest: 'sources/maple-mono.json'
        },
        notoCjk: {
          familyCount: notoCjk.familyCount,
          fileCount: notoCjk.fileCount,
          binaryBytes: notoCjk.binaryBytes,
          imported: notoCjk.imported,
          skipped: notoCjk.skipped,
          manifest: 'sources/noto-cjk.json'
        },
        sunghyunSans: {
          familyCount: sunghyunSans.familyCount,
          fileCount: sunghyunSans.fileCount,
          binaryBytes: sunghyunSans.binaryBytes,
          imported: sunghyunSans.imported,
          skipped: sunghyunSans.skipped,
          manifest: 'sources/sunghyun-sans.json'
        },
        monaspace: {
          familyCount: monaspace.familyCount,
          fileCount: monaspace.fileCount,
          binaryBytes: monaspace.binaryBytes,
          imported: monaspace.imported,
          skipped: monaspace.skipped,
          manifest: 'sources/monaspace.json'
        },
        iosevka: {
          included: includeIosevka,
          familyCount: iosevka.familyCount,
          fileCount: iosevka.fileCount,
          binaryBytes: iosevka.binaryBytes,
          imported: iosevka.imported,
          skipped: iosevka.skipped,
          manifest: 'sources/iosevka.json'
        },
        silLibrary: {
          familyCount: silLibrary.familyCount,
          fileCount: silLibrary.fileCount,
          binaryBytes: silLibrary.binaryBytes,
          importedFolders: silLibrary.importedFolders,
          skipped: silLibrary.skipped,
          manifest: 'sources/sil-library.json'
        }
      }
    };
  }

  const target = path.resolve(outputRoot);
  const parent = path.dirname(target);
  const basename = path.basename(target);
  fs.mkdirSync(parent, { recursive: true });
  const stagingRoot = fs.mkdtempSync(path.join(parent, '.' + basename + '.staging-'));

  try {
    const google = scanGoogleFonts(sourceRoot, stagingRoot, { dryRun: false });
    if (google.fonts.length < 1900) {
      fail('only ' + google.fonts.length + ' Google Fonts families passed the licence and binary checks; expected at least 1,900.');
    }

    const sil = await importSILFonts({
      outputRoot: stagingRoot,
      catalogueFonts: google.fonts,
      dryRun: false,
      requireAll: true
    });
    const replaced = new Set(sil.replacedFamilies);
    const fontsBeforeMicrosoft = google.fonts.filter(font => !replaced.has(font.family)).concat(sil.fonts);
    const microsoft = importMicrosoftOpenFonts({
      sourceRoot: path.join(ROOT, 'vendor', 'microsoft-cascadia-code'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft,
      dryRun: false,
      requireAll: true
    });
    const microsoftSkeena = await importMicrosoftSkeena({
      sourceRoot: path.join(ROOT, 'vendor', 'microsoft-skeena'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts),
      dryRun: false,
      requireAll: true
    });
    const intelOneMono = await importIntelOneMono({
      sourceRoot: path.join(ROOT, 'vendor', 'intel-one-mono'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts),
      dryRun: false,
      requireAll: true
    });
    const hack = importHack({
      sourceRoot: path.join(ROOT, 'vendor', 'hack'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts),
      dryRun: false,
      requireAll: true
    });
    const mapleMono = importMapleMono({
      sourceRoot: path.join(ROOT, 'vendor', 'maple-font'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts),
      dryRun: false,
      requireAll: true
    });
    const notoCjk = importNotoCJK({
      sourceRoot: path.join(ROOT, 'vendor', 'noto-cjk'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts),
      dryRun: false,
      requireAll: true
    });
    const sunghyunSans = importSunghyunSans({
      sourceRoot: path.join(ROOT, 'vendor', 'sunghyun-sans'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts, notoCjk.fonts),
      dryRun: false,
      requireAll: true
    });
    const monaspace = importMonaspace({
      sourceRoot: path.join(ROOT, 'vendor', 'monaspace'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts, notoCjk.fonts, sunghyunSans.fonts),
      dryRun: false,
      requireAll: true
    });
    const iosevka = includeIosevka ? await importIosevka({
      sourceRoot: path.join(ROOT, 'vendor', 'iosevka'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts, notoCjk.fonts, sunghyunSans.fonts, monaspace.fonts),
      dryRun: false,
      requireAll: true
    }) : { fonts: [], details: [], imported: [], skipped: [], familyCount: 0, fileCount: 0, binaryBytes: 0 };
    const detailsBeforeSILLibrary = google.details.filter(item => !replaced.has(item.family)).concat(sil.details, microsoft.details, microsoftSkeena.details, intelOneMono.details, hack.details, mapleMono.details, notoCjk.details, sunghyunSans.details, monaspace.details, iosevka.details);
    const fontsBeforeSILLibrary = fontsBeforeMicrosoft.concat(microsoft.fonts, microsoftSkeena.fonts, intelOneMono.fonts, hack.fonts, mapleMono.fonts, notoCjk.fonts, sunghyunSans.fonts, monaspace.fonts, iosevka.fonts);
    const silLibrary = importSILLibrary({
      sourceRoot: path.join(ROOT, 'vendor', 'sil-font-library'),
      outputRoot: stagingRoot,
      catalogueFonts: fontsBeforeSILLibrary,
      catalogueDetails: detailsBeforeSILLibrary,
      dryRun: false
    });
    const fontMap = new Map(fontsBeforeSILLibrary.map(font => [font.id, font]));
    silLibrary.fonts.forEach(font => fontMap.set(font.id, font));
    const fonts = [...fontMap.values()].sort((a, b) => a.family.localeCompare(b.family, 'en'));
    const detailsMap = new Map(detailsBeforeSILLibrary.map(detail => [detail.id, detail]));
    silLibrary.details.forEach(detail => detailsMap.set(detail.id, detail));
    const details = [...detailsMap.values()].sort((a, b) => a.family.localeCompare(b.family, 'en'));
    const fileCount = fonts.reduce((sum, font) => sum + font.files.length, 0);
    const manifest = {
      source: 'https://github.com/google/fonts',
      sourceRevision: GOOGLE_FONTS_REVISION,
      retrievedAt: '2026-11-24',
      familyCount: fonts.length,
      fileCount,
      binaryBytes: google.binaryBytes + sil.binaryBytes + microsoft.binaryBytes + microsoftSkeena.binaryBytes + intelOneMono.binaryBytes + hack.binaryBytes + mapleMono.binaryBytes + notoCjk.binaryBytes + sunghyunSans.binaryBytes + monaspace.binaryBytes + iosevka.binaryBytes + silLibrary.binaryBytes,
      skipped: google.skipped,
      supplementalSources: {
        sil: {
          familyCount: sil.familyCount,
          fileCount: sil.fileCount,
          binaryBytes: sil.binaryBytes,
          imported: sil.imported,
          skipped: sil.skipped,
          manifest: 'sources/sil-open-fonts.json'
        },
        microsoftOpenFonts: {
          familyCount: microsoft.familyCount,
          fileCount: microsoft.fileCount,
          binaryBytes: microsoft.binaryBytes,
          imported: microsoft.imported,
          skipped: microsoft.skipped,
          manifest: 'sources/microsoft-open-fonts.json'
        },
        microsoftSkeena: {
          familyCount: microsoftSkeena.familyCount,
          fileCount: microsoftSkeena.fileCount,
          binaryBytes: microsoftSkeena.binaryBytes,
          imported: microsoftSkeena.imported,
          skipped: microsoftSkeena.skipped,
          manifest: 'sources/microsoft-skeena.json'
        },
        intelOneMono: {
          familyCount: intelOneMono.familyCount,
          fileCount: intelOneMono.fileCount,
          binaryBytes: intelOneMono.binaryBytes,
          imported: intelOneMono.imported,
          skipped: intelOneMono.skipped,
          manifest: 'sources/intel-one-mono.json'
        },
        hack: {
          familyCount: hack.familyCount,
          fileCount: hack.fileCount,
          binaryBytes: hack.binaryBytes,
          imported: hack.imported,
          skipped: hack.skipped,
          manifest: 'sources/hack.json'
        },
        mapleMono: {
          familyCount: mapleMono.familyCount,
          fileCount: mapleMono.fileCount,
          binaryBytes: mapleMono.binaryBytes,
          imported: mapleMono.imported,
          skipped: mapleMono.skipped,
          manifest: 'sources/maple-mono.json'
        },
        notoCjk: {
          familyCount: notoCjk.familyCount,
          fileCount: notoCjk.fileCount,
          binaryBytes: notoCjk.binaryBytes,
          imported: notoCjk.imported,
          skipped: notoCjk.skipped,
          manifest: 'sources/noto-cjk.json'
        },
        sunghyunSans: {
          familyCount: sunghyunSans.familyCount,
          fileCount: sunghyunSans.fileCount,
          binaryBytes: sunghyunSans.binaryBytes,
          imported: sunghyunSans.imported,
          skipped: sunghyunSans.skipped,
          manifest: 'sources/sunghyun-sans.json'
        },
        monaspace: {
          familyCount: monaspace.familyCount,
          fileCount: monaspace.fileCount,
          binaryBytes: monaspace.binaryBytes,
          imported: monaspace.imported,
          skipped: monaspace.skipped,
          manifest: 'sources/monaspace.json'
        },
        iosevka: {
          included: includeIosevka,
          familyCount: iosevka.familyCount,
          fileCount: iosevka.fileCount,
          binaryBytes: iosevka.binaryBytes,
          imported: iosevka.imported,
          skipped: iosevka.skipped,
          manifest: 'sources/iosevka.json'
        },
        silLibrary: {
          familyCount: silLibrary.familyCount,
          fileCount: silLibrary.fileCount,
          binaryBytes: silLibrary.binaryBytes,
          importedFolders: silLibrary.importedFolders,
          skipped: silLibrary.skipped,
          manifest: 'sources/sil-library.json'
        }
      }
    };
    fs.mkdirSync(path.join(stagingRoot, 'catalogue'), { recursive: true });
    fs.writeFileSync(path.join(stagingRoot, 'catalogue', 'fonts.json'), JSON.stringify({ schemaVersion: 1, fonts: withDiscoveryMetadata(fonts, details) }, null, 2) + '\n');
    fs.writeFileSync(path.join(stagingRoot, 'catalogue', 'font-details.json'), JSON.stringify({ schemaVersion: 1, families: details }, null, 2) + '\n');
    fs.writeFileSync(path.join(stagingRoot, 'fonts.css'), fonts.flatMap(font => font.files.map(file => cssRule(font.family, file))).join('\n\n') + '\n');
    fs.writeFileSync(path.join(stagingRoot, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

    const verified = verifyCatalogue({ rootDir: stagingRoot });
    if (verified.fontCount !== fonts.length || verified.fileCount !== fileCount) {
      fail('staged catalogue counts do not match the combined Google, Microsoft-open, SIL, Noto CJK, Sunghyun Sans, Monaspace, optional Iosevka and SIL Global import results.');
    }

    publishDirectory(stagingRoot, target);
    return manifest;
  } finally {
    fs.rmSync(stagingRoot, { recursive: true, force: true });
  }
}
async function main(args) {
  const options = {
    sourceRoot: path.join(ROOT, 'vendor', 'google-fonts'),
    outputRoot: path.join(ROOT, 'generated', 'google-fonts'),
    dryRun: false,
    allowUnpinned: false,
    includeIosevka: false
  };
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--source') options.sourceRoot = path.resolve(args[++index] || '');
    else if (args[index] === '--output') options.outputRoot = path.resolve(args[++index] || '');
    else if (args[index] === '--dry-run') options.dryRun = true;
    else if (args[index] === '--allow-unpinned') options.allowUnpinned = true;
    else if (args[index] === '--include-iosevka') options.includeIosevka = true;
    else fail('unknown argument ' + args[index]);
  }
  if (!options.dryRun) {
    const relative = path.relative(ROOT, options.outputRoot);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) fail('output must be a child of the repository root.');
  }
  const result = await importGoogleFonts(options);
  process.stdout.write(JSON.stringify({ ...result, dryRun: options.dryRun }, null, 2) + '\n');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { process.stderr.write(error.message + '\n'); process.exitCode = 1; });
}
