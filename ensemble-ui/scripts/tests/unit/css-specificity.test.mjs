import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { auditCss, splitSelectors } from '../../validation/audit-css.mjs';
import { withoutComments } from '../../validation/audit-tokens.mjs';
import { component, nodes, root, withClass } from '../helpers/component-source.mjs';

const file = name => `src/components/${name}/${name}.scss`;
const globalFile = 'packages/core/theme/global.scss';
const read = path => readFileSync(join(root, path), 'utf8');
const ast = path => postcss.parse(withoutComments(read(path).replace(/\r\n/g, '\n')));
const find = (path, selector) => {
    const matches = [];
    ast(path).walkRules(rule => { if (rule.selector === selector) matches.push(rule); });
    return matches;
};
const declaration = (rule, property) => rule.nodes.filter(n => n.type === 'decl' && n.prop === property).at(-1);

test('targeted source nesting is bounded without changing ownership or introducing new important overrides', () => {
    const report = auditCss(root);
    // Bound the targeted sheets, not all future CSS architecture work.
    for (const [path, depth, important] of [[file('stepper'), 2, 0], [file('calendars'), 5, 3], [file('input'), 5, 1], [file('paginator'), 5, 5], [globalFile, 1, 8]]) {
        const entry = report.files.find(f => f.file === path);
        assert.ok(entry.maxDepth <= depth, path);
        assert.ok(entry.important.length <= important, path);
    }
    assert.equal(report.summary.lightRootKinds['host-pseudo-light'] ?? 0, 0);
    assert.deepEqual(report.missingStyles, []);
    assert.deepEqual(report.unownedComponentStyles, []);
});

test('Stepper artwork uses a zero-specificity inner path and locked cursors follow hover with disabled last', () => {
    const path = file('stepper');
    const artwork = find(path, 'eui-stepper .stp .step .top :where(.checkbox-icon eui-icon) svg');
    assert.equal(artwork.length, 1);
    assert.equal(declaration(artwork[0], 'fill').value, 'var(--eui-stepper-done-color, var(--eui-selection-accent, var(--color-secondary-300)))');
    const hover = find(path, '&:hover')[0];
    assert.equal(hover.parent.selector, 'eui-stepper .stp .step .bottom');
    assert.equal(declaration(hover, 'cursor').value, 'pointer');
    const disabled = find(path, 'eui-stepper .stp[data-eui-disabled="true"] .step .bottom')[0];
    const readonly = find(path, 'eui-stepper .stp[data-eui-readonly="true"] .step .bottom')[0];
    assert.equal(declaration(disabled, 'cursor').value, 'not-allowed');
    assert.equal(declaration(readonly, 'cursor').value, 'default');
    assert.ok(hover.source.start.line < readonly.source.start.line && readonly.source.start.line < disabled.source.start.line);
    assert.ok(!declaration(disabled, 'cursor').important && !declaration(readonly, 'cursor').important);
});

test('Input compact clear action retains its independent square without the full icon-bar specificity', () => {
    const path = file('input');
    const rule = find(path, '.input :where(.icon-bar) > eui-icon.clear-button')[0];
    assert.equal(rule.parent.selector, '&.compact');
    assert.equal(rule.parent.parent.selector, ':where(eui-input) > .input-wrapper');
    for (const [prop, value] of Object.entries({ flex: '0 0 auto', width: 'var(--space-3xl)', height: 'var(--space-3xl)', padding: 'var(--space-xs)' })) {
        assert.equal(declaration(rule, prop).value, value);
        assert.ok(!declaration(rule, prop).important);
    }
    const input = component('input', 'EUIInput');
    input.value = 'example'; input.compact = true; input.loading = true; input.componentWillLoad();
    const wrapper = nodes(input.render(), withClass('input-wrapper'))[0];
    assert.ok(withClass('compact')(wrapper));
    const iconBar = nodes(wrapper, withClass('icon-bar'))[0];
    assert.ok(iconBar.children.some(withClassSafe('clear-button')));
    assert.ok(iconBar.children.some(withClassSafe('eui-text-loading')));
});
function withClassSafe(name) { return node => node && typeof node === 'object' && node.props && withClass(name)(node); }

test('Paginator hover excludes locked roots, separators and disabled arrows without important cursor overrides', () => {
    const path = file('paginator');
    const interactive = find(path, '&:where(:not(.pg--disabled, :disabled, [data-eui-readonly="true"])) .item:not(.separator, .disable):hover')[0];
    assert.equal(interactive.parent.selector, ':where(eui-paginator) > .pg');
    assert.equal(declaration(interactive, 'background-color').value, 'var(--eui-paginator-hover-background, var(--eui-selection-accent, var(--color-secondary-300)))');
    const boundary = find(path, '&:hover').find(rule => rule.parent.selector === '&.disable');
    for (const prop of ['cursor', 'background-color']) assert.ok(!declaration(boundary, prop).important);
    const locked = find(path, '.item').find(rule => rule.parent.selector?.includes('&.pg--disabled'));
    assert.equal(declaration(locked, 'cursor').value, 'default');
    assert.ok(!declaration(locked, 'cursor').important);
});

