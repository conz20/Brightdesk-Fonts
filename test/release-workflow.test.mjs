import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the 0.1.0 quality workflow fetches only the three required source submodules', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'quality.yml'), 'utf8');

  assert.match(workflow, /submodules:\s*false/);
  assert.match(workflow, /git submodule update --init --depth 1/);
  for (const source of [
    'vendor/google-fonts',
    'vendor/microsoft-cascadia-code',
    'vendor/microsoft-skeena'
  ]) {
    assert.ok(workflow.includes(source), 'missing required release source ' + source);
  }
  assert.doesNotMatch(workflow, /submodules:\s*recursive/);
  assert.match(workflow, /group:\s*fonts-quality-v2-/);
  assert.match(workflow, /runs-on:\s*\\[self-hosted,\\s*macOS,\\s*ARM64\\]/);
  assert.doesNotMatch(workflow, /runs-on:\\s*ubuntu-latest/);
});

test('the 0.1.0 source checkout has a bounded retry loop', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'quality.yml'), 'utf8');

  assert.match(workflow, /attempt=1/);
  assert.match(workflow, /attempt -ge 3/);
  assert.match(workflow, /git submodule update --init --depth 1/);
  assert.match(workflow, /sleep "\$delay"/);
  const continuationLines = workflow.split('\n')
    .filter(line => /vendor\/(google-fonts|microsoft-cascadia-code)/.test(line));
  assert.equal(continuationLines.length, 2);
  for (const line of continuationLines) {
    assert.match(line, /\\$/);
    assert.doesNotMatch(line, /\\\\$/);
  }
});

test('the separate future-font workflow still checks out all pinned source submodules', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'future-font-expansion.yml'), 'utf8');

  assert.match(workflow, /submodules:\s*recursive/);
  assert.match(workflow, /npm run import:full-font-library:dry-run/);
});
