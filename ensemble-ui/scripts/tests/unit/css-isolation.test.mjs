import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { auditCss, inspectStylesheet } from '../../validation/audit-css.mjs';
import { component, nodes, root, withClass } from '../helpers/component-source.mjs';

const report = auditCss(root);
const style = name => report.files.find(file => file.file === `src/components/${name}/${name === 'radio-group' ? 'radio' : name}.scss`);
const source = name => readFileSync(join(root, style(name).file), 'utf8');
const portals = {
    autocomplete: ['eui-autocomplete-suggestions'],
    dropdown: ['eui-dropdown-suggestions'],
    chips: ['eui-chips-suggestions', 'eui-chips-selected-menu'],
    datepicker: ['eui-datepicker-menu'],
    'color-picker': ['eui-color-picker-popup'],
};

test('light-DOM internal roots have explicit owners, with native Button and Badge exceptions', () => {
    for (const file of report.files.filter(file => file.kind === 'component' && !file.owners.includes('eui-checkbox'))) {
        if (file.owners.some(tag => ['eui-button', 'eui-badge'].includes(tag))) continue;
        for (const rule of file.roots) {
            assert.ok(['element-anchor', 'prefixed-class'].includes(rule.kind), `${file.file}:${rule.line} ${rule.selector}`);
        }
    }
    assert.equal(report.summary.lightRootKinds['host-pseudo-light'] ?? 0, 0);
    assert.equal(report.summary.components, 39);
    assert.deepEqual(report.missingStyles, []);
});

test('Tree scopes both bare list states and generic classes without increasing specificity', () => {
    const selectors = style('tree').roots.map(rule => rule.selector);
    assert.ok(selectors.includes(':where(eui-tree .tree) li:hover'));
    assert.ok(selectors.includes(':where(eui-tree .tree) li:has(.selected):not(:has(> .children))'));
    assert.ok(selectors.every(selector => selector.startsWith(':where(eui-tree')));
    assert.equal(selectors.length, 21); // includes selected-title, focused selection and forced-colors fallback
    assert.ok(selectors.includes(':where(eui-tree) .tree li[aria-selected="true"]:focus-visible > .tree-item > .title'));
    assert.ok(selectors.includes(':where(eui-tree) .tree li[aria-selected="true"] > .tree-item > .title'));
    assert.ok(selectors.includes(':where(eui-tree) .tree li:focus-visible > .tree-item'));
    assert.ok(selectors.includes(':where(eui-tree) .tree-item > .title'));
});

test('zero-specificity owner guards are recognized but arbitrary or mixed branches are not', () => {
    const r = inspectStylesheet('fixture.scss', ':where(eui-card), :where(eui-card) > .crd, :where(eui-tree .tree) li, :where(eui-chips, .eui-chips-selected-menu) .chip, :where(eui-card, .foreign) .crd, :where(:root) .crd {color:red}');
    assert.deepEqual(r.roots.map(rule => rule.kind), ['element-anchor', 'element-anchor', 'element-anchor', 'element-anchor', 'other', 'other']);
});

test('all six portal selectors are independently namespaced and generic animation names are gone', () => {
    for (const [folder, names] of Object.entries(portals)) {
        const file = style(folder);
        for (const name of names) {
            assert.ok(file.roots.some(rule => rule.selector === `.${name}`), name);
            assert.ok(report.files.filter(other => other !== file).every(other => !other.roots.some(rule => rule.selector === `.${name}`)), name);
        }
        assert.ok(!file.roots.some(rule => /^\.(?:suggestion-list|chips-menu|date-context-menu|color-picker-popup|rotate|icon-end)(?:$|\s)/.test(rule.selector)), folder);
    }
    assert.ok(!report.repeatedKeyframes.some(group => group.key === 'spin'));
    for (const name of ['autocomplete', 'dropdown', 'chips']) {
        assert.ok(style(name).keyframes.some(frame => frame.name === `eui-${name}-spin`));
        assert.match(source(name), new RegExp(`animation: eui-${name}-spin `));
    }
});

// A minimal DOM fixture exercises the actual handwritten popup creation methods.
// The existing source harness mocks Floating UI and Stencil; no compiled DOM is claimed.
function domFixture(t) {
    const prior = globalThis.document;
    const appended = [];
    class Element extends EventTarget {
        constructor(tag) { super(); this.tag = tag; }
        className = ''; style = {}; isConnected = true; children = []; parentNode = null; nextSibling = null;
        attrs = new Map();
        setAttribute(name, value) { this.attrs.set(name, String(value)); }
        getAttribute(name) { return this.attrs.get(name) ?? null; }
        removeAttribute(name) { this.attrs.delete(name); }
        classList = { remove: (...names) => { this.className = this.className.split(/\s+/).filter(name => !names.includes(name)).join(' '); }, add: (...names) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' '); } };
        appendChild(child) { if(child.tag==='#fragment'){for(const item of child.children.splice(0))this.appendChild(item);return child;} this.children.push(child); child.parentNode = this; return child; }
        querySelector() { return new Element('div'); }
        remove() { this.isConnected = false; }
    }
    const body = new Element('body');
    body.appendChild = child => { appended.push(child); child.parentNode = body; return child; };
    globalThis.document = { body, documentElement: {lang:'en'}, createElement: tag => new Element(tag), createDocumentFragment: () => new Element('#fragment') };
    t.after(() => { if (prior === undefined) delete globalThis.document; else globalThis.document = prior; });
    return { appended, element: tag => new Element(tag) };
}

