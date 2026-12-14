import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classNames } from '../../../packages/core/utils/helpers/classNames.ts';

test('joins static and conditional class fragments', () => {
    assert.equal(classNames('input-wrapper', true && 'compact', 'custom'), 'input-wrapper compact custom');
    assert.equal(classNames('input-wrapper', false && 'compact', 'custom'), 'input-wrapper custom');
});

test('ignores absent and empty class fragments', () => {
    assert.equal(classNames('', false, null, undefined, '  '), '');
    assert.equal(classNames(), '');
});

test('normalizes HTML whitespace and deduplicates tokens in original order', () => {
    assert.equal(classNames('  first\tsecond\n', 'second\rthird\ffirst'), 'first second third');
    assert.equal(classNames('foo', 'Foo', 'foo'), 'foo Foo');
});

test('retains literal class names containing non-HTML whitespace', () => {
    assert.equal(classNames('one\u00a0two', 'three'), 'one\u00a0two three');
});

test('composes weekday and navigation state classes without object interpolation', () => {
    const weekdays = Array.from({ length: 7 }, (_, i) => classNames('weekday', i + 1 === 7 && 'weekend'));
    assert.deepEqual(weekdays, [...Array(6).fill('weekday'), 'weekday weekend']);
    assert.equal(classNames('item previous-button', true && 'disable'), 'item previous-button disable');
});
