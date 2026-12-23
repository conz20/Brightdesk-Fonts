#!/usr/bin/env node
/**
 * Copy Microsoft Skeena Indigenous from the verified release pack into the
 * bundled catalogue. Its publisher only offers a release archive, so there is
 * no pinned per-file address for the download index to use.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACK = path.join(ROOT, 'generated', 'google-fonts-0.1.0');
const FAMILY = 'Skeena Indigenous';
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

const font = readJson(path.join(PACK, 'catalogue', 'fonts.json')).fonts.find(item => item.family === FAMILY);
const detail = readJson(path.join(PACK, 'catalogue', 'font-details.json')).families.find(item => item.family === FAMILY);
if (!font || !detail) throw new Error('Skeena Indigenous is missing from the verified release pack.');

for (const relative of [font.license.textFile, ...font.files.map(file => file.path)]) {
  const destination = path.join(ROOT, relative);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(PACK, relative), destination);
}
const cataloguePath = path.join(ROOT, 'catalogue', 'fonts.json');
const catalogue = readJson(cataloguePath);
const category = font.category ?? detail.category ?? 'Sans Serif';
const collections = font.collections ?? detail.collections ?? [category];
catalogue.fonts = catalogue.fonts.filter(item => item.family !== FAMILY).concat({ ...font, category, collections });
fs.writeFileSync(cataloguePath, JSON.stringify(catalogue, null, 2) + '\n');
console.log(`Bundled ${FAMILY}: ${font.files.length} files.`);
