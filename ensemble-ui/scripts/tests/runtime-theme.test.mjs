import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { root, evaluateSource } from './helpers/component-source.mjs';
import { renderThemeTokenNames } from '../generate-theme-token-names.mjs';

// Exercise the actual TS source without requiring a Stencil build or a browser.
const loaded = new Map();
function load(file) {
    if (!loaded.has(file)) loaded.set(file, evaluateSource(file, id => load(resolve(dirname(file), id.replace(/\.js$/, '') + '.ts'))));
    return loaded.get(file);
}
const { createThemeController } = load(join(root, 'packages/core/theme/themeRuntime.ts'));
const { bindOverlayTheme } = load(join(root, 'packages/core/theme/overlayTheme.ts'));
const { themeTokenNames } = load(join(root, 'packages/core/theme/tokenNames.ts'));
const { CleanupScope } = load(join(root, 'packages/core/utils/helpers/lifecycle.ts'));
const { createOverlayPositioner } = load(join(root, 'packages/core/utils/helpers/overlayPosition.ts'));

const primitive = '--color-primary-300';
const semantic = '--eui-action-primary';
const component = '--eui-button-primary-color';
const eventName = 'eui:theme-change';
function fixture() {
    const document = new EventTarget();
    document.defaultView = { Event, getComputedStyle: node => ({
        getPropertyValue(name) {
            const inline = node.style.getPropertyValue(name);
            if (inline !== '') return inline === 'initial' ? '' : inline;
            if (node.css.has(name)) return node.css.get(name);
            return node.parentElement ? document.defaultView.getComputedStyle(node.parentElement).getPropertyValue(name) : '';
        },
    }) };
    function element(parentElement = null) {
        const values = new Map();
        const style = {
            getPropertyValue: name => values.get(name)?.value ?? '',
            getPropertyPriority: name => values.get(name)?.priority ?? '',
            setProperty(name, value, priority = '') { values.set(name, { value, priority }); },
            removeProperty(name) { values.delete(name); },
        };
        return { ownerDocument: document, parentElement, isConnected: true, offsetWidth: 100, style, css: new Map() };
    }
    const body = element(); body.css.set(primitive, 'blue');
    const panel = element(body), trigger = element(panel), popup = element(body);
    const computed = (node, name) => document.defaultView.getComputedStyle(node).getPropertyValue(name);
    return { document, body, panel, trigger, popup, computed, element };
}

test('generated runtime token names match all canonical registries and optional icon hook', () => {
    assert.equal(readFileSync(join(root, 'packages/core/theme/tokenNames.ts'), 'utf8'), renderThemeTokenNames(root));
    assert.equal(themeTokenNames.length, 199);
    assert.equal(new Set(themeTokenNames).size, themeTokenNames.length);
    assert.ok(themeTokenNames.includes('--icon-color'));
});

test('theme imports without DOM globals; controller is explicit, scoped and reversible', () => {
    const f = fixture();
    const theme = createThemeController(f.panel);
    let events = 0; f.document.addEventListener(eventName, () => events++);
    theme.apply({ [primitive]: 'red', [semantic]: 'purple', [component]: 'orange' });
    assert.equal(f.computed(f.trigger, primitive), 'red');
    assert.equal(f.computed(f.body, primitive), 'blue');
    assert.equal(f.computed(f.popup, semantic), '');
    theme.apply({ [primitive]: 'green' });
    assert.equal(f.computed(f.trigger, primitive), 'green');
    assert.equal(f.computed(f.trigger, semantic), '');
    assert.equal(f.computed(f.trigger, component), '');
    theme.reset(); assert.equal(f.computed(f.trigger, primitive), 'blue');
    theme.dispose(); theme.dispose(); assert.equal(events, 4);
});

