import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { component, nodes, root, withClass } from '../helpers/component-source.mjs';
import { expandSharedStyles, withoutComments } from '../../validation/audit-tokens.mjs';

const source = name => {
    const path = join(root, `src/components/${name}/${name}.scss`);
    return postcss.parse(withoutComments(expandSharedStyles(root, path, readFileSync(path, 'utf8'))));
};
function rule(tree, selector, parent) {
    const matches = [];
    const normalized = value => value?.replace(/\s+/g, ' ');
    tree.walkRules(r => {
        if (normalized(r.selector) !== normalized(selector) || (parent && normalized(r.parent.selector) !== normalized(parent))) return;
        for (let ancestor = r.parent; ancestor; ancestor = ancestor.parent) {
            if (ancestor.type === 'atrule' && ancestor.name === 'include' && ancestor.params.startsWith('scheme.')) return;
        }
        matches.push(r);
    });
    assert.equal(matches.length, 1, `${selector} in ${parent ?? 'stylesheet'}`);
    return matches[0];
}
const value = (r, prop) => r.nodes.filter(n => n.type === 'decl' && n.prop === prop).at(-1)?.value;

function railFixture() {
    const nav = component('side-nav', 'EUISidenav');
    const cap = new Map();
    const panel = { children: [], style: { setProperty: (k, v) => cap.set(k, v), removeProperty: k => cap.delete(k) }, getBoundingClientRect: () => ({ left: 80, right: 140 }) };
    const items = [];
    const document = { documentElement: { clientWidth: 320 }, defaultView: { getComputedStyle: item => item.padding ?? { paddingLeft: '12px', paddingRight: '12px', borderLeftWidth: '0px', borderRightWidth: '1px' } } };
    panel.ownerDocument = document;
    const rail = new Map();
    const host = Object.assign(nav.hostEl, { ownerDocument: document, style: { getPropertyValue: k => rail.get(k) ?? '', setProperty: (k, v) => rail.set(k, v), removeProperty: k => rail.delete(k) }, querySelectorAll: () => items, querySelector: () => panel });
    const item = (width, left, right, owner = host) => ({
        closest: () => owner, padding: { paddingLeft: `${left}px`, paddingRight: `${right}px` },
        querySelector: () => width === null ? null : { getBoundingClientRect: () => ({ width }) },
    });
    return { nav, host, cap, rail, items, item, document, panel };
}

test('Side Nav handles empty rails and reserves the widest owned icon and its actual item padding', () => {
    const f = railFixture();
    f.nav.componentDidLoad();
    assert.equal(f.rail.get('--snv-rail-width'), undefined);
    assert.equal(f.cap.get('--snv-available-width'), '240px');
    f.items.push(f.item(null, 8, 8), f.item(24, 6, 8), f.item(32, 4.5, 6.5), f.item(500, 8, 8, {}));
    f.nav.componentDidUpdate();
    assert.equal(f.rail.get('--snv-rail-width'), 'calc(43px + var(--space-2xl))');
    f.items.push(f.item(48, 8, 8));
    f.nav.onThemeChange();
    assert.equal(f.rail.get('--snv-rail-width'), 'calc(64px + var(--space-2xl))');
    f.items.length = 0;
    f.nav.componentDidUpdate();
    assert.equal(f.rail.get('--snv-rail-width'), undefined);
});

test('Side Nav viewport cap follows the physical anchor in both directions and refreshes on resize and interaction', () => {
    const f = railFixture();
    f.nav.componentDidLoad();
    f.document.documentElement.clientWidth = 200;
    f.nav.onViewportResize();
    assert.equal(f.cap.get('--snv-available-width'), '120px');
    f.nav.direction = 'rtl';
    f.nav.onRailEnter();
    assert.equal(f.cap.get('--snv-available-width'), '140px');
    f.nav.onRailFocus();
    assert.equal(f.cap.get('--snv-available-width'), '140px');
    const css = source('side-nav');
    const expanded = rule(css, '&:hover,\n        &:focus-within', '.snv');
    assert.equal(value(expanded, 'width'), 'min(var(--snv-expanded-width, 100%), var(--snv-available-width))');
    assert.equal(value(expanded, 'max-width'), 'var(--snv-available-width)');
    assert.equal(value(expanded, 'overflow-y'), 'auto');
    assert.equal(value(rule(css, '.text'), 'white-space'), 'nowrap');
    assert.equal(value(rule(css, '.text'), 'text-overflow'), 'ellipsis');
    assert.equal(value(rule(css, '.item .text'), 'overflow-wrap'), undefined);
});

test('Tree expanded branches are intrinsically sized without a fixed height ceiling', () => {
    const tree = source('tree');
    assert.equal(value(rule(tree, ':where(eui-tree) .children'), 'height'), '0');
    assert.equal(value(rule(tree, ':where(eui-tree) .children.expanded'), 'height'), 'auto');
    assert.equal(value(rule(tree, ':where(eui-tree) .children.expanded'), 'max-height'), undefined);
    assert.equal(value(rule(tree, ':where(eui-tree) .tree-item > .title'), 'overflow-wrap'), 'anywhere');
    const c = component('tree', 'EUITree');
    c.data = [{ Title: 'Large branch', id: 'a', Children: Array.from({ length: 60 }, (_, i) => ({ Title: String(i) })) }];
    c.collapse = true;
    assert.ok(!withClass('expanded')(nodes(c.render(), withClass('children'))[0]));
    c.toggle(c.data[0]);
    const branch = nodes(c.render(), withClass('children'))[0];
    assert.ok(withClass('expanded')(branch));
    assert.equal(branch.children.length, 60);
});