test('autofill remains scheme-aware but requires EUI input ancestry or explicit native opt-in', () => {
    const rules = [];
    ast(globalFile).walkRules(rule => { if (rule.selector.includes(':-webkit-autofill')) rules.push(rule); });
    assert.equal(rules.length, 1);
    const selectors = splitSelectors(rules[0].selector);
    const states = ['', ':hover', ':focus', ':active'];
    assert.deepEqual(selectors, [':where(eui-input > .input-wrapper > .input) > input', 'input:where(.eui-autofill)'].flatMap(prefix => states.map(state => `${prefix}:-webkit-autofill${state}`)));
    assert.equal(rules[0].nodes.filter(n => n.type === 'decl' && n.prop === '-webkit-text-fill-color').length, 1);
    assert.equal(declaration(rules[0], '-webkit-text-fill-color').value, 'var(--color-neutral-800)');
    const dark = rules[0].nodes.find(n => n.type === 'atrule' && n.params === 'scheme.dark');
    assert.equal(declaration(dark, '-webkit-text-fill-color').value, '#fff');
    assert.ok(declaration(dark, '-webkit-text-fill-color').important);
});

test('Calendar Day and Week event pack and alternating states are explicit sibling rules with intact declaration order', () => {
    const path = file('calendars');
    for (const pack of find(path, '.event.event-pack')) {
        const siblings = pack.parent.nodes.filter(n => n.type === 'rule');
        const offset = siblings.indexOf(pack);
        assert.deepEqual(siblings.slice(offset - 1, offset + 5).map(n => n.selector), ['.event', '.event.event-pack', '.event:not(.event-pack):hover', '.event:nth-child(2n-1)', '.event:nth-child(2n)', '.event .event-title']);
        assert.equal(declaration(pack, 'overflow-y').value, 'auto');
        const inner = pack.nodes.find(n => n.type === 'rule' && n.selector === '.event');
        assert.equal(declaration(inner, 'position').value, 'static');
        assert.equal(declaration(inner, 'width').value, '100%');
    }
    assert.equal(find(path, '.event.event-pack').length, 2);
    assert.equal(find(path, '&.event-pack').length, 0);
    for (const n of ['2n-1', '2n']) {
        const variants = find(path, `.event:nth-child(${n})`);
        assert.equal(variants.length, 2);
        for (const variant of variants) {
            const color = n === '2n-1' ? 'primary' : 'secondary';
            assert.equal(declaration(variant, 'background-color').value, `color-mix(in srgb, var(--color-${color}-300) 15%, transparent)`);
            const dark = variant.nodes.find(n => n.type === 'atrule' && n.params === 'scheme.dark');
            assert.equal(declaration(dark, 'background-color').value, `color-mix(in srgb, var(--color-${color}-300) 5%, transparent)`);
        }
    }
});

// Exercise actual emitted selectors with installed Sass; the source-only fixture
// checks above are not a substitute for compilation.
let sass;
try { sass = await import('sass'); }
catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' || !error.message.includes("package 'sass'")) throw error;
}
test('Dart Sass emits the revised selector paths and retains both calendar event-pack branches', { skip: !sass && 'Dart Sass not installed' }, () => {
    const selectors = path => {
        const out = [];
        postcss.parse(sass.compile(join(root, path), { style: 'expanded', logger: sass.Logger.silent }).css).walkRules(r => out.push(...splitSelectors(r.selector)));
        return out.map(s => s.replace(/\s*>\s*/g, ' > ').replace(/\s*,\s*/g, ', ').replace(/\[([\w-]+)=["']?true["']?\]/g, '[$1=true]'));
    };
    assert.ok(selectors(file('stepper')).includes('eui-stepper .stp .step .top :where(.checkbox-icon eui-icon) svg'));
    assert.ok(selectors(file('stepper')).includes('eui-stepper .stp[data-eui-disabled=true] .step .bottom'));
    assert.ok(selectors(file('input')).includes(':where(eui-input) > .input-wrapper.compact .input :where(.icon-bar) > eui-icon.clear-button'));
    assert.ok(selectors(file('paginator')).includes(':where(eui-paginator) > .pg:where(:not(.pg--disabled, :disabled, [data-eui-readonly=true])) .item:not(.separator, .disable):hover'));
    const calendar = selectors(file('calendars'));
    assert.ok(calendar.includes(':where(eui-week-view) > .eui--wkv .days-grid .day-cell .event.event-pack .event'));
    assert.ok(calendar.includes(':where(eui-day-view) > .eui--day > .days-grid .day-cell .event.event-pack .event'));
    assert.ok(selectors(globalFile).includes('input:where(.eui-autofill):-webkit-autofill'));
    assert.ok(!selectors(globalFile).includes('input:-webkit-autofill'));
});
