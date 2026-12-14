import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { component, evaluateSource, nodes, root, withClass } from '../helpers/component-source.mjs';
import { expandSharedStyles, withoutComments } from '../../validation/audit-tokens.mjs';

const calendar = evaluateSource(join(root, 'packages/core/utils/helpers/date/calendar.utils.ts'), id => { throw new Error(id); });
const sunday = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
const dateKey = d => [d.getFullYear(), d.getMonth(), d.getDate()].join('-');
const sheet = name => {
    const path = join(root, `src/components/${name}/${name}.scss`);
    return postcss.parse(withoutComments(expandSharedStyles(root, path, readFileSync(path, 'utf8'))));
};
function rule(tree, selector, parent) {
    const found = [];
    tree.walkRules(r => {
        if (r.selector.replace(/\s+/g, ' ') === selector.replace(/\s+/g, ' ') && (!parent || r.parent.selector === parent) &&
            !ancestors(r).some(a => a.type === 'atrule' && a.params === 'scheme.dark')) found.push(r);
    });
    assert.equal(found.length, 1, selector);
    return found[0];
}
const ancestors = n => { const result = []; for (let p = n.parent; p; p = p.parent) result.push(p); return result; };
const value = (r, prop) => r.nodes.filter(n => n.type === 'decl' && n.prop === prop).at(-1)?.value;

test('Week index uses local calendar days, including Sunday midnight and the final row in every month', () => {
    for (let year = 2023; year <= 2028; year++) for (let month = 0; month < 12; month++) {
        const grid = calendar.removeExtraWeek(calendar.getCalendarDays(year, month), month);
        const last = new Date(year, month + 1, 0).getDate();
        for (let day = 1; day <= last; day++) for (const hour of [0, 12, 23]) {
            const date = new Date(year, month, day, hour);
            const expected = Math.floor((new Date(year, month, 1).getDay() + day - 1) / 7);
            assert.equal(calendar.getCurrentWeekIndex(date), expected, date.toString());
            assert.equal(calendar.getCurrentWeekIndex(date, grid), expected, date.toString());
            assert.equal(dateKey(grid[expected * 7]), dateKey(sunday(date)));
        }
        assert.equal(calendar.getCurrentWeekIndex(new Date(year - 1, month, 1), grid), -1);
    }
});

test('Calendar week arrows advance distinct seven-day rows and reverse across month, year and DST boundaries', () => {
    const nav = component('calendars/eui-calendar-body/eui-calendar-navigator', 'EUICalendarNavigator');
    const parent = component('calendars/eui-calendar', 'EUICalendar');
    nav.calendarViewMode = parent.calendarViewMode = 'week';
    nav.selectedDate = parent.selectedDate = new Date(2023, 10, 1);
    nav.componentWillLoad(); parent.componentWillLoad();
    const events = [];
    nav.dateChange = { emit: date => { events.push(date); parent.onDateChange({ detail: date }); } };
    const initial = sunday(nav.currentDate);
    for (const direction of [1, -1]) for (let i = 0; i < 80; i++) {
        const expected = sunday(nav.currentDate);
        expected.setDate(expected.getDate() + 7 * direction);
        const button = nodes(nav.render(), withClass(direction > 0 ? 'next-button' : 'previous-button'))[0];
        button.props.onClick();
        assert.equal(dateKey(sunday(nav.currentDate)), dateKey(expected));
        assert.equal(nav.getNavigatorInfo(nav.currentDate).value, calendar.getCurrentWeekIndex(nav.currentDate) + 1);
        const week = nodes(parent.render(), n => n.tag === 'eui-week-view')[0].props;
        const grid = calendar.removeExtraWeek(calendar.getCalendarDays(week.year, week.month), week.month);
        assert.equal(dateKey(grid[week.week * 7]), dateKey(expected));
        assert.equal(grid.slice(week.week * 7, (week.week + 1) * 7).length, 7);
    }
    assert.equal(events.length, 160);
    assert.equal(dateKey(sunday(nav.currentDate)), dateKey(initial));
});

