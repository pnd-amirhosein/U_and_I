import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStyleString } from '../../../packages/core/utils/helpers/parseStyle.ts';

test('returns undefined for absent or empty component styles', () => {
    assert.equal(parseStyleString(), undefined);
    assert.equal(parseStyleString(''), undefined);
    assert.deepEqual(parseStyleString(' ; '), {});
});

test('preserves existing simple style behavior and camelCase keys', () => {
    assert.deepEqual(parseStyleString(' width: 25vw; min-width: 10px; backgroundColor: red; opacity: 0 '), {
        width: '25vw', minWidth: '10px', backgroundColor: 'red', opacity: '0',
    });
});

test('preserves URL schemes and delimiters inside CSS functions', () => {
    const url = 'url(https://example.com/a;b.png?x=1:y)';
    assert.deepEqual(parseStyleString(`background-image: ${url}; color: red`), { backgroundImage: url, color: 'red' });
});

test('preserves quoted data URIs', () => {
    const uri = 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\'></svg>")';
    assert.deepEqual(parseStyleString(`background-image:${uri}; width:20px`), { backgroundImage: uri, width: '20px' });
});

test('preserves quoted semicolons, colons and escaped quotes', () => {
    const value = String.raw`"label: \"a;b\""`;
    assert.deepEqual(parseStyleString(`content:${value}; font-family:'A;B', sans-serif`), {
        content: value, fontFamily: "'A;B', sans-serif",
    });
});

test('preserves nested functions, bracket blocks and escaped delimiters', () => {
    assert.deepEqual(parseStyleString(String.raw`width:calc(var(--width, 20px) + 2px); --payload:{a:[b;c]}; --escaped:a\;b`), {
        width: 'calc(var(--width, 20px) + 2px)', '--payload': '{a:[b;c]}', '--escaped': String.raw`a\;b`,
    });
});

test('preserves case-sensitive custom property names and normalizes vendor prefixes', () => {
    assert.deepEqual(parseStyleString('--Theme-Accent: #06f; --theme-accent: red; -webkit-transform: scale(1); -ms-transform: none'), {
        '--Theme-Accent': '#06f', '--theme-accent': 'red', WebkitTransform: 'scale(1)', msTransform: 'none',
    });
});

test('handles comments without consuming quoted comment text', () => {
    assert.deepEqual(parseStyleString('/* before: ; */ color: red; width:calc(1px /* ; */ + 2px); content:"/* text */"'), {
        color: 'red', width: 'calc(1px   + 2px)', content: '"/* text */"',
    });
});

test('uses the last value for duplicate normalized keys', () => {
    assert.deepEqual(parseStyleString('min-width:10px; minWidth:20px; color:red; color:blue'), {
        minWidth: '20px', color: 'blue',
    });
});

test('ignores malformed declarations and incomplete trailing values', () => {
    assert.deepEqual(parseStyleString('bad; : red; width: ; invalid key: value; color:red; height: 3px); opacity:0; content:"unfinished'), {
        color: 'red', opacity: '0',
    });
    assert.deepEqual(parseStyleString('width:10px; background:url(unclosed'), { width: '10px' });
    assert.deepEqual(parseStyleString('width:10px; color:red /* unfinished'), { width: '10px' });
});

test('returns independent style objects and retains raw priority text', () => {
    const first = parseStyleString('color:red !important')!;
    first.color = 'blue';
    assert.deepEqual(parseStyleString('color:red !important'), { color: 'red !important' });
});
