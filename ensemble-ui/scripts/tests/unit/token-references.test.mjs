import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditTokens, readComponentTokens, readSemanticTokens, scanTokenSource, tokenMetadataDefinitions, expandSharedStyles } from '../../validation/audit-tokens.mjs';
import { root, evaluateSource } from '../helpers/component-source.mjs';

test('core token references have no missing required names or known typography mismatches', () => {
  const report = auditTokens(root);
  assert.deepEqual(report.missingRequired, []);
  assert.deepEqual(report.duplicateDefinitions, []);
  assert.deepEqual(report.typographyMismatches, []);
  assert.ok(report.optionalExternal.some(ref => ref.name === '--icon-color'));
});

test('previously unused tokens remain available to consumers', () => {
  // Approved 4.01 inventory; a token may become used, but must not disappear.
  const retained = [
    '--color-danger-200', '--color-info-200', '--color-neutral-150',
    '--color-neutral-75', '--color-secondary-200', '--color-success-50',
    '--color-success-500', '--color-warning-200', '--font-h1-fontSize',
    '--font-h1-fontWeight', '--font-h6-fontSize', '--font-h6-fontWeight',
    '--font-nav-fontSize', '--font-nav-fontWeight', '--radius-2xl',
    '--radius-3xl', '--radius-4xl', '--radius-none',
    '--shadow-md', '--shadow-sm', '--space-full',
    '--space-none', '--transition-slow',
  ];
  const names = new Set(auditTokens(root).definitions.map(token => token.name));
  for (const name of retained) assert.ok(names.has(name), `Removed consumer token ${name}`);
});

test('calendar time labels use caption typography without changing the form-based hour height', () => {
  const css = readFileSync(join(root, 'src/components/calendars/calendars.scss'), 'utf8');
  const timeBlocks = [...css.matchAll(/\.day-time\s*\{([^{}]+)\{/g)];
  assert.equal(timeBlocks.length, 2);
  for (const [, block] of timeBlocks) {
    assert.match(block, /font-size:\s*var\(--font-caption-fontSize\)/);
    assert.match(block, /height:\s*calc\(var\(--font-form-fontSize\)\s*\*\s*4\.5\)/);
    assert.doesNotMatch(block, /height:\s*calc\([^;]*em/);
  }
});

test('metadata keeps external tokens in the manifest but only warns about unbacked references', async () => {
  const fixture = mkdtempSync(join(tmpdir(), 'eui-metadata-tokens-'));
  try {
    const styles = join(fixture, 'demo');
    mkdirSync(styles);
    const first = join(styles, 'one.scss');
    const second = join(styles, 'two.scss');
    const tokens = join(fixture, 'tokens.scss');
    writeFileSync(tokens, ':root { --known: 12px; }');
    writeFileSync(first, 'a { color: var(--hook, inherit); width: var(--mixed, 1px); height: var(--known); /* color: var(--comment); */ }');
    writeFileSync(second, 'b { width: var(--mixed); color: var(--missing); }');
    writeFileSync(join(styles, 'component.tsx'), `@Component({ tag: 'eui-demo', styleUrls: ['./one.scss', './two.scss'] }) class Demo {}`);
    const components = [{ tag: 'eui-demo', sourceFile: 'demo/component.tsx' }];
    const warnings = [], infos = [];
    let written;
    const mocks = {
      '../token-reference.mjs': await import('../../metadata/token-reference.mjs'),
      'node:fs/promises': await import('node:fs/promises'),
      'node:path': await import('node:path'),
      'typescript': ts,
      '../../validation/audit-tokens.mjs': { readComponentTokens, readSemanticTokens, scanTokenSource, tokenMetadataDefinitions, expandSharedStyles },
      '../../_shared/logger.mjs': { log: { step() {}, success() {}, warn: value => warnings.push(value), info: value => infos.push(value) } },
      '../config': { ROOT: fixture, PATHS: { normalizedProps: 'unused', tokenSource: tokens } },
      '../utils/json': { readJson: async () => components, writeJson: async (_path, rows) => { written = rows; } },
    };
    const { extractTokens } = evaluateSource(join(root, 'scripts/metadata/steps/extract-tokens.ts'), id => {
      if (Object.hasOwn(mocks, id)) return mocks[id];
      throw new Error(`Unexpected import ${id}`);
    });
    await extractTokens();
    assert.deepEqual(written[0].tokens, [
      { name: '--hook', value: undefined }, { name: '--known', value: '12px' },
      { name: '--missing', value: undefined }, { name: '--mixed', value: undefined },
    ]);
    assert.deepEqual(infos, ['1 token usages outside the generated registry have explicit fallbacks.']);
    assert.deepEqual(warnings, ['2 token usages outside the generated registry lack a fallback.']);
  } finally { rmSync(fixture, { recursive: true, force: true }); }
});
