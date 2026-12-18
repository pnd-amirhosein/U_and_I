import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { root, evaluateSource, component as sourceComponent } from '../helpers/component-source.mjs';
import { renderThemeTokenNames } from '../../generation/generate-theme-token-names.mjs';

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
    const media = new EventTarget();
    media.matches = false;
    media.setDark = dark => { media.matches = dark; media.dispatchEvent(new Event('change')); };
    document.defaultView = { Event, matchMedia: () => media, getComputedStyle: node => ({
        getPropertyValue(name) {
            const inline = node.style.getPropertyValue(name);
            if (inline !== '') return inline === 'initial' ? '' : inline;
            if (node.css.has(name)) return node.css.get(name);
            if (name === 'direction' && ['ltr', 'rtl'].includes(node.getAttribute('dir'))) return node.getAttribute('dir');
            return node.parentElement ? document.defaultView.getComputedStyle(node.parentElement).getPropertyValue(name) : name === 'direction' ? 'ltr' : '';
        },
    }) };
    function element(parentElement = null) {
        const values = new Map();
        const attrs = new Map();
        const style = {
            getPropertyValue: name => values.get(name)?.value ?? '',
            getPropertyPriority: name => values.get(name)?.priority ?? '',
            setProperty(name, value, priority = '') { values.set(name, { value, priority }); },
            removeProperty(name) { values.delete(name); },
        };
        return { ownerDocument: document, parentElement, isConnected: true, offsetWidth: 100, style, css: new Map(),
            getAttribute: name => attrs.get(name) ?? null,
            setAttribute: (name, value) => attrs.set(name, value),
            removeAttribute: name => attrs.delete(name),
        };
    }
    const html = element(); document.documentElement = html;
    const body = element(html); body.css.set(primitive, 'blue');
    const panel = element(body), trigger = element(panel), popup = element(body);
    const computed = (node, name) => document.defaultView.getComputedStyle(node).getPropertyValue(name);
    return { document, html, body, panel, trigger, popup, computed, element, media };
}

