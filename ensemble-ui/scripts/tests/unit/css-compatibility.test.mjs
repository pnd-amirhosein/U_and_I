import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import postcss from 'postcss';
import { root } from '../helpers/component-source.mjs';
import { cssBaseline, ownedRoot, verifyCss } from '../../validation/verify-css.mjs';
import { expandSharedStyles, withoutComments } from '../../validation/audit-tokens.mjs';

const baselinePath = join(root, 'scripts/validation/css-baseline.json');
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const file = name => `src/components/${name}/${name}.scss`;
function fixture(t) {
    const dir = mkdtempSync(join(tmpdir(), 'eui-css-gate-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const write = (name, value) => { const path = join(dir, name); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, value); };
    write('packages/core/theme/tokens.scss', ':root { --space-lg: 8px; }');
    write('src/components/card/card.tsx', "@Component({ tag: 'eui-card', styleUrl: 'card.scss' }) class Card {}");
    write(file('card'), ':where(eui-card) > .card { color: red; }');
    write('src/components/button/button.tsx', "@Component({ tag: 'eui-button', styleUrl: 'button.scss' }) class Button {}");
    write(file('button'), '.btn, button[variant="primary"] { color: red; }');
    write('packages/core/theme/global.scss', 'body { font-family: sans-serif; }');
    const policy = cssBaseline(dir);
    const issues = () => verifyCss(dir, policy).issues.join('\n');
    return { dir, write, policy, issues };
}

test('approved CSS baseline passes without rewriting source; CLI and build order retain the review gate', () => {
    const before = readFileSync(baselinePath);
    assert.deepEqual(verifyCss(root, baseline).issues, []);
    const snapshot = execFileSync(process.execPath, [join(root, 'scripts/validation/verify-css.mjs'), '--snapshot'], { cwd: tmpdir(), encoding: 'utf8' });
    assert.deepEqual(verifyCss(root, JSON.parse(snapshot)).issues, []);
    assert.deepEqual(readFileSync(baselinePath), before);
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts['verify:css'], 'node scripts/validation/verify-css.mjs');
    const prepare = pkg.scripts['build:prepare'].split(' && ');
    assert.ok(prepare.indexOf('npm run verify:css') >= 0 && prepare.indexOf('npm run verify:css') < prepare.indexOf('npm run clean'));
    assert.ok(prepare.indexOf('npm run verify:tokens') >= 0 && prepare.indexOf('npm run verify:tokens') < prepare.indexOf('npm run clean'));
});

test('ownership requires the actual registered host or an approved popup, not merely an EUI-looking prefix', () => {
    const card = { file: file('card'), owners: ['eui-card'] };
    for (const selector of ['eui-card', ':where(eui-card) > .crd', ':where(eui-card .crd) li:hover', 'eui-card:has(.x + .y)']) assert.ok(ownedRoot(card, selector), selector);
    for (const selector of ['eui-other .crd', '.eui-card-popup', ':where(eui-card, .foreign) .crd', ':where(eui-card) + .outside', 'eui-card ~ div', 'eui-cardish', 'eui-card|div', 'eui-card\\-fake']) assert.ok(!ownedRoot(card, selector), selector);
    const auto = { file: file('autocomplete'), owners: ['eui-auto-complete'] };
    assert.ok(ownedRoot(auto, ':where(eui-auto-complete) .rotate'));
    assert.ok(ownedRoot(auto, '.eui-autocomplete-suggestions'));
    assert.ok(!ownedRoot(auto, ':where(eui-autocomplete) .rotate'));
    assert.ok(!ownedRoot(card, '.eui-autocomplete-suggestions'));
});

test('new native/global selectors and generic roots require explicit review even in compatibility stylesheets', t => {
    const f = fixture(t);
    assert.equal(f.issues(), '');
    f.write(file('card'), 'eui-card { color: red; } .card, :where(eui-other) .x { color: blue; }');
    f.write(file('button'), '.btn { color: red; } button:disabled { color: gray; }');
    f.write('packages/core/theme/global.scss', 'body { font-family: sans-serif; } input { color: blue; }');
    const issues = f.issues();
    for (const selector of ['.card', ':where(eui-other) .x', 'button:disabled', 'input']) assert.ok(issues.includes(`unowned selector ${selector}`), issues);
});

test('reviewed important and physical declarations are context/value/occurrence limited; removals are allowed', t => {
    const f = fixture(t);
    const reviewed = 'eui-card { left: 0; color: red !important; }';
    f.write(file('card'), reviewed);
    f.policy.files[file('card')] = cssBaseline(f.dir).files[file('card')];
    assert.equal(f.issues(), '');
    for (const css of [reviewed.replace('left: 0', 'left: 2px'), reviewed.replace('red', 'blue'), reviewed + reviewed, reviewed.replace('eui-card', 'eui-card .child')]) {
        f.write(file('card'), css);
        assert.match(f.issues(), /unreviewed (?:!important|physical horizontal property)/);
    }
    f.write(file('card'), 'eui-card { inset-inline-start: 0; color: red; }');
    assert.equal(f.issues(), '');
});

test('nesting budgets, missing styles and unowned styles are checked per stylesheet', t => {
    const f = fixture(t);
    f.write(file('card'), 'eui-card { .one { .two { .three { color: red; } } } }');
    f.write('src/components/orphan.scss', '.orphan { color: red; }');
    f.write('src/components/button/button.tsx', "@Component({ tag: 'eui-button', styleUrls: ['button.scss', 'missing.scss'] }) class Button {}");
    const issues = f.issues();
    for (const expected of ['nesting depth', 'deeply nested rules', 'unowned component stylesheet', 'missing declared stylesheet']) assert.ok(issues.includes(expected), issues);
});

test('escaping Sass constructs, unreviewed imports, and nested selector escapes are rejected', t => {
    const f = fixture(t);
    f.write(file('card'), 'eui-card { @at-root .outside { color: red; } @extend .other; & + .outside { color: red; } :is(&, .outside) { color: blue; } } @import "unsafe"; @use "foreign" as x;');
    const issues = f.issues();
    for (const expected of ['unreviewed at-rule @at-root', 'unreviewed at-rule @extend', 'unreviewed at-rule @import', 'unreviewed Sass import', 'potential escaping nested selector: & + .outside', 'potential escaping nested selector: :is(&, .outside)']) assert.ok(issues.includes(expected), issues);
});

test('keyframe names are owner-namespaced and unique, including duplicates within a sheet', t => {
    const f = fixture(t);
    f.write(file('card'), 'eui-card { color: red; } @keyframes eui-card-spin { to { opacity: 1; } } @keyframes eui-card-spin { to { opacity: 0; } } @keyframes spin { to { opacity: 1; } }');
    f.write(file('button'), '.btn { color: red; } @keyframes eui-card-spin { to { opacity: 1; } }');
    const issues = f.issues();
    assert.match(issues, /unowned keyframe spin/);
    assert.match(issues, /unowned keyframe eui-card-spin/);
    assert.match(issues, /duplicate keyframe eui-card-spin/);
});

test('Textarea resizes its outer bordered field and keeps the text column and actions in normal flow', () => {
    const path = join(root, file('textarea'));
    const ast = postcss.parse(withoutComments(expandSharedStyles(root, path, readFileSync(path, 'utf8'))));
    const field = ast.nodes.find(n => n.selector?.includes('.textarea-wrapper')).nodes.find(n => n.selector === '.textarea');
    const get = (n, prop) => n.nodes.filter(d => d.type === 'decl' && d.prop === prop).at(-1)?.value;
    const native = field.nodes.find(n => n.selector === 'textarea'), actions = field.nodes.find(n => n.selector === '.icon-bar');
    assert.equal(get(field, 'resize'), 'vertical');
    assert.equal(get(field, 'overflow'), 'auto');
    assert.equal(get(field, 'align-items'), 'stretch');
    assert.equal(get(native, 'resize'), 'none');
    assert.equal(get(native, 'flex'), '1 1 4ch');
    assert.equal(get(actions, 'align-self'), 'flex-start');
    assert.equal(get(actions, 'position'), undefined);
});

test('all six detached popup roots use thin native scrolling and scheme-aware transparent tracks', () => {
    for (const [name, selectors] of [['autocomplete', ['.eui-autocomplete-suggestions']], ['dropdown', ['.eui-dropdown-suggestions']], ['chips', ['.eui-chips-suggestions', '.eui-chips-selected-menu']], ['datepicker', ['.eui-datepicker-menu']], ['color-picker', ['.eui-color-picker-popup']]]) {
        const path = join(root, file(name));
        const ast = postcss.parse(withoutComments(expandSharedStyles(root, path, readFileSync(path, 'utf8'))));
        const ancestry = d => { const result = []; for (let p = d.parent; p && p.type !== 'root'; p = p.parent) result.push(p); return result; };
        for (const selector of selectors) {
            const base = [], dark = [];
            ast.walkDecls(/^scrollbar-(?:width|color)$/, d => {
                const parents = ancestry(d);
                if (!parents.some(p => p.type === 'rule' && p.selector.split(',').map(s => s.trim()).includes(selector))) return;
                (parents.some(p => p.type === 'atrule' && p.params === 'scheme.dark') ? dark : base).push([d.prop, d.value]);
            });
            assert.ok(base.some(([p, v]) => p === 'scrollbar-width' && v === 'thin'), selector);
            assert.ok(base.some(([p, v]) => p === 'scrollbar-color' && v === 'var(--color-neutral-400) transparent'), selector);
            assert.ok(dark.some(([p, v]) => p === 'scrollbar-color' && v === 'var(--color-neutral-300) transparent'), selector);
        }
    }
});
