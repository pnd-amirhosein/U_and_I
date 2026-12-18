import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanTokenSource, auditTokens } from '../../validation/audit-tokens.mjs';

test('token inventory distinguishes case, fallbacks and nested references', () => {
  const result = scanTokenSource('a: var(--font-fontSize, var(--fallback)); b: var(--font-fontsize);');
  assert.deepEqual(result.references, [
    { name: '--font-fontSize', line: 1, fallback: true },
    { name: '--fallback', line: 1, fallback: false },
    { name: '--font-fontsize', line: 1, fallback: false }
  ]);
});
test('token audit ignores comments and preserves source locations', () => {
  const result = scanTokenSource('// var(--ignored)\n/* --ignored: 0;\nvar(--ignored) */\ncolor: var(--real);');
  assert.deepEqual(result.references, [{ name: '--real', line: 4, fallback: false }]);
  assert.deepEqual(result.definitions, []);
});
test('token audit includes inline template references and quoted URL text', () => {
  const result = scanTokenSource('const url = "https://example.com"; const width = `calc(${width}px + var(--space-lg))`;');
  assert.deepEqual(result.references, [{ name: '--space-lg', line: 1, fallback: false }]);
});
test('token audit flags font-size used as font-family and counts dark queries', () => {
  const result = scanTokenSource('@media (prefers-color-scheme: dark) { font-family: var(--font-h4-fontSize); font-size: var(--font-h4-fontSize); }');
  assert.equal(result.darkQueries, 1);
  assert.deepEqual(result.typographyMismatches, [{ name: '--font-h4-fontSize', line: 1 }]);
});
test('read-only audit distinguishes unused, repeated, duplicate and external tokens', () => {
  const root = mkdtempSync(join(tmpdir(), 'eui-token-audit-'));
  try {
    mkdirSync(join(root, 'packages/core/theme'), { recursive: true });
    mkdirSync(join(root, 'src/components'), { recursive: true });
    writeFileSync(join(root, 'packages/core/theme/tokens.scss'), ':root { --used: 1px; --used: 2px; --unused: 0; }');
    writeFileSync(join(root, 'src/components/demo.scss'), 'a { width: var(--used); height: var(--used); color: var(--external, inherit); }');
    const report = auditTokens(root);
    assert.equal(report.referenceCount, 3);
    assert.equal(report.referencedGeneratedNames, 1);
    assert.deepEqual(report.unused, ['--unused']);
    assert.deepEqual(report.duplicateDefinitions, ['--used']);
    assert.equal(report.outsideGenerated[0].name, '--external');
    assert.equal(report.outsideGenerated[0].fallback, true);
    assert.equal(report.files.length, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('classify external hooks, missing references and local declarations independently', () => {
  const root = mkdtempSync(join(tmpdir(), 'eui-token-audit-'));
  try {
    mkdirSync(join(root, 'packages/core/theme'), { recursive: true });
    mkdirSync(join(root, 'src/components'), { recursive: true });
    writeFileSync(join(root, 'packages/core/theme/tokens.scss'), ':root { --known: 1px; }');
    writeFileSync(join(root, 'src/components/demo.scss'), `a {
      --local: red;
      color: var(--local);
      background: var(--hook, inherit);
      width: var(--missing);
      height: var(--mixed, var(--nested));
      border-width: var(--mixed);
    }`);
    const report = auditTokens(root);
    assert.deepEqual(report.locallyDefinedReferences.map(ref => ref.name), ['--local']);
    assert.deepEqual(report.optionalExternal.map(ref => ref.name), ['--hook', '--mixed']);
    assert.deepEqual(report.missingRequired.map(ref => ref.name), ['--missing', '--nested', '--mixed']);
    assert.equal(report.outsideGenerated.length, 6);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
