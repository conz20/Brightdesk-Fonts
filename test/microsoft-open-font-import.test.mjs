import test from 'node:test';
import assert from 'node:assert/strict';
import { reservedNamesFromLicense } from '../scripts/import-microsoft-open-fonts.mjs';

test('reads Microsoft OFL reserved font names when the name is unquoted', () => {
  assert.deepEqual(
    reservedNamesFromLicense('Copyright (c) Microsoft Corporation,\nwith Reserved Font Name Cascadia Code.\n'),
    ['Cascadia Code']
  );
});

test('retains every quoted reserved font name in an OFL header', () => {
  assert.deepEqual(
    reservedNamesFromLicense('Copyright (c) SIL Global,\nwith Reserved Font Names "Charis" and "SIL".\n'),
    ['Charis', 'SIL']
  );
});
