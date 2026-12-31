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
  assert.match(workflow, /group:\s*fonts-quality-v3-/);
  assert.match(workflow, /runs-on:\s*ubuntu-latest/);
  assert.doesNotMatch(workflow, /runs-on:\s*\[\s*self-hosted\b/);
});

test('the 0.1.0 source checkout has a bounded retry loop', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'quality.yml'), 'utf8');

  assert.match(workflow, /attempt=1/);
  assert.match(workflow, /\"\$attempt\"\s+-ge\s+3/);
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

test('font contributor and admission policies enforce the current toolchain and item-level rights evidence', () => {
  const agents = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
  const security = fs.readFileSync(path.join(ROOT, 'SECURITY.md'), 'utf8');
  const admission = fs.readFileSync(path.join(ROOT, 'docs', 'FONT-ADMISSION-AND-DISTRIBUTION-REVIEW.md'), 'utf8');
  const codex = fs.readFileSync(path.join(ROOT, '.agents', 'skills', 'brightdesk-engineering', 'SKILL.md'), 'utf8');

  assert.match(agents, /Node\.js \*\*26\.15\.1 LTS\*\*/);
  assert.doesNotMatch(agents, /24\.22\.3|26\.13\.1/);
  assert.match(agents, /this repository does not use Rust, Electron or electron-builder/i);
  for (const phrase of ['SHA-256', 'Reserved Font Names', 'redistribution', 'embedding', 'pinned', 'customers may download an approved font from its official source, but only when they ask for that font']) {
    assert.ok(agents.includes(phrase), 'missing contributor requirement: ' + phrase);
    assert.ok(admission.includes(phrase), 'missing admission requirement: ' + phrase);
  }
  assert.match(security, /Free availability for download does not by itself grant permission/);
  assert.match(admission, /A workflow that never allocates a runner provides no test evidence/);
  assert.match(codex, /brightdesk-assets-and-licensing/);
});

test('the first generated package-manifest verification is wrapped as a named release stage', () => {
  const importer = fs.readFileSync(path.join(ROOT, 'scripts', 'import-release-0.1.0.mjs'), 'utf8');
  assert.match(
    importer,
    /runReleaseStage\('staged-package-manifest-generation',\s*\(\)\s*=>\s*createFontPackageManifest\(\{\s*rootDir:\s*stagingRoot\s*\}\)\)/
  );
});


test('the 0.1.0 quality workflow runs checksum-pinned Fontspector against generated font files', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'quality.yml'), 'utf8');

  assert.match(workflow, /Fontspector 1\.9\.3 structural checks/);
  assert.match(workflow, /fontspector-v1\.9\.3\/fontspector-1\.9\.3-x86_64-unknown-linux-gnu\.tar\.gz/);
  assert.match(workflow, /4e2c04c91ed9961786e038dca51ce793ab730596255807eeb13e8fa55ac3ca52/);
  assert.match(workflow, /--profile universal --error-code-on fail/);
  for (const check of [
    'universal/required_tables',
    'universal/sfnt_version',
    'universal/has_glyphs',
    'universal/has_unicodes',
    'universal/file_size',
    'universal/unique_glyphnames',
    'opentype/points_out_of_bounds',
    'opentype/unitsperem',
    'opentype/maxp_version'
  ]) {
    assert.ok(workflow.includes('--checkid ' + check), 'Missing targeted Fontspector check: ' + check);
  }
  assert.match(workflow, /find generated\/google-fonts-0\.1\.0 -type f -name '\*\.ttf'/);
  const generatedVerify = workflow.indexOf('run: npm run verify:release-generated');
  const fontspector = workflow.indexOf('Fontspector 1.9.3');
  const seedVerify = workflow.search(/^\s*run: npm run verify\s*$/m);
  assert.ok(generatedVerify >= 0 && generatedVerify < fontspector);
  assert.ok(fontspector < seedVerify, 'Fontspector must run after package verification and before the repository seed check.');
  assert.match(workflow, /if \[ "\$\{#font_files\[@\]\}" -eq 0 \]/);
});