test('reset restores existing inline values and important priority without touching unrelated styles', () => {
    const f = fixture(); f.panel.style.setProperty(primitive, 'teal', 'important');
    f.panel.style.setProperty('width', '200px');
    const theme = createThemeController(f.panel);
    theme.apply({ [primitive]: 'red' });
    assert.equal(f.panel.style.getPropertyPriority(primitive), '');
    theme.apply({ [primitive]: 'orange' }); theme.reset();
    assert.equal(f.panel.style.getPropertyValue(primitive), 'teal');
    assert.equal(f.panel.style.getPropertyPriority(primitive), 'important');
    assert.equal(f.panel.style.getPropertyValue('width'), '200px'); theme.dispose();
});

test('external edits survive reset and a subsequent explicit apply restores the latest external value', () => {
    const f = fixture(); const theme = createThemeController(f.panel);
    theme.apply({ [primitive]: 'red', [semantic]: 'purple' });
    f.panel.style.setProperty(primitive, 'cyan', 'important'); f.panel.style.removeProperty(semantic);
    theme.reset(); assert.equal(f.panel.style.getPropertyValue(primitive), 'cyan');
    assert.equal(f.panel.style.getPropertyPriority(primitive), 'important'); assert.equal(f.panel.style.getPropertyValue(semantic), '');
    theme.apply({ [primitive]: 'red' }); f.panel.style.setProperty(primitive, 'black');
    theme.apply({ [primitive]: 'green' }); theme.dispose();
    assert.equal(f.panel.style.getPropertyValue(primitive), 'black');
});

test('invalid override input does not partially mutate target or emit change', () => {
    const f = fixture(); const theme = createThemeController(f.panel); let events = 0;
    f.document.addEventListener(eventName, () => events++);
    theme.apply({ [primitive]: 'red' });
    for (const invalid of [{ [primitive]: 'green', '--unknown': 'x' }, { [primitive]: 3 }, { [primitive]: ' ' }, { [primitive]: 'red !important' }, null, []]) {
        assert.throws(() => theme.apply(invalid), TypeError); assert.equal(f.computed(f.panel, primitive), 'red');
    }
    assert.equal(events, 1); theme.apply({ [primitive]: undefined }); assert.equal(f.computed(f.panel, primitive), 'blue'); theme.dispose();
});

test('one controller per target, independent nested targets and disposed operations reject', () => {
    const f = fixture(); const a = createThemeController(f.body); const b = createThemeController(f.panel);
    assert.throws(() => createThemeController(f.body), /already/);
    assert.throws(() => createThemeController(null), TypeError);
    a.apply({ [primitive]: 'red' }); b.apply({ [primitive]: 'green' });
    assert.equal(f.computed(f.trigger, primitive), 'green'); b.dispose(); assert.equal(f.computed(f.trigger, primitive), 'red');
    for (const action of [() => b.apply({}), b.reset, b.refresh]) assert.throws(action, /disposed/);
    const replacement = createThemeController(f.panel); replacement.dispose(); a.dispose();
});

test('overlay mirrors scoped overrides on open and live switch, resets on close', () => {
    const f = fixture(); const theme = createThemeController(f.panel); const scope = new CleanupScope(); let updates = 0;
    theme.apply({ [primitive]: 'red', [semantic]: 'purple', [component]: 'orange' });
    bindOverlayTheme(scope, f.trigger, f.popup, () => updates++);
    assert.equal(f.computed(f.popup, primitive), 'red'); assert.equal(f.computed(f.popup, component), 'orange');
    theme.apply({ [primitive]: 'green' });
    assert.equal(f.computed(f.popup, primitive), 'green'); assert.equal(f.computed(f.popup, semantic), '');
    assert.equal(updates, 1); scope.clear(); assert.equal(f.computed(f.popup, primitive), 'blue');
    theme.apply({ [primitive]: 'orange' }); assert.equal(updates, 1); assert.equal(f.computed(f.popup, primitive), 'blue'); theme.dispose();
});

