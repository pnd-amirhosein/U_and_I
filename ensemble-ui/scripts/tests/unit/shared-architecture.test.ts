import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateText } from '../../../packages/core/utils/helpers/validation.ts';
import { filterByDisplayField } from '../../../packages/core/utils/helpers/deep.ts';

test('text validation accepts absent rules and preserves optional empty text', () => {
    assert.equal(validateText(''), true);
    assert.equal(validateText('', {}), true);
    assert.equal(validateText(' ', { required: true }), false);
    assert.equal(validateText('0', { required: true }), true);
});

test('length rules preserve inclusive limits and do not trim the value', () => {
    const rules = { minLength: 2, maxLength: 3 };
    assert.equal(validateText('a', rules), false);
    assert.equal(validateText('ab', rules), true);
    assert.equal(validateText(' ab', rules), true);
    assert.equal(validateText('abcd', rules), false);
});

test('pattern rules preserve normal matching', () => {
    assert.equal(validateText('abc', { pattern: /^[a-z]+$/ }), true);
    assert.equal(validateText('abc1', { pattern: /^[a-z]+$/ }), false);
});

test('global and sticky patterns are deterministic without changing caller lastIndex', () => {
    for (const pattern of [/abc/g, /abc/y]) {
        pattern.lastIndex = 2;
        assert.equal(validateText('abc', { pattern }), true);
        assert.equal(validateText('abc', { pattern }), true);
        assert.equal(validateText('xyz', { pattern }), false);
        assert.equal(pattern.lastIndex, 2);
    }
});

test('custom validation runs after built-in rules and returns the original result', () => {
    let calls = 0;
    const custom = (value: string) => { calls++; return value === 'ok' ? true : 'Invalid'; };
    assert.equal(validateText('', { required: true, custom }), false);
    assert.equal(calls, 0);
    assert.equal(validateText('ok', { custom }), true);
    assert.equal(validateText('no', { custom }), 'Invalid');
    assert.equal(validateText('no', { custom: () => false }), false);
    assert.equal(validateText('no', { custom: () => '' }), '');
    assert.equal(calls, 2);
});

test('display-field filtering preserves order, references and case-insensitive matches', () => {
    const first = { name: 'Red Nail Polish' };
    const second = { name: 'RED lipstick' };
    const items = Object.freeze([first, { name: 'Blue' }, second]);
    const result = filterByDisplayField(items, 'name', 'rEd');
    assert.deepEqual(result, [first, second]);
    assert.equal(result[0], first);
    assert.equal(items.length, 3);
});

test('display-field filtering supports nested arrays and meaningful falsy values', () => {
    const items = [{ rows: [{ name: 0 }] }, { rows: [{ name: false }] }, { rows: [{ name: '' }] }, { rows: [] }];
    assert.deepEqual(filterByDisplayField(items, 'rows.name', '0'), [items[0]]);
    assert.deepEqual(filterByDisplayField(items, 'rows.name', 'FALSE'), [items[1]]);
    assert.deepEqual(filterByDisplayField(items, 'rows.name', ''), items.slice(0, 3));
});

test('display-field filtering keeps missing-field and malformed-data behavior', () => {
    assert.deepEqual(filterByDisplayField([{ other: 'x' }, null], 'name', ''), []);
    assert.deepEqual(filterByDisplayField(null as unknown as string[], 'name', 'x'), []);
    assert.deepEqual(filterByDisplayField([], 'name', 'x'), []);
});