test('Autocomplete, Dropdown and both Chips menus create their own portal classes and retain old class names', t => {
    const f = domFixture(t);
    for (const [folder, name, method, cleanup, expected] of [
        ['autocomplete', 'EUIAutoComplete', 'renderDropdown', 'cleanupDropdown', 'eui-autocomplete-suggestions'],
        ['dropdown', 'EUIDropdown', 'renderDropdown', 'cleanupDropdown', 'eui-dropdown-suggestions'],
        ['chips', 'EUIChips', 'renderChips', 'cleanupChips', 'eui-chips-suggestions'],
        ['chips', 'EUIChips', 'renderChipsMenu', 'cleanupChipsMenu', 'eui-chips-selected-menu'],
    ]) {
        const c = component(folder, name); c.suggestions = ['one']; c.selectedChips = ['one'];
        c.hostEl.querySelector = () => f.element('input');
        c[method](); const popup = f.appended.at(-1);
        assert.equal(popup.className, `${method === 'renderChipsMenu' ? 'chips-menu' : 'suggestion-list'} ${expected}`);
        c[cleanup](); assert.equal(popup.isConnected, false);
    }
    assert.equal(f.appended.length, 4);
});

test('Datepicker renders and locates its namespaced popup, and restores it to the original parent', t => {
    const f = domFixture(t);
    const c = component('datepicker', 'EUIDatepicker');
    const markup = c.render();
    const popupNode = nodes(markup, withClass('eui-datepicker-menu'))[0];
    assert.ok(popupNode); assert.ok(withClass('date-context-menu')(popupNode));
    assert.equal(popupNode.props.inert, true, 'initial retained menu must be inert before any opening');
    const popup = f.element('span'); popup.className = popupNode.props.class;
    const sibling = f.element('div'); const parent = { insertBefore(node, before) { assert.equal(node, popup); assert.equal(before, sibling); node.parentNode = this; } };
    sibling.parentNode = parent; popup.parentNode = parent; popup.nextSibling = sibling;
    const queries = [];
    c.hostEl.querySelector = selector => { queries.push(selector); return selector === '.eui-datepicker-menu' ? popup : f.element('input'); };
    c.renderDatepicker(); assert.equal(queries[0], '.eui-datepicker-menu'); assert.equal(f.appended[0], popup);
    assert.equal(popup.inert, true); assert.equal(popup.style.visibility, 'hidden'); assert.equal(popup.style.display, 'block');
    // Simulate successful positioning, then ensure cleanup restores declarative state.
    c.popupPositioned = true; popup.inert = false;
    assert.equal(nodes(c.render(), withClass('eui-datepicker-menu'))[0].props.inert, undefined);
    c.cleanupDatepicker(); assert.equal(popup.parentNode, parent); assert.equal(popup.style.display, 'none');
    assert.equal(nodes(c.render(), withClass('eui-datepicker-menu'))[0].props.inert, true);
    assert.equal(popup.className, 'date-context-menu eui-datepicker-menu');
    assert.equal(popup.inert, true); assert.equal(popup.style.visibility, 'hidden');
    popup.style.visibility = 'visible'; // A previous positioned opening must not leak into a new one.
    c.renderDatepicker(); assert.equal(popup.inert, true); assert.equal(popup.style.visibility, 'hidden');
    c.cleanupDatepicker(); assert.equal(popup.style.display, 'none');
});

test('Color Picker creates its own popup class and retains close cleanup', t => {
    const f = domFixture(t); const c = component('color-picker', 'EUIColorPicker');
    c.hostEl.ownerDocument = globalThis.document;
    c.componentWillLoad(); c.hostEl.querySelector = () => f.element('span');
    c.showPopup(); const popup = f.appended[0];
    assert.equal(popup.className, 'color-picker-popup eui-color-picker-popup');
    c.cancelColor(); assert.equal(popup.isConnected, false); assert.equal(c.popupEl, null);
});

test('Calendar card/view selectors belong to their individual hosts, not the outer Calendar', () => {
    const r = style('calendars');
    for (const owner of r.owners) assert.ok(r.roots.some(rule => rule.selector.startsWith(`:where(${owner}) > .eui--`)), owner);
    assert.equal(r.owners.length, 10);
    assert.ok(source('datepicker').includes('.eui--mntcard {'));
});

test('native Button variants, modes, sizes and Badge class contracts remain supported', () => {
    const button = style('button').roots.map(rule => rule.selector);
    const disabled = button.find(selector => selector.startsWith('button:disabled:where('));
    assert.ok(disabled);
    for (const selector of button.filter(selector => selector.startsWith('button[') || selector.startsWith('.btn'))) {
        assert.ok(disabled.includes(selector.replace(/^button/, '')), selector);
    }
    assert.ok(!button.includes('button:disabled'));
    assert.ok(style('badge').roots.some(rule => rule.selector === '.bdg'));
});
