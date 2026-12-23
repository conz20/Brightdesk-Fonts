#!/usr/bin/env node
/**
 * Build the supplementary free-font pack from pinned publisher repositories.
 *
 * Run `npm run import:release-0.1.0` first. Only families that the release pack
 * does not already contain are kept, so no family is listed twice, and the pack
 * goes through the same catalogue verifier as the release pack.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalFamilyName } from '../src/download-index.mjs';
import { scanGoogleFonts, withDiscoveryMetadata } from './import-google-fonts.mjs';
import { importMapleMono } from './import-maple-mono.mjs';
import { importNotoCJK } from './import-noto-cjk.mjs';
import { importSILLibrary } from './import-sil-library.mjs';
import { importSunghyunSans } from './import-sunghyun-sans.mjs';
import { verifyCatalogue } from './verify-font-catalogue.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RELEASE_PACK = path.join(ROOT, 'generated', 'google-fonts-0.1.0');
const OUTPUT = path.join(ROOT, 'generated', 'free-fonts');
const vendor = name => path.join(ROOT, 'vendor', name);
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/**
 * Google's snapshot ships Tinos without its licence file. The Tinos project
 * publishes the same bytes with the full licence, so the two are joined only
 * after every font file is confirmed identical.
 */
export function importTinos({ googleRoot = vendor('google-fonts'), projectRoot = vendor('tinos'), outputRoot }) {
  const googleFamily = path.join(googleRoot, 'ofl', 'tinos');
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-tinos-'));
  try {
    const family = path.join(staging, 'ofl', 'tinos');
    for (const folder of [family, path.join(staging, 'apache'), path.join(staging, 'ufl')]) fs.mkdirSync(folder, { recursive: true });
    const files = fs.readdirSync(googleFamily).filter(name => name.endsWith('.ttf'));
    if (files.length !== 4) throw new Error('Brightdesk free fonts: Tinos must have exactly four font files.');
    for (const name of files) {
      const source = path.join(googleFamily, name);
      if (digest(source) !== digest(path.join(projectRoot, 'fonts', 'ttf', name))) {
        throw new Error('Brightdesk free fonts: ' + name + ' differs from the Tinos project copy, so its licence cannot be confirmed.');
      }
      fs.copyFileSync(source, path.join(family, name));
    }
    fs.copyFileSync(path.join(googleFamily, 'METADATA.pb'), path.join(family, 'METADATA.pb'));
    fs.copyFileSync(path.join(projectRoot, 'OFL.txt'), path.join(family, 'OFL.txt'));
    const result = scanGoogleFonts(staging, outputRoot);
    if (result.fonts.length !== 1) throw new Error('Brightdesk free fonts: Tinos was not accepted: ' + JSON.stringify(result.skippedFamilySamples));
    return result;
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

const IMPORTERS = [
  ['Tinos', ({ outputRoot }) => importTinos({ outputRoot })],
  ['SIL Global', options => importSILLibrary({ ...options, sourceRoot: vendor('sil-font-library') })],
  ['Noto Sans Mono CJK', options => importNotoCJK({ ...options, sourceRoot: vendor('noto-cjk'), requireAll: true })],
  ['Maple Mono', options => importMapleMono({ ...options, sourceRoot: vendor('maple-font') })],
  ['Sunghyun Sans', options => importSunghyunSans({ ...options, sourceRoot: vendor('sunghyun-sans'), requireAll: true })]
];

export async function importFreeFonts({ releasePack = RELEASE_PACK, outputRoot = OUTPUT, importers = IMPORTERS } = {}) {
  const catalogueFonts = readJson(path.join(releasePack, 'catalogue', 'fonts.json')).fonts;
  const catalogueDetails = readJson(path.join(releasePack, 'catalogue', 'font-details.json')).families;
  const names = new Set(catalogueFonts.map(font => canonicalFamilyName(font.family)));
  const staging = outputRoot + '.staging';
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(path.join(staging, 'catalogue'), { recursive: true });
  const fonts = [];
  const details = [];
  const report = [];
  for (const [source, run] of importers) {
    const scratch = path.join(staging, 'scratch');
    const result = await run({ outputRoot: scratch, catalogueFonts, catalogueDetails });
    const added = result.fonts.filter(font => !names.has(canonicalFamilyName(font.family)));
    for (const font of added) {
      names.add(canonicalFamilyName(font.family));
      for (const relative of [font.license.textFile, ...font.files.map(file => file.path)]) {
        const destination = path.join(staging, relative);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.copyFileSync(path.join(scratch, relative), destination);
      }
      fonts.push(font);
      details.push(result.details.find(item => item.id === font.id));
    }
    fs.rmSync(scratch, { recursive: true, force: true });
    report.push({ source, families: added.length, files: added.reduce((sum, font) => sum + font.files.length, 0) });
  }
  const write = (name, value) => fs.writeFileSync(path.join(staging, 'catalogue', name), JSON.stringify({ schemaVersion: 1, ...value }, null, 2) + '\n');
  write('fonts.json', { fonts: withDiscoveryMetadata(fonts, details) });
  write('font-details.json', { families: details });
  const verified = verifyCatalogue({ rootDir: staging });
  fs.rmSync(outputRoot, { recursive: true, force: true });
  fs.renameSync(staging, outputRoot);
  return { report, familyCount: verified.fontCount, fileCount: verified.fileCount };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { report, familyCount, fileCount } = await importFreeFonts();
  for (const item of report) console.log(`${item.source}: ${item.families} families, ${item.files} files`);
  console.log(`Verified free-font pack: ${familyCount} families, ${fileCount} files.`);
}