test('overlay preserves popup-local styles and explicit resets, including destination-only inherited hooks', () => {
    const f = fixture(); f.body.css.set(semantic, 'purple');
    f.panel.style.setProperty(semantic, 'initial'); f.panel.css.set(primitive, 'green');
    f.panel.css.set(component, 'red'); f.popup.css.set(primitive, 'black');
    f.popup.style.setProperty(component, 'orange', 'important');
    const scope = new CleanupScope(); bindOverlayTheme(scope, f.trigger, f.popup, () => {});
    assert.equal(f.computed(f.popup, primitive), 'black');
    assert.equal(f.computed(f.popup, semantic), ''); assert.equal(f.popup.style.getPropertyValue(semantic), 'initial');
    assert.equal(f.popup.style.getPropertyValue(component), 'orange');
    scope.clear(); assert.equal(f.computed(f.popup, semantic), 'purple'); assert.equal(f.popup.style.getPropertyPriority(component), 'important');
});

test('refresh reflects application-owned CSS edits and preserves later popup inline edits', () => {
    const f = fixture(); const scope = new CleanupScope(); const theme = createThemeController(f.panel);
    bindOverlayTheme(scope, f.trigger, f.popup, () => {}); assert.equal(f.popup.style.getPropertyValue(primitive), '');
    f.panel.css.set(primitive, 'red'); theme.refresh(); assert.equal(f.computed(f.popup, primitive), 'red');
    f.popup.style.setProperty(primitive, 'orange'); f.panel.css.set(primitive, 'green'); theme.refresh();
    assert.equal(f.computed(f.popup, primitive), 'orange'); scope.clear(); assert.equal(f.popup.style.getPropertyValue(primitive), 'orange'); theme.dispose();
});

test('multiple open overlays retain separate scopes, detach safely and never share owned styles', () => {
    const f = fixture(); const other = f.element(f.body); const popup2 = f.element(f.body);
    const a = createThemeController(f.panel), b = createThemeController(other);
    const scope1 = new CleanupScope(), scope2 = new CleanupScope();
    a.apply({ [primitive]: 'red' }); b.apply({ [primitive]: 'green' });
    bindOverlayTheme(scope1, f.trigger, f.popup, () => {}); bindOverlayTheme(scope2, other, popup2, () => {});
    assert.equal(f.computed(f.popup, primitive), 'red'); assert.equal(f.computed(popup2, primitive), 'green');
    f.trigger.isConnected = false; scope1.clear(); a.apply({ [primitive]: 'orange' });
    assert.equal(f.computed(f.popup, primitive), 'blue'); assert.equal(f.computed(popup2, primitive), 'green');
    scope2.clear(); a.dispose(); b.dispose();
});

test('overlay theme preparation precedes positioning and refresh starts a new measurement', async () => {
    const f = fixture(); const scope = new CleanupScope(); const theme = createThemeController(f.panel); const measured = [];
    theme.apply({ [primitive]: 'red' });
    const position = createOverlayPositioner((_a, _b, update) => { update(); return () => {}; }, async () => {
        measured.push(f.computed(f.popup, primitive)); return { x: 1, y: 2 };
    }, bindOverlayTheme);
    position(scope, f.trigger, f.popup); theme.apply({ [primitive]: 'green' });
    assert.deepEqual(measured, ['red', 'green']); await Promise.resolve();
    scope.clear(); theme.apply({ [primitive]: 'orange' }); assert.deepEqual(measured, ['red', 'green']); theme.dispose();
});

test('repositioning a reused popup releases the previous mirror and listener', () => {
    const f = fixture(); const scope = new CleanupScope(); const theme = createThemeController(f.panel);
    const measured = [];
    const position = createOverlayPositioner((_a, _b, update) => { update(); return () => {}; }, async () => {
        measured.push(f.computed(f.popup, primitive)); return { x: 1, y: 2 };
    }, bindOverlayTheme);
    theme.apply({ [primitive]: 'red' }); position(scope, f.trigger, f.popup);
    position(scope, f.trigger, f.popup); theme.apply({ [primitive]: 'green' });
    assert.deepEqual(measured, ['red', 'red', 'green']); scope.clear();
    assert.equal(f.popup.style.getPropertyValue(primitive), ''); theme.dispose();
});
