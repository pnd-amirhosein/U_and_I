import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { root, evaluateSource, component, nodes, withClass } from '../helpers/component-source.mjs';
import { auditTokens } from '../../validation/audit-tokens.mjs';

const defaults = evaluateSource(join(root, 'packages/core/theme/tokenNames.ts'), () => {}).typographyDefaults;
const { createTypographyTheme } = evaluateSource(join(root, 'packages/core/theme/typographyTheme.ts'), id => {
    assert.equal(id, './tokenNames.js'); return { typographyDefaults: defaults };
});

test('generated typography defaults match all 28 primitive declarations', () => {
    const expected = Object.fromEntries(auditTokens(root).definitions.filter(t => t.name.startsWith('--font-')).map(t => [t.name, t.value]));
    assert.equal(Object.keys(defaults).length, 28);
    assert.deepEqual(defaults, expected);
    assert.deepEqual(createTypographyTheme({ fontFamily: defaults['--font-all-fontFamily'], scale: 1, weightOffset: 0 }), defaults);
});

test('typography generation scales all fifteen sizes and twelve weights and preserves unrelated token families', () => {
    const result = createTypographyTheme({ scale: 1.25, weightOffset: 100 });
    assert.equal(Object.keys(result).length, 27);
    assert.equal(result['--font-form-fontSize'], '20px');
    assert.equal(result['--font-caption-fontSize'], '15px');
    assert.equal(result['--font-button-fontWeight'], '700');
    for (const [name, value] of Object.entries(result)) {
        assert.ok(Object.hasOwn(defaults, name));
        if (name.endsWith('fontSize')) {
            assert.ok(Math.abs(parseFloat(value) - parseFloat(defaults[name]) * 1.25) < 1e-9, name);
            assert.equal(value.endsWith('rem'), defaults[name].endsWith('rem'), name);
        }
        else assert.equal(Number(value), Number(defaults[name]) + 100);
    }
});

test('typography options are independent, deterministic and rounded', () => {
    assert.deepEqual(createTypographyTheme({}), {});
    assert.deepEqual(createTypographyTheme({ fontFamily: ' system-ui, "Yekan Bakh", sans-serif ' }), { '--font-all-fontFamily': 'system-ui, "Yekan Bakh", sans-serif' });
    assert.equal(createTypographyTheme({ scale: 1.12345 })['--font-form-fontSize'], '17.98px');
    assert.equal(createTypographyTheme({ weightOffset: -200 })['--font-smallButton-fontWeight'], '100');
    assert.equal(createTypographyTheme({ weightOffset: 200 })['--font-h1-fontWeight'], '900');
    assert.equal(createTypographyTheme({ scale: .75 })['--font-form-fontSize'], '12px');
    assert.equal(createTypographyTheme({ scale: 1.5 })['--font-form-fontSize'], '24px');
});

test('typography rejects malformed options, unsafe declarations and out-of-range numbers', () => {
    for (const options of [null, [], 5, { fontFamily: '' }, { fontFamily: 5 }, { fontFamily: 'serif; color:red' }, { fontFamily: 'serif !important' }, { fontFamily: 'serif\n' }]) {
        assert.throws(() => createTypographyTheme(options), TypeError);
    }
    for (const options of [{ scale: NaN }, { scale: Infinity }, { scale: '1' }, { scale: .74 }, { scale: 1.51 }, { weightOffset: 201 }, { weightOffset: -201 }, { weightOffset: .5 }, { weightOffset: null }]) {
        assert.throws(() => createTypographyTheme(options), RangeError);
    }
});

for (const kind of ['day', 'week']) {
    test(`Calendar ${kind} remeasures hour geometry and disposes resources on disconnect`, () => {
        const view = component(`calendars/eui-calendar-body/eui-calendar-${kind}`, kind === 'day' ? 'EUIDayView' : 'EUIWeekView');
        let height = 72, cardHeight = 300, observer, observed = [], disconnects = 0;
        const hour = {}, card = { getBoundingClientRect: () => ({ height: cardHeight }) }, grid = { style: {} };
        const document = new EventTarget();
        document.defaultView = { getComputedStyle: () => ({ height: `${height}px` }), ResizeObserver: class {
            constructor(callback) { observer = callback; }
            observe(target) { observed.push(target); }
            disconnect() { disconnects++; }
        } };
        view.hostEl = { attributes: [], ownerDocument: document, isConnected: true, querySelector: selector => selector === '.day-time' ? hour : selector === '.month-card-container' && kind === 'day' ? card : selector === '.days-grid' ? grid : null };
        Object.assign(view, { year: 2026, month: 0, week: 2, day: 14, currentDay: 14, selectedDate: new Date(2026, 0, 15), calendarEvents: [{ title: 'Meeting', startDate: new Date(2026, 0, 15, 9, 30), dueDate: new Date(2026, 0, 15, 11) }] });
        const eventStyle = () => nodes(view.render(), withClass('event-pack'))[0].props.style;
        view.componentDidLoad();
        assert.deepEqual(eventStyle(), { top: '684px', height: '108px' });
        assert.equal(view.pxPerHour, 72); assert.equal(view.pxPerMinute, 1.2);
        assert.deepEqual(observed, kind === 'day' ? [hour, card] : [hour]);
        height = 90; cardHeight = 375;
        document.dispatchEvent(new Event('eui:theme-change'));
        assert.equal(view.pxPerHour, 90); assert.equal(view.pxPerMinute, 1.5);
        assert.deepEqual(eventStyle(), { top: '855px', height: '135px' });
        if (kind === 'day') assert.equal(grid.style.height, '375px');
        height = 108; observer(); assert.equal(view.pxPerHour, 108);
        height = 0; observer(); assert.equal(view.pxPerHour, 108);
        const stale = observer;
        view.disconnectedCallback(); assert.equal(disconnects, 1);
        height = 54; stale(); document.dispatchEvent(new Event('eui:theme-change')); assert.equal(view.pxPerHour, 108);
        view.connectedCallback(); assert.equal(view.pxPerHour, 54);
        view.disconnectedCallback(); assert.equal(disconnects, 2);
    });
}
