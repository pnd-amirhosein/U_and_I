import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import postcss from 'postcss';
import { expandSharedStyles, scanTokenSource, withoutComments, readSemanticTokens } from '../../validation/audit-tokens.mjs';
import { root } from '../helpers/component-source.mjs';

const components = ['autocomplete', 'dropdown', 'chips', 'input', 'textarea'];
const file = name => join(root, `src/components/${name}/${name}.scss`);
const read = path => readFileSync(path, 'utf8');
const expanded = name => expandSharedStyles(root, file(name), read(file(name)));
const ast = text => postcss.parse(withoutComments(text.replace(/\r\n/g, '\n')));
const declarations = node => node.nodes.filter(n => n.type === 'decl').map(n => [n.prop, n.value, !!n.important]);
const canonical = node => [node.type, node.selector ?? node.name ?? node.prop, node.params ?? node.value, !!node.important,
    node.nodes?.filter(n => n.type !== 'comment').map(canonical)];

// Sass may emit a selector containing only a preserved SCSS comment between
// nested rules. The in-place expansion strips comments before compilation.
// Compare effective style rules without discarding at-rule structure or
// empty keyframes, which may carry meaning even without declarations.
function canonicalCompiledCss(css) {
    const tree = postcss.parse(css);
    tree.walkComments(comment => comment.remove());
    tree.walkRules(rule => {
        if (rule.nodes.length) return;
        for (let parent = rule.parent; parent; parent = parent.parent) {
            if (parent.type === 'atrule' && /(?:^|-)keyframes$/i.test(parent.name)) return;
        }
        rule.remove();
    });
    return canonical(tree);
}

function findRule(tree, selector) {
    const matches = [];
    tree.walkRules(rule => { if (rule.selector === selector) matches.push(rule); });
    return matches;
}

test('shared foundations emit declarations only and keep all selector and scheme ownership in their consumers', () => {
    for (const [module, expected] of [['popup', ['shell', 'visible', 'item', 'selection-row', 'item-hover', 'dark-surface', 'scrollbar', 'dark-scrollbar']],
        ['text-control', ['icon-action', 'number-controls', 'alert']]]) {
        const source = ast(read(join(root, `packages/core/theme/_${module}.scss`)));
        assert.deepEqual(source.nodes.map(n => n.params), expected);
        for (const mixin of source.nodes) {
            assert.equal(mixin.name, 'mixin');
            assert.ok(mixin.nodes.every(n => n.type === 'decl' && !n.important));
            assert.ok(scanTokenSource(mixin.toString()).references.every(r => !r.name.startsWith('--eui-') || Object.hasOwn(readSemanticTokens(root), r.name)));
        }
    }
    for (const name of components) {
        const before = ast(read(file(name))), after = ast(expanded(name));
        const selectors = tree => { const result = []; tree.walkRules(rule => result.push(rule.selector)); return result; };
        assert.deepEqual(selectors(after), selectors(before), name);
        assert.equal(scanTokenSource(expanded(name)).schemeBlocks, scanTokenSource(read(file(name))).schemeBlocks);
        assert.doesNotMatch(expanded(name), /@include (?:popup|textControl)\./);
    }
});

test('popup shells share ordered declarations without imposing selection-row geometry on Autocomplete', () => {
    const trees = components.slice(0, 3).map(n => ast(expanded(n)));
    const rules = trees.map((tree, i) => findRule(tree, i === 2 ? '.eui-chips-suggestions,\n.eui-chips-selected-menu' : `.eui-${components[i]}-suggestions`)[0]);
    const shell = declarations(rules[0]);
    assert.equal(shell.length, 20);
    assert.deepEqual(declarations(rules[1]), shell);
    assert.deepEqual(declarations(rules[2]), shell);
    const rows = rules.map(rule => declarations(rule.nodes.find(n => n.type === 'rule' && n.selector === '& li')));
    assert.deepEqual(rows[1], rows[2]);
    assert.deepEqual(rows[0], rows[1].slice(0, rows[0].length));
    assert.ok(!rows[0].some(([name]) => name === 'display'));
    assert.ok(rows[1].some(([name, value]) => name === 'flex-direction' && value === 'row-reverse'));
});