test('generated runtime token names match all canonical registries and optional icon hook', () => {
    assert.equal(readFileSync(join(root, 'packages/core/theme/tokenNames.ts'), 'utf8').replace(/\r\n/g, '\n'), renderThemeTokenNames(root));
    assert.equal(themeTokenNames.length, 264);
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

const schemeAttr = 'data-eui-scheme';

test('document appearance is independent of override maps and system mode follows OS preference', () => {
    const f = fixture(); const theme = createThemeController(f.html);
    assert.equal(theme.getScheme(), 'system'); assert.equal(theme.getResolvedScheme(), 'light');
    assert.equal(f.html.getAttribute(schemeAttr), null);
    f.media.setDark(true); assert.equal(theme.getResolvedScheme(), 'dark');
    theme.setScheme('light'); assert.equal(theme.getResolvedScheme(), 'light');
    theme.apply({ [primitive]: 'red' }); assert.equal(theme.getScheme(), 'light');
    theme.setScheme('dark'); assert.equal(f.computed(f.html, primitive), 'red');
    theme.reset(); assert.equal(theme.getScheme(), 'dark'); assert.equal(f.computed(f.html, primitive), '');
    theme.setScheme('system'); assert.equal(theme.getResolvedScheme(), 'dark');
    f.media.setDark(false); assert.equal(theme.getResolvedScheme(), 'light');
    theme.resetScheme(); assert.equal(f.html.getAttribute(schemeAttr), null); theme.dispose();
});

test('scheme ownership restores original attributes and preserves external edits', () => {
    const f = fixture(); f.html.setAttribute(schemeAttr, 'light');
    const theme = createThemeController(f.html);
    theme.setScheme('dark'); theme.setScheme('system'); theme.resetScheme();
    assert.equal(f.html.getAttribute(schemeAttr), 'light');
    theme.setScheme('dark'); f.html.setAttribute(schemeAttr, 'system'); theme.resetScheme();
    assert.equal(f.html.getAttribute(schemeAttr), 'system');
    theme.setScheme('dark'); f.html.setAttribute(schemeAttr, 'light'); theme.setScheme('system'); theme.dispose();
    assert.equal(f.html.getAttribute(schemeAttr), 'light');
});

test('invalid schemes, non-root setters and disposed operations reject without writes or events', () => {
    const f = fixture(); const theme = createThemeController(f.html), local = createThemeController(f.panel);
    let events = 0; f.document.addEventListener(eventName, () => events++);
    for (const bad of ['auto', '', null, 1, undefined]) assert.throws(() => theme.setScheme(bad), TypeError);
    assert.throws(() => local.setScheme('dark'), /document.documentElement/);
    assert.throws(() => local.resetScheme(), /document.documentElement/);
    assert.equal(events, 0); assert.equal(f.html.getAttribute(schemeAttr), null);
    theme.setScheme('dark'); assert.equal(local.getResolvedScheme(), 'dark');
    local.dispose(); theme.dispose(); assert.equal(f.html.getAttribute(schemeAttr), null);
    for (const action of [() => theme.setScheme('light'), theme.resetScheme, theme.getScheme, theme.getResolvedScheme]) assert.throws(action, /disposed/);
});

test('OS changes refresh actual scoped tokens without changing explicit scheme; closed popups ignore them', () => {
    const f = fixture(); const theme = createThemeController(f.html), scope = new CleanupScope();
    let updates = 0; f.panel.css.set(primitive, 'red');
    bindOverlayTheme(scope, f.trigger, f.popup, () => updates++);
    assert.equal(f.computed(f.popup, primitive), 'red');
    f.panel.css.set(primitive, 'green'); f.media.setDark(true);
    assert.equal(f.computed(f.popup, primitive), 'green'); assert.equal(updates, 1);
    theme.setScheme('light'); assert.equal(updates, 2);
    f.panel.css.set(primitive, 'purple'); f.media.setDark(false); assert.equal(updates, 3);
    assert.equal(theme.getResolvedScheme(), 'light'); assert.equal(f.computed(f.popup, primitive), 'purple');
    theme.setScheme('system'); assert.equal(updates, 4);
    f.panel.css.set(primitive, 'orange'); f.media.setDark(true);
    assert.equal(f.computed(f.popup, primitive), 'orange'); assert.equal(updates, 5);
    scope.clear(); f.media.setDark(false); assert.equal(updates, 5);
    assert.equal(f.computed(f.popup, primitive), 'blue'); theme.dispose();
});

test('checkbox mirrors explicit document mode on connection and refresh, not its own token scope', () => {
    const f = fixture(); const theme = createThemeController(f.html);
    const checkbox = sourceComponent('checkbox', 'EUICheckbox');
    checkbox.hostEl = f.element(f.panel);
    theme.setScheme('dark'); checkbox.connectedCallback();
    assert.equal(checkbox.hostEl.getAttribute('data-eui-checkbox-scheme'), 'dark');
    theme.setScheme('light'); checkbox.syncColorScheme();
    assert.equal(checkbox.hostEl.getAttribute('data-eui-checkbox-scheme'), 'light');
    theme.setScheme('system'); checkbox.syncColorScheme();
    assert.equal(checkbox.hostEl.getAttribute('data-eui-checkbox-scheme'), null);
    theme.dispose();
});

test('scheme resolution works without a window or matchMedia', () => {
    const f = fixture(); f.document.defaultView = undefined;
    const theme = createThemeController(f.html);
    assert.equal(theme.getResolvedScheme(), 'light');
    theme.setScheme('dark'); assert.equal(theme.getResolvedScheme(), 'dark'); theme.dispose();
});

test('generated branding applies through the controller, unlinks aliases and restores owned declarations independently of scheme', () => {
    const { createBrandTheme } = load(join(root, 'packages/core/theme/themeRuntime.ts'));
    const f = fixture();
    f.body.css.delete(primitive);
    f.html.style.setProperty('--color-info-300', '#112233', 'important');
    const theme = createThemeController(f.html);
    theme.setScheme('dark');
    theme.apply({ ...createBrandTheme({ primary: '#6750A4', secondary: '#0D9488', linkInfo: true, linkSuccess: true }), [component]: '#FF00FF' });
    assert.equal(f.computed(f.trigger, '--color-primary-300'), '#6750A4');
    assert.equal(f.computed(f.trigger, '--color-success-300'), '#0D9488');
    assert.equal(f.computed(f.trigger, component), '#FF00FF');
    assert.equal(theme.getScheme(), 'dark');
    theme.apply(createBrandTheme({ primary: '#123' }));
    assert.equal(f.html.style.getPropertyValue('--color-info-300'), '#112233');
    assert.equal(f.html.style.getPropertyPriority('--color-info-300'), 'important');
    assert.equal(f.computed(f.trigger, '--color-success-300'), '');
    assert.equal(f.computed(f.trigger, component), '');
    theme.reset(); assert.equal(f.html.style.getPropertyValue(primitive), '');
    assert.equal(theme.getScheme(), 'dark');
    theme.dispose(); assert.equal(f.html.getAttribute('data-eui-scheme'), null);
});

test('scoped font family owns and restores only its inline declaration and token', () => {
    const f = fixture(); const family = '--font-all-fontFamily';
    f.panel.style.setProperty('font-family', 'serif', 'important');
    const theme = createThemeController(f.panel);
    theme.apply({ [family]: 'monospace' });
    assert.equal(f.panel.style.getPropertyValue('font-family'), `var(${family})`);
    assert.equal(f.panel.style.getPropertyValue(family), 'monospace');
    theme.apply({ [primitive]: 'red' });
    assert.equal(f.panel.style.getPropertyValue('font-family'), 'serif');
    assert.equal(f.panel.style.getPropertyPriority('font-family'), 'important');
    theme.apply({ [family]: 'sans-serif' });
    f.panel.style.setProperty('font-family', 'fantasy'); theme.dispose();
    assert.equal(f.panel.style.getPropertyValue('font-family'), 'fantasy');
    const global = createThemeController(f.html); global.apply({ [family]: 'monospace' });
    assert.equal(f.html.style.getPropertyValue('font-family'), ''); global.dispose();
});

test('detached overlay mirrors actual computed family while preserving popup-local overrides and restoring on close', () => {
    const f = fixture(); const scope = new CleanupScope(); const theme = createThemeController(f.panel);
    f.body.css.set('font-family', 'sans-serif'); f.panel.css.set('font-family', 'serif');
    bindOverlayTheme(scope, f.trigger, f.popup, () => {});
    assert.equal(f.computed(f.popup, 'font-family'), 'serif');
    f.panel.css.set('font-family', 'monospace'); theme.refresh();
    assert.equal(f.computed(f.popup, 'font-family'), 'monospace');
    scope.clear(); assert.equal(f.computed(f.popup, 'font-family'), 'sans-serif');
    f.popup.css.set('font-family', 'fantasy');
    bindOverlayTheme(scope, f.trigger, f.popup, () => {});
    assert.equal(f.computed(f.popup, 'font-family'), 'fantasy');
    scope.clear(); theme.dispose();
});

test('new popup and field roles are registered, scoped, mirrored and restored without losing legacy tokens', () => {
    const f = fixture();
    const scope = new CleanupScope();
    const controller = createThemeController(f.panel);
    const overrides = {
        '--eui-popup-border': 'purple', '--eui-popup-hover-background': 'teal',
        '--eui-input-radius': '16px', '--font-buttonMd-fontSize': '1rem',
        [primitive]: 'red',
    };
    controller.apply(overrides);
    bindOverlayTheme(scope, f.trigger, f.popup, () => {});
    for (const [name, value] of Object.entries(overrides)) {
        assert.equal(f.computed(f.trigger, name), value);
        assert.equal(f.computed(f.popup, name), value);
        assert.notEqual(f.computed(f.body, name), value);
    }
    controller.reset();
    for (const name of Object.keys(overrides)) assert.equal(f.computed(f.popup, name), f.computed(f.body, name));
    scope.clear(); controller.dispose();
});


test('detached direction is synchronized before measurement, follows scoped dir changes and restores on close', () => {
    const f = fixture(); const scope = new CleanupScope();
    const observed = []; let changed; let disconnected = 0;
    f.document.defaultView.MutationObserver = class {
        constructor(callback) { changed = callback; }
        observe(node, options) { observed.push([node, options]); }
        disconnect() { disconnected++; }
    };
    f.panel.setAttribute('dir', 'rtl');
    const measured = [];
    const position = createOverlayPositioner((_anchor, _popup, update) => { update(); return () => {}; }, async () => {
        measured.push([f.computed(f.popup, 'direction'), f.popup.getAttribute('dir')]);
        return { x: 1, y: 2 };
    }, bindOverlayTheme);
    position(scope, f.trigger, f.popup);
    assert.deepEqual(measured, [['rtl', 'rtl']]);
    assert.deepEqual(new Set(observed.map(([node]) => node)), new Set([f.trigger, f.panel, f.body, f.html]));
    assert.equal(observed.length, 4);
    assert.ok(observed.every(([, options]) => options.attributes && options.attributeFilter.join() === 'dir' && !options.subtree));
    f.panel.setAttribute('dir', 'ltr'); changed();
    assert.deepEqual(measured.at(-1), ['ltr', 'ltr']);
    f.html.setAttribute('dir', 'rtl'); changed();
    assert.deepEqual(measured.at(-1), ['ltr', 'ltr']);
    f.panel.removeAttribute('dir'); changed();
    assert.deepEqual(measured.at(-1), ['rtl', 'rtl']);
    scope.clear(); assert.equal(disconnected, 1);
    assert.equal(f.popup.getAttribute('dir'), null);
    assert.equal(f.popup.style.getPropertyValue('direction'), '');
    const count = measured.length; changed(); assert.equal(measured.length, count);
});

test('popup direction respects local attributes and CSS, and explicit refresh supports CSS-only scopes', () => {
    const f = fixture(); const scope = new CleanupScope(); const theme = createThemeController(f.panel);
    f.panel.css.set('direction', 'rtl');
    f.popup.setAttribute('dir', 'ltr');
    bindOverlayTheme(scope, f.trigger, f.popup, () => {});
    assert.equal(f.computed(f.popup, 'direction'), 'ltr');
    scope.clear(); assert.equal(f.popup.getAttribute('dir'), 'ltr');
    f.popup.removeAttribute('dir');
    f.popup.style.setProperty('direction', 'ltr', 'important');
    bindOverlayTheme(scope, f.trigger, f.popup, () => {});
    assert.equal(f.popup.getAttribute('dir'), 'ltr');
    scope.clear(); assert.equal(f.popup.style.getPropertyPriority('direction'), 'important');
    f.popup.style.removeProperty('direction');
    bindOverlayTheme(scope, f.trigger, f.popup, () => {});
    assert.equal(f.popup.getAttribute('dir'), 'rtl');
    f.panel.css.set('direction', 'ltr'); theme.refresh();
    assert.equal(f.popup.getAttribute('dir'), 'ltr');
    f.popup.setAttribute('dir', 'rtl'); f.popup.style.setProperty('direction', 'rtl', 'important');
    theme.refresh(); scope.clear();
    assert.equal(f.popup.getAttribute('dir'), 'rtl');
    assert.equal(f.popup.style.getPropertyValue('direction'), 'rtl');
    assert.equal(f.popup.style.getPropertyPriority('direction'), 'important');
    theme.dispose();
});

test('50 overlay theme lifetimes release observers and document/media listeners', () => {
    const f=fixture(),scope=new CleanupScope();let updates=0,activeObservers=0;
    f.document.defaultView.MutationObserver=class {
        constructor(callback){this.callback=callback;this.active=false;}
        observe(){if(!this.active){this.active=true;activeObservers++;}}
        disconnect(){if(this.active){this.active=false;activeObservers--;}}
    };
    for(let i=0;i<50;i++) {
        bindOverlayTheme(scope,f.trigger,f.popup,()=>updates++);
        assert.equal(activeObservers,1);
        f.document.dispatchEvent(new Event(eventName));f.media.setDark(i%2===0);
        assert.equal(updates,2*(i+1));
        scope.clear();assert.equal(activeObservers,0);
        f.document.dispatchEvent(new Event(eventName));f.media.setDark(i%2!==0);
        assert.equal(updates,2*(i+1));
    }
});
