import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inheritIconPaint } from '../../../src/components/icon/iconPaint.ts';

const types = ['solid', 'mini', 'micro', 'outline'] as const;
const brands = new Set(['angular', 'figma', 'javascript', 'react', 'typescript', 'vue']);
const asset = (type: typeof types[number], name: string) =>
    readFileSync(new URL(`../../../packages/icons/${type}/${name}.svg`, import.meta.url), 'utf8');

test('solid, mini and micro paths inherit the SVG fill', () => {
    for (const type of ['solid', 'mini', 'micro'] as const) {
        const svg = inheritIconPaint(asset(type, 'check'), 'check', type);
        assert.match(svg, /^<svg[^>]*fill="currentColor"/);
        assert.match(svg, /<path[^>]*fill="inherit"/);
        assert.doesNotMatch(svg, /fill="#0F172A"/);
    }
});

test('outline paths inherit text color without filling hollow shapes', () => {
    const svg = inheritIconPaint(asset('outline', 'check'), 'check', 'outline');
    assert.match(svg, /^<svg[^>]*fill="none"/);
    assert.match(svg, /<path[^>]*stroke="currentColor"/);
    assert.doesNotMatch(svg, /stroke="#0F172A"/);
});

test('preserves explicitly filled outline details and custom black spinner paths', () => {
    const heavy = inheritIconPaint(asset('outline', 'arrow-down-heavy'), 'arrow-down-heavy', 'outline');
    assert.match(heavy, /<path[^>]*fill="currentColor"/);
    const spinner = inheritIconPaint(asset('mini', 'third-spinner'), 'third-spinner', 'mini');
    assert.match(spinner, /<path[^>]*fill="inherit"/);
    assert.match(spinner, /opacity="0.4"/);
    assert.match(spinner, /<rect[^>]*fill="white"/);
});

test('keeps every intentionally colored brand asset byte-for-byte unchanged', () => {
    for (const type of types) {
        for (const name of brands) {
            const original = asset(type, name);
            assert.equal(inheritIconPaint(original, name, type), original);
        }
    }
});

test('preserves explicit none, masks, stroke widths, and arbitrary paint values', () => {
    const svg = '<svg fill="none"><path fill="none" stroke="black" stroke-width="2"/><path fill="url(#gradient)"/><rect fill="white"/></svg>';
    const actual = inheritIconPaint(svg, 'fixture', 'solid');
    assert.equal(actual, '<svg fill="currentColor"><path fill="none" stroke="currentColor" stroke-width="2"/><path fill="url(#gradient)"/><rect fill="white"/></svg>');
});

test('leaves missing icons empty and is idempotent', () => {
    assert.equal(inheritIconPaint('', 'missing', 'mini'), '');
    const svg = inheritIconPaint(asset('micro', 'check'), 'check', 'micro');
    assert.equal(inheritIconPaint(svg, 'check', 'micro'), svg);
});

test('checks every bundled SVG for geometry preservation and monochrome paint normalization', () => {
    for (const type of types) {
        const directory = new URL(`../../../packages/icons/${type}/`, import.meta.url);
        const files = readdirSync(directory).filter(file => file.endsWith('.svg'));
        assert.ok(files.length > 0);
        for (const file of files) {
            const name = file.slice(0, -4);
            const original = asset(type, name);
            const actual = inheritIconPaint(original, name, type);
            const withoutPaint = (value: string) => value.replace(/\s(?:fill|stroke)="[^"]*"/g, '');
            assert.equal(withoutPaint(actual), withoutPaint(original), `${type}/${name}: geometry or attributes changed`);
            if (!brands.has(name)) {
                assert.doesNotMatch(actual, /\s(?:fill|stroke)="(?:#0f172a|#111827|black)"/i, `${type}/${name}`);
            }
        }
    }
});