test('Input and Textarea share actions, number controls and alerts while retaining compact and resize variations', () => {
    const input = ast(expanded('input')), textarea = ast(expanded('textarea'));
    const icon = tree => findRule(tree, 'eui-icon').find(n => n.parent.selector === '.icon-bar' && declarations(n).some(([p]) => p === 'padding'));
    // The common declarations remain identical; responsive icon dimensions are component-owned.
    const sharedAction = tree => declarations(icon(tree)).slice(0, 5);
    assert.deepEqual(sharedAction(input), sharedAction(textarea));
    assert.equal(sharedAction(input).length, 5);
    assert.deepEqual(declarations(findRule(input, '.number-controls')[0]), declarations(findRule(textarea, '.number-controls')[0]));
    assert.deepEqual(declarations(findRule(input, '.alert')[0]), declarations(findRule(textarea, '.alert')[0]));
    assert.ok(findRule(input, '.input :where(.icon-bar) > eui-icon.clear-button').length === 1);
    assert.ok(declarations(findRule(textarea, '.textarea')[0]).some(([p, v]) => p === 'resize' && v === 'vertical'));
    assert.ok(declarations(findRule(textarea, 'textarea')[0]).some(([p, v]) => p === 'resize' && v === 'none'));
});

test('shared style expansion follows only used declarations, preserves order and rejects missing or unsupported mixins', t => {
    const dir = mkdtempSync(join(tmpdir(), 'eui-css-foundations-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const module = join(dir, 'packages/core/theme/_popup.scss');
    const consumer = join(dir, 'src/components/demo/demo.scss');
    mkdirSync(dirname(module), { recursive: true });
    writeFileSync(module, '@mixin used { color: var(--color-a); padding: var(--space-lg); } @mixin unused { color: var(--color-b); }');
    const source = '@use "../../../packages/core/theme/popup" as popup; .demo { color: red; @include popup.used; color: blue; }';
    const result = expandSharedStyles(dir, consumer, source);
    assert.deepEqual(declarations(findRule(ast(result), '.demo')[0]), [
        ['color', 'red', false], ['color', 'var(--color-a)', false], ['padding', 'var(--space-lg)', false], ['color', 'blue', false],
    ]);
    assert.deepEqual(scanTokenSource(result).references.map(r => r.name), ['--color-a', '--space-lg']);
    assert.throws(() => expandSharedStyles(dir, consumer, source.replace('popup.used', 'popup.unknown')), /unsupported shared style include/);
    assert.throws(() => expandSharedStyles(dir, consumer, source.replace('../../../packages/core/theme/popup', './popup')), /unexpected shared style import/);
    assert.throws(() => expandSharedStyles(dir, consumer, source.replace('as popup', 'as other')), /unexpected shared style import/);
    assert.deepEqual(canonical(ast(expandSharedStyles(dir, consumer, source.replace(/\n/g, '\r\n')))), canonical(ast(result)));
    writeFileSync(module, '@mixin used { .unexpected { color: red; } }');
    assert.throws(() => expandSharedStyles(dir, consumer, source), /declaration-only mixins/);
});

test('compiled CSS comparison ignores empty style rules but preserves effective cascade and at-rule structure', () => {
    const prefix = ':where(eui-input) > .input-wrapper .input input';
    const before = `${prefix} { color: red; } ${prefix}:focus-visible { outline: none !important; }`;
    const after = `${before} ${prefix}[type=number] { -moz-appearance: textfield; }`;
    const withComment = `${before} ${prefix} { /* Hide default number arrows */ } ${prefix}[type=number] { -moz-appearance: textfield; }`;
    assert.deepEqual(canonicalCompiledCss(withComment), canonicalCompiledCss(after));
    assert.deepEqual(canonicalCompiledCss(`${after} .unused {}`), canonicalCompiledCss(after));
    assert.deepEqual(canonicalCompiledCss(`@media (prefers-color-scheme: dark) { ${withComment} }`),
        canonicalCompiledCss(`@media (prefers-color-scheme: dark) { ${after} }`));
    for (const changed of [after.replace('color: red', 'color: blue'),
        after.replace(':focus-visible', ':hover'), after.replace(' !important', ''),
        `${prefix}[type=number] { -moz-appearance: textfield; } ${before}`,
        `${after} @layer controls {}`, `${after} @keyframes spin { 50% {} }`,
        `${after} @media (min-width: 1px) {}`]) {
        assert.notDeepEqual(canonicalCompiledCss(changed), canonicalCompiledCss(after));
    }
});

let sass;
try { sass = await import('sass'); }
catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' || !error.message.includes("package 'sass'")) throw error;
}
test('Dart Sass emits the same ordered CSS for shared mixins and their in-place declarations', { skip: !sass && 'Dart Sass not installed' }, () => {
    const options = { style: 'expanded', logger: sass.Logger.silent };
    for (const name of components) {
        const direct = sass.compile(file(name), options).css;
        const inline = sass.compileString(expanded(name), { ...options, url: pathToFileURL(file(name)) }).css;
        assert.deepEqual(canonicalCompiledCss(direct), canonicalCompiledCss(inline), name);
    }
});
