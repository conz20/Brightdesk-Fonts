#!/usr/bin/env node
/**
 * Copy the standard fonts from the two verified packs into the bundled
 * catalogue, so they work as soon as a Brightdesk product is installed.
 * Everything else stays in the download index.
 *
 * Run `npm run import:release-0.1.0` and `npm run import:free-fonts` first, and
 * `npm run build:download-index -- <version>` afterwards.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFontFaceDetails } from './create-font-face-details.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Chosen for everyday documents and for the world's writing systems. Very large families stay downloads. */
export const STANDARD_FONTS = [
  // Same letter widths as Calibri, Cambria, Arial, Times New Roman, Courier New and Georgia.
  'Carlito', 'Caladea', 'Arimo', 'Tinos', 'Cousine', 'Gelasio',
  // Sans serif
  'Montserrat', 'Poppins', 'Raleway', 'Oswald', 'Nunito', 'Nunito Sans', 'Work Sans', 'Rubik', 'PT Sans', 'DM Sans', 'Manrope', 'Mulish',
  'Quicksand', 'Karla', 'Barlow', 'Libre Franklin', 'Public Sans', 'Figtree', 'Outfit', 'Plus Jakarta Sans', 'Source Sans 3',
  'Roboto Condensed', 'Archivo Narrow', 'Josefin Sans', 'League Spartan', 'Space Grotesk', 'Bebas Neue', 'Anton',
  // Easier reading
  'Lexend', 'Atkinson Hyperlegible', 'Atkinson Hyperlegible Next', 'Andika', 'Comic Neue', 'Comic Relief',
  // Serif
  'PT Serif', 'Lora', 'Crimson Pro', 'Crimson Text', 'EB Garamond', 'Cormorant Garamond', 'Libre Baskerville', 'Libre Caslon Text', 'Bitter',
  'Source Serif 4', 'Cardo', 'Old Standard TT', 'Vollkorn', 'Alegreya', 'Roboto Slab', 'IBM Plex Serif', 'STIX Two Text', 'DM Serif Display',
  // Fixed width
  'Cascadia Code', 'Cascadia Mono', 'Source Code Pro', 'Roboto Mono', 'IBM Plex Mono', 'JetBrains Mono', 'Fira Code', 'Space Mono', 'Courier Prime', 'PT Mono',
  // Handwriting and display
  'Pacifico', 'Dancing Script', 'Caveat', 'Great Vibes', 'Satisfy', 'Lobster', 'Permanent Marker', 'Indie Flower', 'Patrick Hand', 'Kalam', 'Sacramento',
  'Abril Fatface', 'Cinzel', 'Alfa Slab One', 'Righteous', 'Fredoka', 'Baloo 2', 'Bangers', 'Special Elite', 'Press Start 2P',
  // The world's writing systems
  'Noto Sans', 'Noto Serif', 'Noto Sans Mono', 'Noto Sans Arabic', 'Noto Naskh Arabic', 'Noto Nastaliq Urdu', 'Amiri', 'Cairo', 'Noto Sans Hebrew',
  'Noto Serif Hebrew', 'Noto Sans Devanagari', 'Noto Serif Devanagari', 'Noto Sans Bengali', 'Noto Sans Gurmukhi', 'Noto Sans Gujarati',
  'Noto Sans Oriya', 'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Kannada', 'Noto Sans Malayalam', 'Noto Sans Sinhala', 'Noto Sans Thai',
  'Sarabun', 'Noto Sans Lao', 'Noto Sans Khmer', 'Noto Sans Myanmar', 'Noto Sans Ethiopic', 'Noto Sans Armenian', 'Noto Sans Georgian',
  'Noto Serif Tibetan', 'Noto Sans Thaana', 'Noto Sans Cherokee', 'Noto Sans Mongolian', 'Noto Sans Canadian Aboriginal', 'Noto Sans Tifinagh',
  'Noto Sans NKo', 'Noto Serif Balinese', 'Noto Sans Chakma', 'Noto Sans Cham', 'Noto Sans Adlam', 'Noto Sans Javanese', 'Noto Sans Lepcha',
  'Noto Sans Limbu', 'Noto Sans Lisu', 'Noto Sans Meetei Mayek', 'Noto Sans Tai Tham', 'Noto Sans Osage', 'Noto Sans Hanifi Rohingya',
  'Noto Sans Ol Chiki', 'Noto Sans Sundanese', 'Noto Sans Syriac', 'Noto Sans New Tai Lue', 'Noto Sans Tai Le', 'Noto Sans Vai', 'Nuosu SIL',
  'Noto Sans SC', 'Noto Sans TC', 'Noto Sans JP', 'Noto Sans KR',
  // Symbols
  'Noto Sans Symbols', 'Noto Sans Symbols 2', 'Noto Sans Math', 'Noto Emoji'
];

export function bundleStandardFonts({ root = ROOT, names = STANDARD_FONTS } = {}) {
  const packs = ['google-fonts-0.1.0', 'free-fonts'].map(name => path.join(root, 'generated', name)).map(folder => ({
    folder,
    fonts: new Map(readJson(path.join(folder, 'catalogue', 'fonts.json')).fonts.map(font => [font.family, font])),
    details: new Map(readJson(path.join(folder, 'catalogue', 'font-details.json')).families.map(item => [item.family, item]))
  }));
  const chosen = names.map(name => {
    const pack = packs.find(item => item.fonts.has(name) && item.details.has(name));
    if (!pack) throw new Error(`${name} is missing from the verified packs.`);
    return { folder: pack.folder, font: pack.fonts.get(name), detail: pack.details.get(name) };
  });
  for (const { folder, font } of chosen) {
    for (const relative of [font.license.textFile, ...font.files.map(file => file.path)]) {
      const destination = path.join(root, relative);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(path.join(folder, relative), destination);
    }
  }
  const write = (file, value) => fs.writeFileSync(path.join(root, 'catalogue', file), JSON.stringify(value, null, 2) + '\n');
  const catalogue = readJson(path.join(root, 'catalogue', 'fonts.json'));
  const added = new Set(names);
  catalogue.fonts = catalogue.fonts.filter(item => !added.has(item.family)).concat(chosen.map(({ font, detail }) => ({
    ...font, category: font.category ?? detail.category, collections: font.collections ?? detail.collections
  })));
  write('fonts.json', catalogue);
  // Read back from the copied files, so the details describe exactly what ships.
  write('font-details.json', createFontFaceDetails({ rootDir: root }));
  return catalogue.fonts.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`${bundleStandardFonts()} families are now bundled.`);
}