test('text controls reserve normal-flow action space, wrap when constrained, and retain compact clear geometry', () => {
    for (const owner of ['input', 'textarea']) {
        const tree = source(owner);
        assert.equal(value(rule(tree, `.${owner}`), 'flex-wrap'), 'wrap');
        const native = rule(tree, owner, `.${owner}`);
        assert.equal(value(native, 'min-width'), '0');
        assert.equal(value(native, 'flex'), '1 1 4ch');
        assert.equal(value(native, 'box-sizing'), 'border-box');
        const bar = rule(tree, '.icon-bar', `.${owner}`);
        assert.equal(value(bar, 'position'), undefined);
        assert.equal(value(bar, 'flex-wrap'), 'wrap');
        assert.equal(value(bar, 'max-width'), '100%');
        assert.equal(value(rule(tree, '&:not(:has(> *))', '.icon-bar'), 'display'), 'none');
    }
    const clear = rule(source('input'), '.input :where(.icon-bar) > eui-icon.clear-button');
    assert.equal(value(clear, 'width'), 'var(--space-3xl)');
    assert.equal(value(clear, 'height'), 'var(--space-3xl)');
    assert.equal(value(rule(source('textarea'), '.textarea'), 'resize'), 'vertical');
    assert.equal(value(rule(source('textarea'), 'textarea', '.textarea'), 'resize'), 'none');
});

test('navigation controls wrap text or scroll internally without deleting items or reducing icons', () => {
    const stepper = source('stepper');
    assert.equal(value(rule(stepper, 'eui-stepper .stp'), 'overflow-x'), 'auto');
    assert.equal(value(rule(stepper, '.title', 'eui-stepper .stp .step .bottom'), 'overflow-wrap'), 'anywhere');
    const tab = source('tab');
    assert.equal(value(rule(tab, ':where(eui-tab) > .tb'), 'overflow-x'), 'auto');
    assert.equal(value(rule(tab, '.tab-item', ':where(eui-tab) > .tb'), 'flex'), '0 0 auto');
    assert.equal(value(rule(tab, '.icon', '.tab-item'), 'flex'), '0 0 24px');
    const paginator = source('paginator');
    assert.equal(value(rule(paginator, ':where(eui-paginator) > .pg'), 'overflow-x'), 'auto');
    assert.equal(value(rule(paginator, '.item', ':where(eui-paginator) > .pg'), 'flex-shrink'), '0');
    assert.equal(value(rule(source('breadcrumb'), ':where(eui-breadcrumb) > .brd'), 'flex-wrap'), 'wrap');
});

test('detached menus retain ownership and bound their geometry to the viewport', () => {
    for (const owner of ['autocomplete', 'dropdown', 'chips']) {
        const tree = source(owner);
        const selector = owner === 'chips' ? '.eui-chips-suggestions,\n.eui-chips-selected-menu' : `.eui-${owner}-suggestions`;
        const menu = rule(tree, selector);
        assert.equal(value(menu, 'max-width'), 'calc(100vw - 16px)');
        assert.equal(value(menu, 'max-height'), 'min(200px, calc(100vh - 16px))');
        assert.equal(value(rule(tree, '& li', selector), 'overflow-wrap'), 'anywhere');
    }
    const picker = source('color-picker');
    assert.equal(value(rule(picker, '.eui-color-picker-popup'), 'max-width'), 'calc(100vw - 16px)');
    assert.equal(value(rule(picker, '.color-area', '.eui-color-picker-popup'), 'width'), '100%');
    assert.equal(value(rule(source('datepicker'), '.eui-datepicker-menu'), 'max-height'), 'calc(100vh - 16px)');
});

test('Chips reserves flow space for selected pills and the counter without losing selection or typing behavior', () => {
    const c = component('chips', 'EUIChips');
    c.defaultValue = ['Alpha', 'Beta'];
    c.placeholder = 'Search';
    c.componentWillLoad();
    const selected = c.render();
    const input = nodes(selected, n => n.tag === 'eui-input')[0];
    const cover = nodes(input, withClass('chips-cover'))[0];
    const actions = nodes(input, withClass('icon-end'))[0];
    assert.equal(cover.props.slot, 'icon-end');
    assert.equal(actions.props.slot, 'icon-end');
    assert.equal(nodes(cover, withClass('chip')).length, 2);
    assert.equal(nodes(actions, withClass('counter'))[0].children[0], 2);
    assert.equal(input.props.placeholder, '');
    c.typingModeEnabled();
    const typing = c.render();
    assert.equal(nodes(typing, withClass('chips-cover')).length, 0);
    assert.equal(nodes(typing, withClass('counter')).length, 1);
    assert.equal(nodes(typing, n => n.tag === 'eui-input')[0].props.placeholder, 'Search');
    assert.deepEqual(c.selectedChips, ['Alpha', 'Beta']);
    assert.equal(value(rule(source('chips'), ':where(eui-chips) .chips .input-wrapper .input > .icon-bar'), 'display'), 'contents');
});
