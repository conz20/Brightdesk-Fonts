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

function validFontSignature(bytes, extension) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 4) return false;
  const signature = bytes.subarray(0, 4);
  const text = signature.toString('latin1');
  switch (extension.toLowerCase()) {
    case 'ttf':
    case 'otf':
      // OpenType/TrueType sfnt signatures: 0x00010000, CFF OpenType,
      // legacy Apple TrueType and Type 1 sfnt containers.
      return signature.equals(Buffer.from([0x00, 0x01, 0x00, 0x00])) ||
        ['OTTO', 'true', 'typ1'].includes(text);
    case 'ttc':
      return text === 'ttcf';
    case 'woff':
      return text === 'wOFF';
    case 'woff2':
      return text === 'wOF2';
    default:
      return false;
  }
}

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
  if (!raw.startsWith('https://')) fail(`${label} must be a valid HTTPS URL using the exact lowercase HTTPS scheme.`);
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
    if (tag === 'wght' && Math.round(axis.default) !== face.weight) {
      fail(`${label}.wght axis default must round to the face weight.`);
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
  const reservedDeviceNames = new Set(['CON', 'PRN', 'AUX', 'NUL']);
  const hasUnsafeSegment = segments.some(segment => {
    if (segment.endsWith('.') || segment.endsWith(' ')) return true;
    if ([...segment].some(character => {
      const code = character.codePointAt(0);
      return ['%', '?', '#', ':', '<', '>', '"', '|', '*'].includes(character)
        || character === String.fromCharCode(92) || code < 0x20 || code === 0x7f;
    })) return true;
    const stem = segment.split('.')[0].replace(/[ .]+$/g, '').toUpperCase();
    return reservedDeviceNames.has(stem) || /^(?:COM|LPT)[1-9¹²³]$/.test(stem);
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

function reservedFontNamesFromLicenseText(value) {
  const normalized = value.replace(/\r\n?/g, '\n');
  const preamble = normalized.split(/SIL OPEN FONT LICENSE(?:,?\s+Version\s+|\s+v)\s*1\.[01]/i)[0] || '';
  const names = [];

  // Some notices wrap between "with" and "Reserved Font Names".
  for (const line of preamble.replace(/\bwith[ \t]*\n[ \t]*(?=Reserved Font Name)/gi, 'with ').split('\n')) {
    const own = /^\s*["“‘']([^"”’']+)["”’']\s+(?:is\s+a|are)\s+Reserved\s+Font\s+Names?\b/i.exec(line);
    if (own) { names.push(own[1].trim()); continue; }
    const match = /with\s+Reserved Font Names?\s*(.*)$/i.exec(line);
    if (!match) continue;
    const suffix = match[1].trim();
    const quotedNames = [...suffix.matchAll(/["“‘']([^"”’']+)["”’']/g)]
      .map(item => item[1].trim())
      .filter(Boolean);
    if (quotedNames.length) {
      names.push(...quotedNames);
    } else {
      const unquotedName = suffix.replace(/[.]\s*$/, '').trim();
      if (unquotedName) names.push(unquotedName);
    }
  }
  return [...new Set(names)];
}

function compareNameLists(actual, expected, label) {
  const normalise = values => [...values].sort((left, right) => left.localeCompare(right, 'en'));
  if (JSON.stringify(normalise(actual)) !== JSON.stringify(normalise(expected))) {
    fail(label + ' Reserved Font Name values do not match between the licence text and generated face details.');
  }
}

function validateLicenseText(spdxId, text, reservedFontName, label) {
  const normalized = text.replace(/\r\n?/g, '\n');
  let requiredTerms = [];

  if (spdxId === 'OFL-1.1' || spdxId === 'OFL-1.1-no-RFN') {
    requiredTerms = [
      [/SIL OPEN FONT LICENSE/i, 'the OFL title'],
      [/\b(?:Version\s+|v)\s*1\.1\b/i, 'the OFL 1.1 version'],
      [/^[ \t]*(?:#{1,6}[ \t]*)?PREAMBLE[ \t]*$/mi, 'the OFL preamble'],
      [/^[ \t]*(?:#{1,6}[ \t]*)?DEFINITIONS[ \t]*$/mi, 'the OFL definitions'],
      [/^[ \t]*(?:#{1,6}[ \t]*)?PERMISSION & CONDITIONS[ \t]*$/mi, 'the OFL permission and conditions'],
      [/^[ \t]*(?:#{1,6}[ \t]*)?TERMINATION[ \t]*$/mi, 'the OFL termination clause'],
      [/^[ \t]*(?:#{1,6}[ \t]*)?DISCLAIMER[ \t]*$/mi, 'the OFL disclaimer'],
      [/Permission is hereby granted, free of charge/i, 'the OFL grant of permission'],
      [/THE FONT SOFTWARE IS PROVIDED ["']AS IS["']/i, 'the OFL warranty disclaimer'],
      [/Neither\s+the\s+Font\s+Software\s+nor\s+any\s+of\s+its\s+individual\s+components,\s*in\s+Original\s+or\s+Modified\s+Versions,\s+may\s+be\s+sold\s+by\s+itself\./i, 'the complete OFL separate-sale restriction'],
      [/Original\s+or\s+Modified\s+Versions\s+of\s+the\s+Font\s+Software\s+may\s+be\s+bundled,\s+redistributed\s+and\/or\s+sold\s+with\s+any\s+software,\s+provided\s+that\s+each\s+copy\s+contains\s+the\s+above\s+copyright\s+notice\s+and\s+this\s+license\./i, 'the complete OFL software-bundling and notice condition'],
      [/The\s+name\(s\)\s+of\s+the\s+Copyright\s+Holder\(s\)\s+or\s+the\s+Author\(s\)\s+of\s+the\s+Font\s+Software\s+shall\s+not\s+be\s+used\s+to\s+promote,\s+endorse\s+or\s+advertise\s+any\s+Modified\s+Version/i, 'the complete OFL contributor-promotion restriction'],
      [/The\s+Font\s+Software,\s+modified\s+or\s+unmodified,\s+in\s+part\s+or\s+in\s+whole,\s+must\s+be\s+distributed\s+entirely\s+under\s+this\s+license,\s+and\s+must\s+not\s+be\s+distributed\s+under\s+any\s+other\s+license\./i, 'the complete OFL same-licence redistribution condition']
    ];
    if (spdxId === 'OFL-1.1') {
      requiredTerms.push([
        /No\s+Modified\s+Version\s+of\s+the\s+Font\s+Software\s+may\s+use\s+the\s+Reserved\s+Font\s+Name\(s\)\s+unless\s+explicit\s+written\s+permission\s+is\s+granted\s+by\s+the\s+corresponding\s+Copyright\s+Holder\./i,
        'the complete OFL Reserved Font Name condition'
      ]);
    }
  } else if (spdxId === 'OFL-1.0') {
    requiredTerms = [
      [/SIL OPEN FONT LICENSE,?\s+Version\s+1\.0\b/i, 'the OFL 1.0 title and version'],
      [/^[ \t]*PREAMBLE[ \t]*$/m, 'the OFL preamble'],
      [/^[ \t]*DEFINITIONS[ \t]*$/m, 'the OFL definitions'],
      [/^[ \t]*PERMISSION & CONDITIONS[ \t]*$/m, 'the OFL permission and conditions'],
      [/^[ \t]*TERMINATION[ \t]*$/m, 'the OFL termination clause'],
      [/^[ \t]*DISCLAIMER[ \t]*$/m, 'the OFL disclaimer'],
      [/Permission is hereby granted, free of charge/i, 'the OFL grant of permission'],
      [/Neither the Font Software nor any of its individual components, in Standard or Modified Versions, may be sold by itself\./i, 'the complete OFL 1.0 separate-sale restriction'],
      [/Standard or Modified Versions of the Font Software may be bundled, redistributed and sold with any software, provided that each copy contains the above copyright notice and this license\./i, 'the complete OFL 1.0 software-bundling and notice condition'],
      [/No Modified Version of the Font Software may use the Reserved Font Name\(s\), in part or in whole, unless explicit written permission is granted by the Copyright Holder\./i, 'the complete OFL 1.0 Reserved Font Name condition'],
      [/The name\(s\) of the Copyright Holder or the Author\(s\) of the Font Software shall not be used to promote, endorse or advertise any Modified Version/i, 'the complete OFL 1.0 contributor-promotion restriction'],
      [/The Font Software, modified or unmodified, in part or in whole, must be distributed using this license, and may not be distributed under any other license\./i, 'the complete OFL 1.0 same-licence redistribution condition'],
      [/THE FONT SOFTWARE IS PROVIDED ["']AS IS["']/i, 'the OFL warranty disclaimer']
    ];
  } else if (spdxId === 'Apache-2.0') {
    requiredTerms = [
      [/^[ \t]*Apache License[ \t]*$/m, 'the Apache License title'],
      [/^[ \t]*Version 2\.0,\s*January 2004[ \t]*$/m, 'the Apache License 2.0 version'],
      [/^[ \t]*TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION[ \t]*$/m, 'the Apache terms heading'],
      [/^[ \t]*1\.\s+Definitions\./m, 'Apache Section 1 Definitions'],
      [/^[ \t]*2\.\s+Grant of Copyright License\./m, 'Apache Section 2 copyright grant'],
      [/^[ \t]*3\.\s+Grant of Patent License\./m, 'Apache Section 3 patent grant'],
      [/^[ \t]*4\.\s+Redistribution\./m, 'Apache Section 4 redistribution terms'],
      [/^[ \t]*5\.\s+Submission of Contributions\./m, 'Apache Section 5 contributions terms'],
      [/^[ \t]*6\.\s+Trademarks\./m, 'Apache Section 6 trademark terms'],
      [/^[ \t]*7\.\s+Disclaimer of Warranty\./m, 'Apache Section 7 warranty disclaimer'],
      [/^[ \t]*8\.\s+Limitation of Liability\./m, 'Apache Section 8 limitation of liability'],
      [/^[ \t]*9\.\s+Accepting Warranty or Additional Liability\./m, 'Apache Section 9 additional liability terms'],
      [/END OF TERMS AND CONDITIONS/i, 'the Apache end-of-terms marker'],
      [/a copy of this License/i, 'the Apache redistribution requirement to provide the licence'],
      [/modified files to carry prominent notices stating that You changed the files/i, 'the Apache modified-file notice condition'],
      [/retain, in the Source form/i, 'the Apache retained-notices condition'],
      [/"Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the License\./i, 'the complete Apache Licensor definition'],
      [/"Legal Entity" shall mean the union of the acting entity and all other entities that control, are controlled by, or are under common control with that entity\./i, 'the complete Apache Legal Entity definition'],
      [/"You" \(or "Your"\) shall mean an individual or Legal Entity exercising permissions granted by this License\./i, 'the complete Apache recipient definition'],
      [/"Source" form shall mean the preferred form for making modifications/i, 'the Apache Source and Object definitions'],
      [/"Work" shall mean the work of authorship, whether in Source or Object form/i, 'the Apache Work definition'],
      [/"Derivative Works" shall mean any work, whether in Source or Object form/i, 'the Apache Derivative Works definition'],
      [/"Contribution" shall mean any work of authorship, including the original version of the Work and any modifications or additions to that Work or Derivative Works thereof/i, 'the Apache Contribution definition'],
      [/"Contributor" shall mean Licensor and any individual or Legal Entity/i, 'the Apache Contributor definition'],
      [/each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare Derivative Works of, publicly display, publicly perform, sublicense, and distribute the Work and such Derivative Works in Source or Object form\./i, 'the complete Apache copyright grant'],
      [/each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable \(except as stated in this section\) patent license/i, 'the complete Apache patent grant'],
      [/If You institute patent litigation against any entity.*?then any patent licenses granted to You under this License for that Work shall terminate as of the date such litigation is filed\./i, 'the Apache patent-termination condition'],
      [/If the Work includes a "NOTICE" text file as part of its distribution.*?cannot be construed as modifying the License\./i, 'the complete Apache NOTICE-file attribution condition'],
      [/Unless required by applicable law or agreed to in writing, Licensor provides the Work.*?assume any risks associated with Your exercise of permissions under this License\./i, 'the complete Apache warranty disclaimer'],
      [/In no event and under no legal theory, whether in tort \(including negligence\), contract, or otherwise.*?even if such Contributor has been advised of the possibility of such damages\./i, 'the complete Apache limitation of liability'],
      [/While redistributing the Work or Derivative Works thereof, You may choose to offer.*?by reason of your accepting any such warranty or additional liability\./i, 'the complete Apache additional-liability terms'],
      [/any Contribution intentionally submitted for inclusion in the Work by You to the Licensor shall be under the terms and conditions of this License, without any additional terms or conditions\./i, 'the Apache contribution-submission condition'],
      [/This License does not grant permission to use the trade names, trademarks, service marks, or product names of the Licensor/i, 'the Apache trademark restriction'],
      [/APPENDIX: How to apply the Apache License to your work/i, 'the Apache application appendix']
    ];
  } else if (spdxId === 'UFL-1.0') {
    requiredTerms = [
      [/UBUNTU FONT LICEN[CS]E Version 1\.0/i, 'the Ubuntu Font Licence 1.0 title'],
      [/^[ \t]*PREAMBLE[ \t]*$/m, 'the Ubuntu Font Licence preamble'],
      [/^[ \t]*DEFINITIONS[ \t]*$/m, 'the Ubuntu Font Licence definitions'],
      [/^[ \t]*PERMISSION & CONDITIONS[ \t]*$/m, 'the Ubuntu Font Licence permission and conditions'],
      [/^[ \t]*TERMINATION[ \t]*$/m, 'the Ubuntu Font Licence termination clause'],
      [/^[ \t]*DISCLAIMER[ \t]*$/m, 'the Ubuntu Font Licence disclaimer'],
      [/This licence allows the licensed fonts to be used, studied, modified and redistributed freely/i, 'the Ubuntu Font Licence scope statement'],
      [/Permission is hereby granted, free of charge/i, 'the Ubuntu Font Licence grant of permission'],
      [/Each copy of the Font Software must contain the above copyright notice and this licence/i, 'the Ubuntu Font Licence copyright and licence retention condition'],
      [/The font name complies with the following:/i, 'the Ubuntu Font Licence font-naming rules heading'],
      [/\(a\) The Original Version must retain its name, unmodified\./i, 'the Ubuntu Font Licence original-name condition'],
      [/\(b\) Modified Versions which are Substantially Changed must be renamed to avoid use of the name of the Original Version or similar names entirely\./i, 'the Ubuntu Font Licence substantially-changed renaming condition'],
      [/\(c\) Modified Versions which are not Substantially Changed must be renamed to both \(i\) retain the name of the Original Version and \(ii\) add additional naming elements to distinguish the Modified Version from the Original Version\./i, 'the Ubuntu Font Licence minor-change renaming condition'],
      [/with "derivative X" where X represents the name of the new work, appended to that name\./i, 'the Ubuntu Font Licence derivative naming format'],
      [/The name\(s\) of the Copyright Holder\(s\) and any contributor to the Font Software shall not be used to promote, endorse or advertise any Modified Version/i, 'the Ubuntu Font Licence contributor promotion restriction'],
      [/except \(i\) as required by this licence, \(ii\) to acknowledge the contribution\(s\) of the Copyright Holder\(s\) or \(iii\) with their explicit written permission\./i, 'the Ubuntu Font Licence permitted promotion exceptions'],
      [/any version of the Font Software extracted from a document created using the Font Software may only be distributed under this licence\./i, 'the Ubuntu Font Licence extracted-font redistribution condition'],
      [/Modified Versions which are Substantially Changed must be renamed/i, 'the Ubuntu Font Licence substantially-changed naming condition'],
      [/The Font Software, modified or unmodified, in part or in whole, must be distributed entirely under this licence/i, 'the Ubuntu Font Licence redistribution condition'],
      [/This licence becomes null and void if any of the above conditions are not met/i, 'the Ubuntu Font Licence termination wording'],
      [/THE FONT SOFTWARE IS PROVIDED ["']AS IS["']/i, 'the Ubuntu Font Licence warranty disclaimer'],
      [/The requirement for fonts to remain under this licence does not require any document created using the fonts or their derivatives to be published under this licence, as long as the primary purpose of the document is not to be a vehicle for the distribution of the fonts\./i, 'the complete Ubuntu Font Licence document-purpose exception'],
      [/To "Propagate" a work means to do anything with it that, without permission, would make you directly or secondarily liable for infringement under applicable copyright law, except executing it on a computer or modifying a private copy\./i, 'the complete Ubuntu Font Licence Propagate definition'],
      [/Propagation includes copying, distribution \(with or without modification and with or without charging a redistribution fee\), making available to the public, and in some countries other activities as well\./i, 'the complete Ubuntu Font Licence propagation scope'],
      [/THE FONT SOFTWARE IS PROVIDED ["']AS IS["'], WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT\. IN NO EVENT SHALL THE COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE\./i, 'the complete Ubuntu Font Licence disclaimer']
    ];
  } else {
    fail(label + '.license.spdxId is not supported by the current font release verifier: ' + spdxId + '.');
  }

  const compact = normalized.replace(/\s+/g, ' ');
  for (const [pattern, description] of requiredTerms) {
    const source = pattern.source.startsWith('^') ? normalized : compact;
    if (!pattern.test(source)) {
      fail(label + '.license.textFile does not contain ' + description + ' required for SPDX ' + spdxId + '.');
    }
  }

  const reservedNames = reservedFontNamesFromLicenseText(normalized);
  if (spdxId === 'OFL-1.1-no-RFN' && reservedNames.length > 0) {
    fail(label + '.license.spdxId OFL-1.1-no-RFN must not declare Reserved Font Names.');
  }
  if ((reservedNames.length > 0) !== reservedFontName) {
    fail(label + '.license.reservedFontName does not match the Reserved Font Name notice in the licence text.');
  }
  return reservedNames;
}

function readFaceDetailsIndex(rootDir, fonts) {
  const detailsPath = path.join(rootDir, 'catalogue', 'font-details.json');
  if (!fs.existsSync(detailsPath)) return null;

  const stat = fs.lstatSync(detailsPath);
  if (stat.isSymbolicLink() || !stat.isFile()) fail('catalogue/font-details.json must be a regular file, not a symbolic link.');
  let details;
  try { details = JSON.parse(fs.readFileSync(detailsPath, 'utf8')); }
  catch (error) { fail('cannot read catalogue/font-details.json: ' + error.message); }

  requireObject(details, 'font details catalogue');
  requireKeys(details, ['schemaVersion', 'families'], ['schemaVersion', 'families'], 'font details catalogue');
  if (details.schemaVersion !== 1 || !Array.isArray(details.families)) {
    fail('catalogue/font-details.json must use schemaVersion 1 and a families array.');
  }

  const byId = new Map();
  for (const [index, family] of details.families.entries()) {
    const label = 'fontDetails.families[' + index + ']';
    requireObject(family, label);
    const id = requireText(family.id, label + '.id');
    if (byId.has(id)) fail('catalogue/font-details.json contains duplicate family ID: ' + id + '.');
    if (!Array.isArray(family.reservedFontNames) ||
        family.reservedFontNames.some(name => typeof name !== 'string' || !name.trim() || name.trim() !== name)) {
      fail(label + '.reservedFontNames must be an array of exact, non-empty names.');
    }
    if (new Set(family.reservedFontNames).size !== family.reservedFontNames.length) {
      fail(label + '.reservedFontNames contains duplicate values.');
    }
    if (family.category !== undefined) requireText(family.category, label + '.category');
    if (family.collections !== undefined) {
      if (!Array.isArray(family.collections) || family.collections.length === 0 ||
          family.collections.some(value => typeof value !== 'string' || !value.trim() || value.trim() !== value)) {
        fail(label + '.collections must be a non-empty array of exact, non-empty names.');
      }
      if (new Set(family.collections).size !== family.collections.length) {
        fail(label + '.collections contains duplicate values.');
      }
      if (family.category && !family.collections.includes(family.category)) {
        fail(label + '.collections must include the primary category.');
      }
    }
    byId.set(id, {
      reservedFontNames: family.reservedFontNames,
      category: family.category,
      collections: family.collections
    });
  }

  const catalogueIds = fonts.map(font => font.id).sort();
  const detailsIds = [...byId.keys()].sort();
  if (JSON.stringify(catalogueIds) !== JSON.stringify(detailsIds)) {
    fail('catalogue/font-details.json family IDs do not match catalogue/fonts.json.');
  }
  return byId;
}

function validateFont(font, index, rootDir, seenIds, registeredFiles, seenBinaryDigests, expectedFaceDetails = null) {
  const label = `fonts[${index}]`;
  requireObject(font, label);
  requireKeys(font, ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files', 'category', 'collections'], ['id', 'family', 'version', 'source', 'license', 'styles', 'scripts', 'files'], label);
  if (font.category !== undefined) requireText(font.category, label + '.category');
  if (font.collections !== undefined) {
    if (!Array.isArray(font.collections) || font.collections.length === 0 ||
        font.collections.some(value => typeof value !== 'string' || !value.trim() || value.trim() !== value)) {
      fail(label + '.collections must be a non-empty array of exact, non-empty names.');
    }
    if (new Set(font.collections).size !== font.collections.length) {
      fail(label + '.collections contains duplicate values.');
    }
    if (font.category && !font.collections.includes(font.category)) {
      fail(label + '.collections must include the primary category.');
    }
  }
  const id = requireText(font.id, `${label}.id`);
  if (!ID_PATTERN.test(id)) fail(`${label}.id must use lowercase letters, numbers and single hyphens.`);
  if (seenIds.has(id)) fail(`duplicate font ID: ${id}`);
  seenIds.add(id);

  requireText(font.family, `${label}.family`);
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
  const licenseTextPath = requireText(font.license.textFile, `${label}.license.textFile`);
  if (!licenseTextPath.toLowerCase().endsWith('.txt')) fail(`${label}.license.textFile must reference a plain-text .txt file.`);
  const licenceText = resolveContainedFile(rootDir, licenseTextPath, 'licenses', `${label}.license.textFile`);
  if (fs.statSync(licenceText).size === 0) fail(`${label}.license.textFile must not be empty.`);
  const licenceTextContent = fs.readFileSync(licenceText, 'utf8');
  let actualReservedFontNames;
  try {
    actualReservedFontNames = validateLicenseText(spdxId, licenceTextContent, font.license.reservedFontName, label);
  } catch (error) {
    error.message += ' (font family: "' + font.family + '"; licence file: "' + licenseTextPath + '")';
    throw error;
  }
  if (expectedFaceDetails !== null) {
    compareNameLists(actualReservedFontNames, expectedFaceDetails.reservedFontNames, label);
    if (font.category !== expectedFaceDetails.category) {
      fail(label + '.category does not match catalogue/font-details.json.');
    }
    if (JSON.stringify(font.collections || null) !== JSON.stringify(expectedFaceDetails.collections || null)) {
      fail(label + '.collections do not match catalogue/font-details.json.');
    }
  }

  if (!Array.isArray(font.styles) || font.styles.length === 0 || font.styles.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.styles must be a non-empty array of style names.`);
  }
  if (font.styles.some(value => value.trim() !== value)) {
    fail(`${label}.styles values must not contain leading or trailing whitespace.`);
  }
  if (new Set(font.styles.map(value => value.toLowerCase())).size !== font.styles.length) fail(`${label}.styles contains duplicate values.`);
  if (!Array.isArray(font.scripts) || font.scripts.length === 0 || font.scripts.some(value => typeof value !== 'string' || !value.trim())) {
    fail(`${label}.scripts must be a non-empty array of script names.`);
  }
  if (font.scripts.some(value => value.trim() !== value)) {
    fail(`${label}.scripts values must not contain leading or trailing whitespace.`);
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
    const assetBytes = fs.readFileSync(asset);
    const digest = createHash('sha256').update(assetBytes).digest('hex');
    if (digest !== file.sha256) fail(`${fileLabel}.sha256 does not match the file contents.`);
    if (!validFontSignature(assetBytes, extension)) {
      fail(`${fileLabel} does not contain a valid ${extension.toUpperCase()} signature.`);
    }
    if (registeredFiles.has(asset)) fail(`font asset is registered more than once: ${assetPath}`);
    const duplicatePath = seenBinaryDigests.get(digest);
    if (duplicatePath) fail(`duplicate font binary: ${assetPath} has the same SHA-256 as ${duplicatePath}.`);
    seenBinaryDigests.set(digest, assetPath);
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

  const faceDetailsById = readFaceDetailsIndex(absoluteRoot, catalogue.fonts);
  const seenIds = new Set();
  const registeredFiles = new Set();
  const seenBinaryDigests = new Map();
  catalogue.fonts.forEach((font, index) => validateFont(
    font, index, absoluteRoot, seenIds, registeredFiles, seenBinaryDigests,
    faceDetailsById ? faceDetailsById.get(font.id) : null
  ));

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
    const args = process.argv.slice(2);
    let rootDir = DEFAULT_ROOT;
    for (let index = 0; index < args.length; index += 1) {
      if (args[index] === '--root') rootDir = path.resolve(args[++index] || '');
      else fail('unknown argument: ' + args[index]);
    }
    const result = verifyCatalogue({ rootDir });
    console.log(`Font catalogue verified: ${result.fontCount} font family/families, ${result.fileCount} redistributable font file(s).`);
    if (result.fontCount === 0) console.log('No font files are bundled. Add one only after its exact licence and redistribution rights have been verified.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
