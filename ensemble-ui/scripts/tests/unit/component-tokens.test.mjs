import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditTokens, readComponentTokens, readSemanticTokens, scanTokenSource, tokenMetadataDefinitions, expandSharedStyles } from '../../validation/audit-tokens.mjs';
import { root, evaluateSource } from '../helpers/component-source.mjs';

const registry = readComponentTokens(root);
const semantic = readSemanticTokens(root);
const report = auditTokens(root);

test('component registry has unique names, valid owners and known non-component fallback targets', () => {
  const primitives = new Set(report.definitions.map(token => token.name));
  assert.ok(Object.keys(registry).length >= 67);
  for (const [name, role] of Object.entries(registry)) {
    const prefix = role.component === 'progress-bar' ? 'progressbar' : role.component;
    assert.ok(name.startsWith(`--eui-${prefix}-`), name);
    assert.match(name, /^--eui-[a-z]+(?:-[a-z]+)*$/);
    assert.ok(primitives.has(role.fallback) || Object.hasOwn(semantic, role.fallback), name);
    assert.ok(!Object.hasOwn(registry, role.fallback), name);
  }
  assert.deepEqual(report.componentNameCollisions, []);
  assert.deepEqual(report.componentMissingFallbacks, []);
  assert.equal(report.definitions.length, 94);
});

test('every registered component hook has a complete local fallback and belongs to its owner', () => {
  assert.ok(report.componentDefinitions.every(role => role.uses > 0));
  assert.deepEqual(report.componentMismatches, []);
  assert.deepEqual(report.semanticMismatches, []);
  assert.deepEqual(report.missingRequired, []);
  assert.deepEqual(report.unregisteredSemanticReferences, []);
  assert.deepEqual(report.optionalExternal.map(ref => ref.name), ['--icon-color']);
  const css = readFileSync(join(root, 'packages/core/theme/tokens.scss'), 'utf8');
  assert.ok(scanTokenSource(css).definitions.every(token => !Object.hasOwn(registry, token.name)));
  assert.ok(new Set(report.componentReferences.map(ref => ref.file)).size >= 11);
});

test('shared semantic roles remain separate from per-component colors and radii', () => {
  const expected = {
    '--eui-button-primary-color': '--eui-action-primary',
    '--eui-button-primary-hover': '--eui-action-primary-hover',
    '--eui-badge-success-background': '--eui-status-success-surface',
    '--eui-snackbar-success-background': '--eui-status-success-surface',
    '--eui-slider-fill': '--eui-track-fill',
    '--eui-progressbar-fill': '--eui-track-fill',
    '--eui-knob-fill': '--eui-track-fill',
    '--eui-knob-value-text': '--eui-text-accent',
    '--eui-button-radius': '--radius-lg',
    '--eui-side-nav-compact-radius': '--radius-5xl',
  };
  for (const [name, fallback] of Object.entries(expected)) assert.equal(registry[name].fallback, fallback, name);
  assert.equal(semantic['--eui-action-primary-hover'].light, '--color-secondary-300');
});

test('scanner distinguishes three-level fallbacks from direct primitive fallbacks', () => {
  const { references } = scanTokenSource('a { color: var(--eui-button-primary-color, var(--eui-action-primary, var(--color-primary-300))); border-radius: var(--eui-button-radius, var(--radius-lg)); }');
  assert.equal(references[0].semanticFallback, '--eui-action-primary');
  assert.equal(references[1].primitiveFallback, '--color-primary-300');
  assert.equal(references[3].primitiveFallback, '--radius-lg');
  assert.equal(scanTokenSource('var(--eui-button-primary-color, var(--eui-action-primary))').references[0].semanticFallback, undefined);
});