test('Vertical Stepper does not create a scrollport or extend the last connector; horizontal scrolling stays available', () => {
    const css = sheet('stepper');
    const horizontal = rule(css, 'eui-stepper .stp');
    const vertical = rule(css, 'eui-stepper .stp.stp--vertical');
    assert.equal(value(horizontal, 'overflow-x'), 'auto');
    assert.equal(value(horizontal, 'overflow-y'), 'hidden');
    assert.equal(value(vertical, 'overflow'), 'visible');
    assert.equal(value(rule(css, '.step:last-child .top', vertical.selector), 'height'), '100%');
});

test('Paginator fits its intrinsic width and active-page artwork stays within the item bounds', () => {
    const css = sheet('paginator');
    const pg = rule(css, ':where(eui-paginator) > .pg');
    assert.equal(value(pg, 'width'), 'max-content');
    assert.equal(value(pg, 'max-width'), '100%');
    assert.equal(value(pg, 'box-sizing'), 'border-box');
    assert.equal(value(pg, 'overflow-x'), 'auto');
    assert.equal(value(pg, 'overflow-y'), 'hidden');
    const frame = rule(css, '&::after', '.item');
    assert.equal(value(frame, 'inset'), '0');
    for (const property of ['top', 'inset-inline-end', 'width', 'height']) assert.equal(value(frame, property), undefined);
});

test('Textarea, navigation scrollports and Side Nav reuse thin scheme-aware native scrollbars', () => {
    for (const [name, selectors] of [['textarea', ['.textarea', 'textarea']], ['stepper', ['eui-stepper .stp']], ['paginator', [':where(eui-paginator) > .pg']], ['side-nav', ['.snv']]]) {
        const css = sheet(name);
        for (const selector of selectors) {
            const base = [], dark = [];
            css.walkDecls(/^scrollbar-(?:width|color)$/, d => {
                // Match the actual receiving rule, rather than a parent that
                // happens to contain another scrollable child.
                const chain = ancestors(d);
                if (chain.find(p => p.type === 'rule')?.selector !== selector) return;
                (chain.some(a => a.type === 'atrule' && a.params === 'scheme.dark') ? dark : base).push([d.prop, d.value]);
            });
            assert.ok(base.some(([p, v]) => p === 'scrollbar-width' && v === 'thin'), `${name} ${selector}`);
            assert.ok(base.some(([p, v]) => p === 'scrollbar-color' && v === 'var(--color-neutral-400) transparent'), selector);
            assert.ok(dark.some(([p, v]) => p === 'scrollbar-color' && v === 'var(--color-neutral-300) transparent'), selector);
        }
    }
    const css = sheet('textarea');
    assert.equal(value(rule(css, '.textarea'), 'resize'), 'vertical');
    assert.equal(value(rule(css, 'textarea', '.textarea'), 'resize'), 'none');
});

test('Datepicker day, month and year cells use its existing toolbar semantic hover role in both schemes', () => {
    const css = sheet('datepicker');
    const cell = rule(css, '.eui-datepicker-menu .date-container :is(.eui--mntcard, .eui--yrcard, .eui--dcdcard) :is(.days-grid, .months-grid, .decade-grid) :is(.day-cell, .year-cell):hover');
    assert.equal(value(cell, 'background-color'), 'var(--eui-surface-hover-strong, var(--color-neutral-100))');
    assert.equal(value(cell.nodes.find(n => n.params === 'scheme.dark'), 'background-color'), 'var(--eui-surface-hover-strong, var(--color-neutral-700))');
    assert.equal(value(cell, 'color'), undefined);
    assert.equal(value(cell, 'border'), undefined);
});

