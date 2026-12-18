import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readField, deepGet, deepEqual } from '../../../packages/core/utils/helpers/deep.ts';
import { readInputValue } from '../../../packages/core/utils/helpers/events.ts';
import { CalendarViewEnum, isCalendarView } from '../../../packages/core/utils/helpers/enums.ts';

test('reads dynamic fields without dropping falsy values', () => {
    assert.equal(readField({ label: 0 }, 'label'), 0);
    assert.equal(readField({ label: false }, 'label'), false);
    assert.equal(readField({ label: '' }, 'label'), '');
    assert.equal(readField('abc', 'length'), 3);
});

test('missing or nullish fields return undefined', () => {
    assert.equal(readField(null, 'name'), undefined);
    assert.equal(readField(undefined, 'name'), undefined);
    assert.equal(readField({}, 'name'), undefined);
});

test('deep field lookup retains nested and array traversal semantics', () => {
    assert.deepEqual(deepGet({ rows: [{ name: 'A' }, { name: 0 }, { name: false }] }, 'rows.name'), ['A', 0, false]);
    assert.deepEqual(deepGet({ inner: { name: '' } }, 'inner.name'), ['']);
    assert.deepEqual(deepGet({ inner: null }, 'inner.name'), []);
    assert.deepEqual(deepGet({ rows: [1, 2] }, 'rows'), []);
});

test('deep equality supports nested records and preserves falsy comparisons', () => {
    assert.equal(deepEqual({ a: [0, false, ''] }, { a: [0, false, ''] }), true);
    assert.equal(deepEqual({ a: [0] }, { a: [false] }), false);
    assert.equal(deepEqual(0, false), false);
});

test('deep equality tolerates shadowed hasOwnProperty and null prototypes', () => {
    assert.equal(deepEqual({ hasOwnProperty: 0 }, { hasOwnProperty: 0 }), true);
    assert.equal(deepEqual({ a: 1 }, Object.assign(Object.create(null), { a: 1 })), true);
    assert.equal(deepEqual({ a: 1 }, Object.assign(Object.create(null), { b: 1 })), false);
});

test('input event reader accepts string values including empty text', () => {
    for (const value of ['abc', '', '0']) {
        const target = Object.assign(new EventTarget(), { value });
        assert.equal(readInputValue({ target }), value);
    }
});

test('input event reader ignores null targets and non-string values', () => {
    assert.equal(readInputValue({ target: null }), undefined);
    assert.equal(readInputValue({ target: new EventTarget() }), undefined);
    assert.equal(readInputValue({ target: Object.assign(new EventTarget(), { value: 42 }) }), undefined);
});

test('calendar view validation accepts every supported enum value only', () => {
    for (const view of Object.values(CalendarViewEnum)) assert.equal(isCalendarView(view), true);
    for (const value of [null, undefined, 'agenda', '', 0, { name: 'day' }]) assert.equal(isCalendarView(value), false);
});
