import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getNativeAttributes } from '../../../packages/core/utils/helpers/nativeAttributes.ts';

const attr = (name: string, value = '') => ({ name, value });

test('excludes shared component attributes in HTML and Stencil spellings', () => {
    const attributes = [
        attr('class', 'example'), attr('styleValue', 'color:red'),
        attr('stylevalue'), attr('style-value'), attr('nativeAttrs'),
        attr('nativeattrs'), attr('native-attrs'), attr('CLASS'),
        attr('title', 'Example'),
    ];
    assert.deepEqual(getNativeAttributes(attributes), { title: 'Example' });
});

test('excludes component-owned camelCase and kebab-case attributes', () => {
    const attributes = [
        attr('size', 'sm'), attr('variant', 'primary'), attr('noClearButton'),
        attr('noclearbutton'), attr('no-clear-button'), attr('DEFAULTVALUE'),
        attr('default-value'), attr('data-default-value', 'keep'),
        attr('aria-label', 'Continue'),
    ];
    assert.deepEqual(getNativeAttributes(attributes, ['size', 'variant', 'noClearButton', 'defaultValue']), {
        'data-default-value': 'keep', 'aria-label': 'Continue',
    });
});

test('preserves native attribute names and raw values', () => {
    const attributes = [
        attr('id', 'field'), attr('name', 'email'), attr('disabled'),
        attr('required', 'required'), attr('readonly', 'false'),
        attr('tabindex', '-1'), attr('aria-describedby', 'hint'),
        attr('data-test', 'field'), attr('value', 'hello'),
    ];
    assert.deepEqual(getNativeAttributes(attributes), Object.fromEntries(attributes.map(a => [a.name, a.value])));
});

test('only excludes component-specific native names when requested', () => {
    const attributes = [attr('type', 'submit'), attr('size', '20'), attr('value', 'abc')];
    assert.deepEqual(getNativeAttributes(attributes, ['size']), { type: 'submit', value: 'abc' });
    assert.deepEqual(getNativeAttributes(attributes, ['type', 'value']), { size: '20' });
});

test('accepts a live-style array-like collection and reads current values each time', () => {
    const attributes = { 0: attr('title', 'before'), 1: attr('hidden'), length: 2 };
    const first = getNativeAttributes(attributes);
    attributes[0] = attr('title', 'after');
    assert.deepEqual(first, { title: 'before', hidden: '' });
    assert.deepEqual(getNativeAttributes(attributes), { title: 'after', hidden: '' });
});

test('does not mutate inputs and produces a fresh object for empty attributes', () => {
    const attributes = Object.freeze([Object.freeze(attr('title', 'hello'))]);
    const exclusions = Object.freeze(['size']);
    const first = getNativeAttributes(attributes, exclusions);
    first.title = 'changed';
    assert.deepEqual(getNativeAttributes(attributes, exclusions), { title: 'hello' });
    assert.deepEqual(getNativeAttributes([]), {});
    assert.notEqual(getNativeAttributes([]), getNativeAttributes([]));
});

test('keeps explicit nativeAttrs precedence available at the component call site', () => {
    const attrs = getNativeAttributes([attr('title', 'host'), attr('disabled')]);
    const nativeAttrs = { title: 'explicit', disabled: false };
    assert.deepEqual({ ...attrs, ...nativeAttrs }, { title: 'explicit', disabled: false });
});


test('keeps ordinary host style on the host instead of forwarding CSS strings', () => {
    const attrs = [attr('style', 'display:block;width:360px;--brand:blue'), attr('title', 'field')];
    assert.deepEqual(getNativeAttributes(attrs), { title: 'field' });
    attrs[0] = attr('STYLE', 'width:400px');
    assert.deepEqual(getNativeAttributes(attrs, ['disabled']), { title: 'field' });
    assert.equal(attrs[0].value, 'width:400px');
    assert.deepEqual(getNativeAttributes([attr('style'), attr('data-style', 'kept')]), { 'data-style': 'kept' });
});


test('does not forward framework ref and key metadata as native attributes', () => {
    const attributes = [attr('ref', '[object Object]'), attr('REF', 'callback'),
        attr('key', 'item'), attr('KEY', 'item-2'), attr('data-ref', 'kept'),
        attr('data-key', 'kept'), attr('aria-label', 'Field'), attr('name', 'customer')];
    assert.deepEqual(getNativeAttributes(attributes), {
        'data-ref': 'kept', 'data-key': 'kept', 'aria-label': 'Field', name: 'customer',
    });
    assert.equal(attributes[0].value, '[object Object]');
});
