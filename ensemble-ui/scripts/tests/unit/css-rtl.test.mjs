import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { component, root } from '../helpers/component-source.mjs';
import { withoutComments } from '../../validation/audit-tokens.mjs';

const sheet = name => postcss.parse(withoutComments(readFileSync(join(root, name === 'table' ? 'packages/core/theme/table.scss' : `src/components/${name}/${name}.scss`), 'utf8')));
const declarations = (name, property) => {
    const result = []; sheet(name).walkDecls(property, d => result.push(d)); return result;
};

function slider(direction, controlled = false) {
    const c = component('slider', 'EUISlider'); const emitted = []; const canonical = [];
    const bar = { getBoundingClientRect: () => ({ width: 100, left: 20 }) };
    c.hostEl.ownerDocument = { defaultView: { getComputedStyle: element => { assert.equal(element, bar); return { direction }; } } };
    c.hostEl.querySelector = () => bar;
    c.change = { emit: v => emitted.push(v) }; c.valueChange = { emit: v => canonical.push(v) };
    c.valueMode = controlled ? 'controlled' : 'uncontrolled'; c.value = .25; c.componentWillLoad();
    return { c, emitted, canonical };
}

test('Slider pointer values follow the visible fill in LTR and RTL, clamp and preserve value ownership', () => {
    for (const direction of ['ltr', 'rtl']) {
        const { c, emitted, canonical } = slider(direction);
        for (const x of [0, 20, 45, 70, 120, 150, NaN]) c.updateValueFromEvent({ clientX: x });
        assert.deepEqual(emitted, direction === 'rtl' ? [1, 1, .75, .5, 0, 0] : [0, 0, .25, .5, 1, 1]);
        assert.deepEqual(canonical, direction === 'rtl' ? [1, .75, .5, 0] : [0, .25, .5, 1]);
        assert.equal(c.value_state, direction === 'rtl' ? 0 : 1);
    }
    const { c, emitted } = slider('rtl', true);
    c.updateValueFromEvent({ clientX: 45 }); assert.deepEqual(emitted, [.75]); assert.equal(c.value_state, .25);
    c.disabled = true; c.updateValueFromEvent({ clientX: 70 }); assert.deepEqual(emitted, [.75]);
});

test('Inline separators, corners and horizontal connectors follow logical direction', () => {
    for (const name of ['stat', 'tree', 'paginator', 'calendars', 'side-nav']) {
        assert.equal(declarations(name, /^(border-left|border-right)(-|$)/).length, 0, name);
        assert.ok(declarations(name, /^border-inline-(start|end)$/).length, name);
    }
    for (const prop of ['border-start-start-radius', 'border-start-end-radius', 'border-end-start-radius', 'border-end-end-radius']) {
        assert.equal(declarations('paginator', prop).length, 2);
    }
    assert.equal(declarations('table', 'inset-inline-end').length, 5);
    assert.equal(declarations('stepper', 'inset-inline-start').length, 1);
    assert.equal(declarations('stepper', 'left')[0].value, 'calc(50% - 1px)');
    assert.equal(declarations('color-picker', 'padding-inline-end').length, 1);
    assert.equal(declarations('card', 'border-start-start-radius').length, 1);
    assert.match(readFileSync(join(root, 'packages/core/theme/_text-control.scss'), 'utf8'), /inset-inline-start: var\(--space-sm\)/);
});

test('Directional navigation artwork is mirrored only in RTL; Tree expansion still points down', () => {
    for (const name of ['paginator', 'breadcrumb', 'calendars', 'datepicker']) {
        const rules = []; sheet(name).walkRules(r => { if (r.selector.includes(':dir(rtl)')) rules.push(r); });
        assert.equal(rules.length, 1, name);
        assert.ok(rules[0].selector.endsWith(name === 'datepicker' ? 'eui-icon.menu-opener' : 'eui-icon'));
        assert.equal(rules[0].nodes[0].prop, 'scale');
        assert.equal(rules[0].nodes[0].value, '-1 1');
    }
    const transforms = declarations('tree', 'transform');
    assert.ok(transforms.some(d => d.parent.selector.endsWith('.chevron.expanded') && d.value === 'rotate(90deg)'));
    assert.ok(transforms.some(d => d.parent.selector.endsWith('.chevron:dir(rtl):not(.expanded)') && d.value === 'scaleX(-1)'));
});

test('Side Nav retains explicit direction choices and physical Color Picker and Toggle coordinates stay unchanged', () => {
    const direction = declarations('side-nav', 'direction');
    assert.deepEqual(direction.map(d => [d.parent.selector, d.value]), [['&.snv--ltr', 'ltr'], ['&.snv--rtl', 'rtl']]);
    assert.deepEqual(declarations('color-picker', 'left').map(d => d.value), ['50%', '0']);
    assert.equal(declarations('toggle', 'left')[0].value, '0');
});