test('Side Nav measures intrinsic group widths, restores inline styles, refreshes the cap and honors reduced motion', () => {
    const nav = component('side-nav', 'EUISidenav');
    const style = () => {
        const values = new Map(), priorities = new Map();
        return { getPropertyValue: k => values.get(k) ?? '', getPropertyPriority: k => priorities.get(k) ?? '',
            setProperty: (k, v, p = '') => { values.set(k, v); priorities.set(k, p); }, removeProperty: k => { values.delete(k); priorities.delete(k); } };
    };
    const groupStyle = style(); groupStyle.setProperty('width', '50%', 'important'); groupStyle.setProperty('max-width', '100%');
    let width = 190;
    const group = { matches: () => true, style: groupStyle, getBoundingClientRect: () => {
        assert.equal(groupStyle.getPropertyValue('width'), 'max-content');
        assert.equal(groupStyle.getPropertyValue('max-width'), 'none');
        return { width };
    } };
    const document = { documentElement: { clientWidth: 320 }, defaultView: { getComputedStyle: () => ({ paddingLeft: '12px', paddingRight: '12px', borderLeftWidth: '1px', borderRightWidth: '0px' }) } };
    const panel = { ownerDocument: document, children: [group], style: style(), getBoundingClientRect: () => ({ left: 70, right: 130 }) };
    nav.hostEl.ownerDocument = document; nav.hostEl.style = style(); nav.hostEl.querySelector = () => panel;
    nav.componentDidLoad();
    assert.equal(panel.style.getPropertyValue('--snv-expanded-width'), '215px');
    assert.equal(groupStyle.getPropertyValue('width'), '50%');
    assert.equal(groupStyle.getPropertyPriority('width'), 'important');
    assert.equal(groupStyle.getPropertyValue('max-width'), '100%');
    width = 290; nav.onThemeChange();
    assert.equal(panel.style.getPropertyValue('--snv-expanded-width'), '315px');
    assert.equal(panel.style.getPropertyValue('--snv-available-width'), '250px');
    nav.direction = 'rtl'; nav.onRailEnter();
    assert.equal(panel.style.getPropertyValue('--snv-available-width'), '130px');
    panel.children = []; nav.onRailFocus();
    assert.equal(panel.style.getPropertyValue('--snv-expanded-width'), '');
    const css = sheet('side-nav');
    assert.equal(value(rule(css, '.snv'), 'transition'), 'width var(--transition-normal)');
    assert.equal(value(rule(css, '&:hover,\n        &:focus-within', '.snv'), 'width'), 'min(var(--snv-expanded-width, 100%), var(--snv-available-width))');
    const reduced = css.nodes.find(n => n.params === '(prefers-reduced-motion: reduce)');
    assert.equal(value(reduced.nodes[0], 'transition'), 'none');
});


test('Datepicker retained popup is absent from layout and hit testing until positioned', () => {
    const css = sheet('datepicker');
    const shell = rule(css, '.eui-datepicker-menu');
    assert.equal(value(shell, 'display'), 'none');
    assert.equal(value(shell, 'visibility'), 'hidden');
    assert.equal(value(shell, 'pointer-events'), 'none');
    assert.equal(value(rule(css, '&[style*="visibility: visible"]', shell.selector), 'pointer-events'), 'auto');
});

test('Textarea resize wrapper has no transition even without reduced motion', () => {
    const css = sheet('textarea');
    assert.equal(value(rule(css, '.textarea'), 'transition'), 'none');
    assert.equal(value(rule(css, 'textarea', '.textarea'), 'transition'), 'none');
});

test('Chip remove artwork shares a fixed unpadded box and chip foreground across field and portal', () => {
    const css = sheet('chips');
    const pill = rule(css, ':where(eui-chips, .eui-chips-selected-menu) .chip');
    assert.equal(value(pill, 'gap'), 'var(--space-xs)');
    const icons = rule(css, '.eui-chips-selected-menu .chip > eui-icon,\n:where(eui-chips) .chips .input-wrapper .input .chips-box .chip > eui-icon');
    for (const prop of ['width', 'height']) assert.equal(value(icons, prop), 'var(--space-2xl)');
    assert.equal(value(icons, 'flex'), '0 0 var(--space-2xl)');
    assert.equal(value(icons, 'padding'), '0');
    assert.equal(value(icons, 'color'), 'inherit');
    const artwork = rule(css, '> eui-icon > .icon-wrapper', pill.selector);
    assert.equal(value(artwork, 'color'), 'inherit');
    assert.equal(value(rule(css, 'svg', artwork.selector), 'fill'), 'currentColor');
    const chips = component('chips', 'EUIChips');
    chips.selectedChips = ['one'];
    const remove = nodes(chips.render(), n => n.tag === 'eui-icon' && n.props.name === 'x-mark');
    assert.equal(remove.length, 1);
    assert.equal(remove[0].props.type, 'solid');
});

