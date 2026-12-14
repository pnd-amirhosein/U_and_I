import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditCss, inspectStylesheet, splitSelectors } from '../../validation/audit-css.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));

test('selector list splitting preserves functional pseudo classes, quotes and escaped commas', () => {
  assert.deepEqual(splitSelectors(`.one:not(.a, .b), li:has(> .selected, .other), [data-name="a,b"], .escaped\\,name`),
    ['.one:not(.a, .b)', 'li:has(> .selected, .other)', '[data-name="a,b"]', '.escaped\\,name']);
});

test('source audit tracks root kinds and nesting through scheme at-rules without counting animation frames', () => {
  const css = `// .not-a-rule { color: red; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@include scheme.dark {
  .bare, eui-demo, .eui-demo, li:hover, :host { color: #fff;
    .child { &.active { > svg { width: 12px !important; } } }
  }
}`;
  const report = inspectStylesheet('demo.scss', css);
  assert.deepEqual(report.roots.map(r => r.kind), ['generic-class', 'element-anchor', 'prefixed-class', 'native-element', 'host-pseudo-light']);
  assert.equal(report.roots[0].line, 4);
  assert.equal(report.rules, 4);
  assert.equal(report.maxDepth, 4);
  assert.equal(report.deepRules.length, 1);
  assert.equal(report.declarations, 2);
  assert.equal(report.important.length, 1);
  assert.deepEqual(report.keyframes, [{ name: 'spin', line: 2 }]);
  assert.deepEqual(inspectStylesheet('demo.scss', css.replace(/\n/g, '\r\n')), report);
});

test('literal candidates, token adoption and directional properties are counted per declaration', () => {
  const css = `.demo {
    $size: 12px; --local: #fff;
    width: calc(var(--space-lg) + 1px);
    color: var(--eui-demo-color, var(--eui-text, var(--color-neutral-900)));
    background: linear-gradient(#fff, rgb(0,0,0));
    margin-left: 4px; padding-inline: 5px;
    content: "#abcd 22px";
    background-image: url("/a#abcd.svg");
    overflow: hidden;
  }`;
  const r = inspectStylesheet('demo.scss', css, { semantic: new Set(['--eui-text']), component: new Set(['--eui-demo-color']) });
  assert.equal(r.declarations, 8);
  assert.equal(r.tokenDeclarations, 2);
  assert.equal(r.semanticDeclarations, 1);
  assert.equal(r.componentDeclarations, 1);
  assert.deepEqual(r.literalColors.map(d => d.property), ['background']);
  assert.deepEqual(r.literalDimensions.map(d => d.property), ['width', 'margin-left', 'padding-inline']);
  assert.deepEqual(r.physical.map(d => d.property), ['margin-left']);
  assert.deepEqual(r.layout.map(d => d.property), ['width', 'overflow']);
});

test('shadow and scoped roots are not classified as unencapsulated native selectors', () => {
  for (const kind of ['shadow', 'scoped']) {
    const r = inspectStylesheet('demo.scss', 'input { color: red; }', { [kind]: true });
    assert.equal(r.roots[0].kind, kind);
  }
});

test('audit follows declared shared styles, finds missing styles and reports repeated unscoped rules', t => {
  const dir = mkdtempSync(join(tmpdir(), 'eui-css-audit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (file, value) => {
    const path = join(dir, file); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, value);
  };
  write('packages/core/theme/tokens.scss', ':root { --space-lg: 8px; }');
  const css = '.shared { display: flex; gap: 8px; color: #fff; } @keyframes spin { to { opacity: 1; } }';
  for (const name of ['a', 'b', 'c']) write(`src/components/${name}/${name}.scss`, css);
  write('src/components/a/a.tsx', `@Component({tag:'eui-a', styleUrls:{ios:['a.scss','../b/b.scss'],md:'missing.scss'}}) class A {}`);
  write('src/components/b/b.tsx', `@Component({tag:'eui-b', styleUrl:'b.scss'}) class B {}`);
  write('src/components/c/c.tsx', `@Component({tag:'eui-c', shadow:true, styleUrl:'c.scss'}) class C {}`);
  write('src/components/orphan.scss', '.orphan { color: red; }');
  const r = auditCss(dir);
  assert.equal(r.summary.components, 3);
  assert.equal(r.summary.shadowDom, 1);
  assert.deepEqual(r.files.find(f => f.file.endsWith('/b.scss')).owners, ['eui-a', 'eui-b']);
  assert.deepEqual(r.missingStyles, [{ tag: 'eui-a', file: 'src/components/a/missing.scss' }]);
  assert.deepEqual(r.unownedComponentStyles, ['src/components/orphan.scss']);
  for (const items of [r.repeatedRoots, r.repeatedKeyframes, r.repeatedDeclarationGroups]) {
    assert.equal(items.length, 1);
    assert.equal(items[0].occurrences.length, 2);
  }
  assert.equal(readFileSync(join(dir, 'src/components/a/a.scss'), 'utf8'), css);
  assert.deepEqual(auditCss(dir), r);
});

test('real core inventory covers every declared stylesheet and separates the generated token source', () => {
  const r = auditCss(root);
  assert.ok(r.owners.length >= 39);
  assert.equal(r.summary.components, r.summary.lightDom + r.summary.shadowDom + r.summary.scopedDom);
  assert.deepEqual(r.missingStyles, []);
  assert.deepEqual(r.unownedComponentStyles, []);
  assert.equal(r.files.filter(f => f.kind === 'generated').length, 1);
  const calendar = r.files.find(f => f.file.endsWith('/calendars.scss'));
  assert.ok(calendar.owners.length > 1);
  assert.ok(r.files.some(f => f.semanticDeclarations > 0 && f.componentDeclarations > 0));
  assert.equal(r.summary.authored, r.files.length - 1);
});
