import assert from 'node:assert/strict';
import test from 'node:test';
import { familyName, issueBody, summariseChanges } from '../scripts/check-google-fonts-updates.mjs';

test('a new METADATA.pb is a new family; changed font files are an update; other files are ignored', () => {
  const diff = [
    'A\tofl/sistype/METADATA.pb',
    'A\tofl/sistype/Sistype-Regular.ttf',
    'M\tofl/zillaslab/ZillaSlab-Bold.ttf',
    'M\tofl/zillaslab/METADATA.pb',
    'D\tapache/oldfont/METADATA.pb',
    'D\tapache/oldfont/OldFont.ttf',
    'M\tofl/robotoflex/RobotoFlex[wght].ttf',
    'M\tREADME.md',
    'A\ttools/new.py',
    'A\tofl/sistype/article/ARTICLE.en_us.html'
  ].join('\n');
  assert.deepEqual(summariseChanges(diff), {
    added: ['ofl/sistype'],
    removed: ['apache/oldfont'],
    changed: ['ofl/robotoflex', 'ofl/zillaslab']
  });
});

test('no difference means nothing to report', () => {
  assert.deepEqual(summariseChanges(''), { added: [], removed: [], changed: [] });
});

test('the family name is read from METADATA.pb', () => {
  assert.equal(familyName('name: "Cal Sans Text UI"\ndesigner: "Someone"\nfonts {\n  name: "Cal Sans Text UI"\n}'), 'Cal Sans Text UI');
  assert.equal(familyName('designer: "Someone"'), null);
});

test('the issue body names both revisions, every family and the steps to take them in', () => {
  const body = issueBody({
    pinned: 'a'.repeat(40),
    latest: 'b'.repeat(40),
    added: [{ folder: 'ofl/sistype', name: 'Sistype' }],
    changed: ['ofl/zillaslab'],
    removed: []
  });
  assert.match(body, /aaaaaaaaaaaa/);
  assert.match(body, /bbbbbbbbbbbb/);
  assert.match(body, /New families \(1\)[\s\S]*Sistype \(`ofl\/sistype`\)/);
  assert.match(body, /newer font files \(1\)[\s\S]*`ofl\/zillaslab`/);
  assert.match(body, /removed upstream \(0\)\*\*\n\nNone\./);
  assert.match(body, /GOOGLE_FONTS_REVISION/);
});
