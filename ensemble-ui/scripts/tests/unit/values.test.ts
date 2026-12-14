import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampNumber, formatSelectionLabel, normalizeRatio, stepNumericValue, toText } from '../../../packages/core/utils/helpers/values.ts';

test('normalizes only nullish text to empty and preserves meaningful falsy values', () => {
    assert.equal(toText(undefined), '');
    assert.equal(toText(null), '');
    assert.equal(toText(''), '');
    assert.equal(toText(0), '0');
    assert.equal(toText(false), 'false');
    assert.equal(toText('  '), '  ');
});

test('clamps finite values to an ordered range', () => {
    assert.equal(clampNumber(-1, 0, 1), 0);
    assert.equal(clampNumber(0.42, 0, 1), 0.42);
    assert.equal(clampNumber(2, 0, 1), 1);
    assert.equal(clampNumber(-5, -10, -2), -5);
});

test('uses the lower bound for non-finite values', () => {
    for (const value of [NaN, Infinity, -Infinity]) {
        assert.equal(clampNumber(value, 3, 10), 3);
    }
});

test('normalizes ratios with nonzero and negative lower bounds', () => {
    assert.equal(normalizeRatio(75, 50, 100), 0.5);
    assert.equal(normalizeRatio(0, -10, 10), 0.5);
    assert.equal(normalizeRatio(-100, -10, 10), 0);
    assert.equal(normalizeRatio(100, -10, 10), 1);
});

test('invalid, reversed, zero-width or overflowing ranges yield a finite empty ratio', () => {
    assert.equal(normalizeRatio(5, 5, 5), 0);
    assert.equal(normalizeRatio(5, 10, 0), 0);
    assert.equal(normalizeRatio(5, NaN, 10), 0);
    assert.equal(normalizeRatio(5, 0, Infinity), 0);
    assert.equal(normalizeRatio(0, -Number.MAX_VALUE, Number.MAX_VALUE), 0);
    assert.equal(normalizeRatio(NaN, 0, 10), 0);
});

test('steps text-backed numbers in both directions and preserves string output', () => {
    assert.equal(stepNumericValue('0', 2, 1), '2');
    assert.equal(stepNumericValue('0', 2, -1), '-2');
    assert.equal(stepNumericValue('-2', 1, 1), '-1');
    assert.equal(stepNumericValue('4', 0, 1), '4');
});

test('decimal steps avoid common binary floating-point artifacts', () => {
    assert.equal(stepNumericValue('0.1', 0.2, 1), '0.3');
    assert.equal(stepNumericValue('0.3', 0.1, -1), '0.2');
    assert.equal(stepNumericValue('-0.1', 0.2, -1), '-0.3');
    let value = '0';
    for (let i = 0; i < 10; i++) value = stepNumericValue(value, 0.1, 1)!;
    assert.equal(value, '1');
});

test('handles complete decimal and exponent notation', () => {
    assert.equal(stepNumericValue(' .5 ', 0.1, 1), '0.6');
    assert.equal(stepNumericValue('+1.2e-3', 0.0001, 1), '0.0013');
    assert.equal(stepNumericValue('2e-8', 1e-8, -1), '1e-8');
    assert.equal(stepNumericValue('1e-120', 1e-120, 1), '2e-120');
});

test('empty, non-decimal, partial and non-finite text starts stepping from zero', () => {
    for (const value of ['', '   ', null, undefined, 'NaN', 'Infinity', '12px', '0x10', '1e999']) {
        assert.equal(stepNumericValue(value, 1, 1), '1');
    }
});

test('respects both bounds without losing a zero bound', () => {
    assert.equal(stepNumericValue('0.9', 0.2, 1, 0, 1), '1');
    assert.equal(stepNumericValue('0.1', 0.2, -1, 0, 1), '0');
    assert.equal(stepNumericValue('-10', 1, 1, 0, 10), '0');
    assert.equal(stepNumericValue('10', 1, -1, 0, 5), '5');
    assert.equal(stepNumericValue('0', 1, 1, undefined, 0), '0');
    assert.equal(stepNumericValue('0', 1, -1, 0), '0');
    assert.equal(stepNumericValue('1', 1, 1, 0, 0), '0');
});

test('invalid stepping configuration and overflow do not return a replacement value', () => {
    for (const step of [-1, NaN, Infinity]) assert.equal(stepNumericValue('2', step, 1), undefined);
    assert.equal(stepNumericValue('2', 1, 1, 10, 0), undefined);
    assert.equal(stepNumericValue('2', 1, 1, NaN), undefined);
    assert.equal(stepNumericValue('2', 1, 1, 0, Infinity), undefined);
    assert.equal(stepNumericValue(String(Number.MAX_VALUE), Number.MAX_VALUE, 1), undefined);
});

test('selection labels preserve primitive zero, false, empty strings and null', () => {
    assert.equal(formatSelectionLabel(0), '0');
    assert.equal(formatSelectionLabel(false), 'false');
    assert.equal(formatSelectionLabel(''), '');
    assert.equal(formatSelectionLabel(null), 'null');
});

test('resolved selection fields preserve falsy values and the three-field display limit', () => {
    const item = { title: 'Fallback' };
    assert.equal(formatSelectionLabel(item, [0]), '0');
    assert.equal(formatSelectionLabel(item, [false]), 'false');
    assert.equal(formatSelectionLabel(item, ['']), '');
    assert.equal(formatSelectionLabel(item, [null, 0, false, 'third', 'fourth']), '0 | false | third');
    assert.equal(formatSelectionLabel(item, [['a', 'b']]), 'a,b');
});

test('selection fallback skips missing fields but keeps valid falsy title and name', () => {
    assert.equal(formatSelectionLabel({ title: 0, name: 'Name' }), '0');
    assert.equal(formatSelectionLabel({ title: null, name: false }, [undefined]), 'false');
    assert.equal(formatSelectionLabel({ title: '', name: 'Name' }), '');
    assert.equal(formatSelectionLabel({ name: 'Name' }, []), 'Name');
    assert.equal(formatSelectionLabel({ id: 0 }, [null]), 'Item (ID: 0)');
});

test('selection formatting does not mutate the resolved values or source item', () => {
    const item = Object.freeze({ name: 'Name' });
    const values = Object.freeze([0, false, null, 'last']);
    assert.equal(formatSelectionLabel(item, values), '0 | false | last');
    assert.deepEqual(values, [0, false, null, 'last']);
});