test('audit detects wrong owner, missing fallback, wrong chain and invalid registry target', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'eui-component-audit-'));
  try {
    for (const dir of ['packages/core/theme', 'packages/core/tokens', 'src/components/demo', 'src/components/other']) mkdirSync(join(fixture, dir), { recursive: true });
    writeFileSync(join(fixture, 'packages/core/theme/tokens.scss'), ':root { --color-a: red; --radius-lg: 8px; }');
    writeFileSync(join(fixture, 'packages/core/tokens/semantic.json'), JSON.stringify({ '--eui-role': { light: '--color-a', dark: '--color-a' } }));
    writeFileSync(join(fixture, 'packages/core/tokens/component.json'), JSON.stringify({
      '--eui-demo-color': { component: 'demo', fallback: '--eui-role' },
      '--eui-demo-radius': { component: 'demo', fallback: '--radius-lg' },
      '--eui-demo-broken': { component: 'demo', fallback: '--eui-missing' },
      '--eui-role': { component: 'demo', fallback: '--color-a' },
    }));
    writeFileSync(join(fixture, 'src/components/demo/demo.scss'), 'a { color: var(--eui-demo-color, var(--color-a)); border-radius: var(--eui-demo-radius); }');
    writeFileSync(join(fixture, 'src/components/other/other.scss'), 'b { color: var(--eui-demo-color, var(--eui-role, var(--color-a))); }');
    const result = auditTokens(fixture);
    assert.equal(result.componentMismatches.length, 4); // wrong chain, absent fallback, foreign owner, colliding role
    assert.deepEqual(result.componentMissingFallbacks, [{ name: '--eui-demo-broken', fallback: '--eui-missing' }]);
    assert.deepEqual(result.componentNameCollisions, ['--eui-role']);
    assert.ok(result.missingRequired.some(ref => ref.name === '--eui-demo-radius'));
  } finally { rmSync(fixture, { recursive: true, force: true }); }
});

test('metadata retains component, semantic and primitive fallback dependencies', async () => {
  const fixture = mkdtempSync(join(tmpdir(), 'eui-component-metadata-'));
  try {
    const folder = join(fixture, 'packages/core/tokens');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'semantic.json'), JSON.stringify({ '--eui-role': { light: '--color-a', dark: '--color-b' } }));
    writeFileSync(join(folder, 'component.json'), JSON.stringify({ '--eui-demo-color': { component: 'demo', fallback: '--eui-role' }, '--eui-demo-radius': { component: 'demo', fallback: '--radius-lg' } }));
    const style = join(fixture, 'demo.scss'), tokens = join(fixture, 'tokens.scss');
    writeFileSync(tokens, ':root { --color-a: red; --color-b: blue; --radius-lg: 8px; }');
    writeFileSync(style, 'a { color: var(--eui-demo-color, var(--eui-role, var(--color-a))); border-radius: var(--eui-demo-radius, var(--radius-lg)); } @media (prefers-color-scheme: dark) { a { color: var(--eui-demo-color, var(--eui-role, var(--color-b))); } }');
    writeFileSync(join(fixture, 'demo.tsx'), `@Component({ tag: 'eui-demo', styleUrl: './demo.scss' }) class Demo {}`);
    const rows = [{ tag: 'eui-demo', sourceFile: 'demo.tsx' }], warnings = [], infos = [];
    const mocks = {
      '../token-reference.mjs': await import('../../metadata/token-reference.mjs'),
      'node:fs/promises': await import('node:fs/promises'),
      'node:path': await import('node:path'),
      'typescript': ts,
      '../../validation/audit-tokens.mjs': { readComponentTokens, readSemanticTokens, scanTokenSource, tokenMetadataDefinitions, expandSharedStyles },
      '../../_shared/logger.mjs': { log: { step() {}, success() {}, warn: value => warnings.push(value), info: value => infos.push(value) } },
      '../config': { ROOT: fixture, PATHS: { normalizedProps: 'unused', tokenSource: tokens } },
      '../utils/json': { readJson: async () => rows, writeJson: async () => {} },
    };
    const { extractTokens } = evaluateSource(join(root, 'scripts/metadata/steps/extract-tokens.ts'), id => {
      if (Object.hasOwn(mocks, id)) return mocks[id];
      throw new Error(`Unexpected import ${id}`);
    });
    await extractTokens();
    assert.deepEqual(rows[0].tokens, [
      { name: '--color-a', value: 'red' }, { name: '--color-b', value: 'blue' },
      { name: '--eui-demo-color', value: 'var(--eui-role, var(--color-a))' },
      { name: '--eui-demo-radius', value: 'var(--radius-lg)' },
      { name: '--eui-role', value: 'var(--color-a)' }, { name: '--radius-lg', value: '8px' },
    ]);
    assert.deepEqual(warnings, []);
    assert.deepEqual(infos, []);
  } finally { rmSync(fixture, { recursive: true, force: true }); }
});
