import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postcss from 'postcss';
import { auditTokens, readComponentTokens, readSemanticTokens, scanTokenSource, tokenMetadataDefinitions, expandSharedStyles } from '../../validation/audit-tokens.mjs';
import { root, evaluateSource } from '../helpers/component-source.mjs';

const registry = readSemanticTokens(root);
const report = auditTokens(root);
const schemes = ['light', 'dark'];

test('semantic role registry is additive and every default resolves to an existing primitive', () => {
  const primitives = new Set(report.definitions.map(token => token.name));
  assert.ok(Object.keys(registry).length >= 40);
  for (const [name, role] of Object.entries(registry)) {
    assert.match(name, /^--eui-[a-z]+(?:-[a-z]+)*$/);
    assert.ok(!primitives.has(name));
    assert.deepEqual(Object.keys(role).sort(), ['dark', 'light']);
    for (const scheme of schemes) assert.ok(primitives.has(role[scheme]), `${name}: ${scheme}`);
  }
  assert.deepEqual(report.semanticMissingPrimitives, []);
  assert.equal(report.definitions.length, 94);
});

test('all migrated declarations use the registered fallback for their actual color scheme', () => {
  const files = report.files.filter(({ file }) => file.endsWith('.scss') && !/\/_(?:popup|text-control)\.scss$/.test(file));
  let count = 0;
  let owners = 0;
  for (const { file } of files) {
    const path = join(root, file);
    const css = expandSharedStyles(root, path, readFileSync(path, 'utf8')).replace(/\/\/[^\n]*/g, '');
    const refs = scanTokenSource(css).references.filter(ref => Object.hasOwn(registry, ref.name));
    if (!refs.length) continue;
    owners++;
    let actual = 0;
    postcss.parse(css, { from: file }).walkDecls(declaration => {
      let scheme = 'light';
      for (let parent = declaration.parent; parent; parent = parent.parent) {
        if (parent.type === 'atrule' && ((parent.name === 'media' && /prefers-color-scheme\s*:\s*dark/.test(parent.params)) ||
            (parent.name === 'include' && ['scheme.dark', 'scheme.shadow-dark'].includes(parent.params)))) scheme = 'dark';
      }
      for (const ref of scanTokenSource(declaration.value).references.filter(ref => Object.hasOwn(registry, ref.name))) {
        assert.equal(ref.primitiveFallback, registry[ref.name][scheme], `${file}:${declaration.source.start.line} ${ref.name}`);
        actual++;
      }
    });
    assert.equal(actual, refs.length, file);
    count += actual;
  }
  assert.ok(owners >= 26);
  assert.ok(count >= report.semanticReferences.length);
  assert.deepEqual(report.semanticMismatches, []);
  assert.deepEqual(report.unregisteredSemanticReferences, []);
});

test('semantic roles remain local-fallback hooks; no unconditional generated aliases mask scoped primitives', () => {
  assert.ok(report.semanticDefinitions.every(role => role.uses > 0));
  assert.ok(report.semanticReferences.every(ref => ref.fallback && ref.primitiveFallback));
  const css = readFileSync(join(root, 'packages/core/theme/tokens.scss'), 'utf8');
  assert.ok(scanTokenSource(css).definitions.every(token => !Object.hasOwn(registry, token.name)));
  assert.deepEqual(report.optionalExternal.map(ref => ref.name), ['--icon-color']);
  assert.deepEqual(report.missingRequired, []);
});

test('role mappings preserve independent legacy palette aliases and distinguish progress from status', () => {
  assert.equal(registry['--eui-action-primary'].light, '--color-primary-300');
  assert.equal(registry['--eui-action-primary-hover'].light, '--color-secondary-300');
  assert.equal(registry['--eui-action-info'].light, '--color-info-300');
  assert.equal(registry['--eui-action-success'].light, '--color-success-300');
  assert.equal(registry['--eui-track-fill'].light, '--color-secondary-300');
  assert.equal(registry['--eui-selection-surface'].dark, '--color-secondary-400');
  assert.equal(registry['--eui-status-success-surface'].dark, '--color-success-400');
});

test('audit detects unknown roles, absent fallbacks, incorrect primitives and broken registry defaults', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'eui-semantic-audit-'));
  try {
    mkdirSync(join(fixture, 'packages/core/theme'), { recursive: true });
    mkdirSync(join(fixture, 'packages/core/tokens'), { recursive: true });
    mkdirSync(join(fixture, 'src/components'), { recursive: true });
    writeFileSync(join(fixture, 'packages/core/theme/tokens.scss'), ':root { --color-a: red; --color-b: blue; }');
    writeFileSync(join(fixture, 'packages/core/tokens/semantic.json'), JSON.stringify({ '--eui-role': { light: '--color-a', dark: '--color-missing' } }));
    writeFileSync(join(fixture, 'src/components/demo.scss'), 'a { color: var(--eui-role, var(--color-b)); background: var(--eui-role); border-color: var(--eui-typo, var(--color-a)); }');
    const result = auditTokens(fixture);
    assert.equal(result.semanticMismatches.length, 2);
    assert.equal(result.missingRequired[0].name, '--eui-role');
    assert.deepEqual(result.unregisteredSemanticReferences.map(ref => ref.name), ['--eui-typo']);
    assert.deepEqual(result.semanticMissingPrimitives, [{ name: '--eui-role', scheme: 'dark', primitive: '--color-missing' }]);
  } finally { rmSync(fixture, { recursive: true, force: true }); }
});

test('metadata exposes semantic light fallback expressions and retains primitive dependencies', async () => {
  const fixture = mkdtempSync(join(tmpdir(), 'eui-semantic-metadata-'));
  try {
    const folder = join(fixture, 'packages/core/tokens');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'semantic.json'), JSON.stringify({ '--eui-role': { light: '--color-a', dark: '--color-b' } }));
    const style = join(fixture, 'demo.scss'), tokens = join(fixture, 'tokens.scss');
    writeFileSync(tokens, ':root { --color-a: red; --color-b: blue; }');
    writeFileSync(style, 'a { color: var(--eui-role, var(--color-a)); } @media (prefers-color-scheme: dark) { a { color: var(--eui-role, var(--color-b)); } }');
    writeFileSync(join(fixture, 'demo.tsx'), `@Component({ tag: 'eui-demo', styleUrl: './demo.scss' }) class Demo {}`);
    const rows = [{ tag: 'eui-demo', sourceFile: 'demo.tsx' }];
    const warnings = [], infos = [];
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
      { name: '--eui-role', value: 'var(--color-a)' },
    ]);
    assert.deepEqual(warnings, []);
    assert.deepEqual(infos, []);
  } finally { rmSync(fixture, { recursive: true, force: true }); }
});
