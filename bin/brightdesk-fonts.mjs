#!/usr/bin/env node
import os from 'node:os';
import path from 'node:path';
import { createFontLibrary } from '../src/index.mjs';

const HELP = `Brightdesk Fonts

  search <name>      Find fonts by name
  list               Show fonts ready to use in Brightdesk
  download <id>      Download a font from its official source
  remove <id>        Remove a downloaded font
  install <id>       Install a ready font on this computer
  uninstall <id>     Remove a font Brightdesk installed on this computer
  licence <id>       Show a font's full licence
  update             Check for a newer font catalogue
`;

/** The folder shared by every Brightdesk application for this user. */
export function defaultStoreDir(platform = process.platform, env = process.env, home = os.homedir()) {
  if (env.BRIGHTDESK_FONT_STORE) return path.resolve(env.BRIGHTDESK_FONT_STORE);
  if (platform === 'win32') return path.join(env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'Brightdesk', 'Fonts');
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'Brightdesk', 'Fonts');
  return path.join(env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'brightdesk', 'fonts-library');
}

async function main([command, ...rest]) {
  const value = rest.join(' ').trim();
  const library = createFontLibrary({ storeDir: defaultStoreDir() });
  const print = families => {
    for (const { id, family, status } of families) console.log(`${id}\t${family}\t${status}`);
    console.log(`${families.length} font families`);
  };
  const needValue = () => {
    if (!value) throw new Error(`"${command}" needs a font. Run "brightdesk-fonts search <name>" to find its ID.`);
    return value;
  };
  if (command === 'search') {
    const query = needValue().toLocaleLowerCase('en');
    print((await library.snapshot()).families.filter(item => item.family.toLocaleLowerCase('en').includes(query)));
  } else if (command === 'list') print((await library.snapshot()).families.filter(item => item.status === 'ready'));
  else if (command === 'download') { await library.download(needValue()); console.log('Downloaded and verified.'); }
  else if (command === 'remove') console.log(await library.remove(needValue()) ? 'Removed.' : 'That font was not downloaded.');
  else if (command === 'install') console.log(`Installed in ${(await library.installToSystem(needValue())).directory}`);
  else if (command === 'uninstall') console.log(`Removed ${(await library.uninstallFromSystem(needValue())).removed} file(s).`);
  else if (command === 'licence') console.log(await library.licenseText(needValue()));
  else if (command === 'update') console.log((await library.refreshCatalogue()).updated ? 'Catalogue updated.' : 'The catalogue is up to date.');
  else console.log(HELP);
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