test('Calendar navigator arrows have identical artwork and fixed geometry independent of view label', () => {
    const css = sheet('calendars');
    const arrows = rule(css, ':is(.previous-button, .next-button)', ':where(eui-calendar-navigator) > .eui--calendar-navigator');
    assert.equal(value(arrows, 'flex'), '0 0 auto');
    const icon = rule(css, '> eui-icon', arrows.selector);
    assert.equal(value(icon, 'width'), 'calc(var(--space-2xl) + var(--space-sm))');
    assert.equal(value(icon, 'height'), value(icon, 'width'));
    const nav = component('calendars/eui-calendar-body/eui-calendar-navigator', 'EUICalendarNavigator');
    nav.currentDate = new Date(2024, 1, 8);
    for (const mode of ['day', 'week', 'month', 'year']) {
        nav.calendarViewMode = mode;
        assert.deepEqual(nodes(nav.render(), n => n.tag === 'eui-icon').map(n => [n.props.name, n.props.type]), [['chevron-left', 'mini'], ['chevron-right', 'mini']]);
    }
});


test('styled selector hosts never forward CSS strings into nested Stencil editors', () => {
    for (const [folder, name] of [['chips','EUIChips'],['dropdown','EUIDropdown'],['autocomplete','EUIAutoComplete'],['datepicker','EUIDatepicker']]) {
        const c = component(folder,name);
        c.styleValue = 'color: red; --qa-internal: yes';
        c.nativeAttrs = { 'data-qa': 'initial' };
        c.hostEl.attributes = [{name:'style',value:'display:block;width:360px;--qa-host:yes'},{name:'title',value:'Host title'}];
        for (const state of ['initial','updated']) {
            c.nativeAttrs = {'data-qa':state};
            const view = c.render();
            const editor = nodes(view,n=>n.tag==='eui-input')[0];
            assert.ok(editor,folder);
            assert.equal(editor.props.style,undefined,folder);
            assert.equal(editor.props.title,'Host title',folder);
            assert.equal(editor.props['data-qa'],state,folder);
            assert.deepEqual(view.props.style,{color:'red','--qa-internal':'yes'},folder);
            c.hostEl.attributes[0].value='width:400px;--qa-host:changed';
        }
    }
});

test('styled primitive and Calendar hosts keep their own styleValue object and native attributes', () => {
    for (const [folder,name,tag] of [['button','EUIButton','button'],['input','EUIInput','input'],['textarea','EUITextarea','textarea'],['calendars/eui-calendar-body/eui-calendar-header','EUICalendarHeader','div']]) {
        const c=component(folder,name);
        c.hostEl.attributes=[{name:'style',value:'width:640px;--qa-host:yes'},{name:'data-qa-host',value:'kept'}];
        c.styleValue='color: red; --qa-internal: yes';
        c.nativeAttrs={'data-qa-explicit':'kept'};
        const view=c.render();
        const all=nodes(view,()=>true);
        assert.ok(all.some(n=>n.tag===tag),folder);
        assert.ok(all.every(n=>typeof n.props.style!=='string'),folder);
        assert.ok(all.some(n=>n.props.style?.['--qa-internal']==='yes'),folder);
        assert.ok(all.some(n=>n.props['data-qa-host']==='kept'&&n.props['data-qa-explicit']==='kept'),folder);
        assert.ok(all.every(n=>!n.props.style?.['--qa-host']),folder);
    }
});
