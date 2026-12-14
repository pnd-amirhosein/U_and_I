import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { root, evaluateSource } from '../helpers/component-source.mjs';

const { createBrandTheme, getColorContrast } = evaluateSource(join(root, 'packages/core/theme/branding.ts'), () => {
    throw new Error('Branding must not load a runtime dependency');
});
const { themeTokenNames } = evaluateSource(join(root, 'packages/core/theme/tokenNames.ts'), () => {});

test('Primary branding generates the existing four shades and intentional branded hover', () => {
    assert.deepEqual(createBrandTheme({ primary: '#0066ff' }), {
        '--color-primary-100': '#CCE0FF', '--color-primary-200': '#4D94FF',
        '--color-primary-300': '#0066FF', '--color-primary-400': '#003D99',
        '--eui-action-primary-hover': '#003D99',
    });
    assert.equal(createBrandTheme({ primary: ' #aBc ' })['--color-primary-300'], '#AABBCC');
});

test('Secondary branding generates six shades without changing status colors', () => {
    const result = createBrandTheme({ secondary: '#5FBE71' });
    assert.deepEqual(Object.keys(result).sort(), [50,100,200,300,400,500].map(n => `--color-secondary-${n}`).sort());
    assert.equal(result['--color-secondary-300'], '#5FBE71');
    assert.equal(result['--color-secondary-400'], '#397244');
    assert.equal(result['--color-secondary-500'], '#1D3922');
});

test('Info and Success linking is independent, explicit and limited to the requested family', () => {
    const options = Object.freeze({ primary: '#123', secondary: '#456' });
    const independent = createBrandTheme(options);
    assert.equal(Object.keys(independent).length, 11);
    for (const key of Object.keys(independent)) assert.doesNotMatch(key, /--color-(info|success|warning|danger|neutral)-/);
    const linked = createBrandTheme({ ...options, linkInfo: true, linkSuccess: true });
    assert.equal(Object.keys(linked).length, 21);
    for (const shade of [100,200,300,400]) assert.equal(linked[`--color-info-${shade}`], linked[`--color-primary-${shade}`]);
    for (const shade of [50,100,200,300,400,500]) assert.equal(linked[`--color-success-${shade}`], linked[`--color-secondary-${shade}`]);
    assert.equal(Object.keys(createBrandTheme({ primary: '#123', linkInfo: true })).length, 9);
    assert.equal(Object.keys(createBrandTheme({ secondary: '#456', linkSuccess: true })).length, 12);
});

test('Palette generation rejects unsupported input without accepting CSS injection or alpha colors', () => {
    for (const value of ['', 'red', '#1234', '#11223344', '#xyz', '#123456; color: red', 12, null]) {
        assert.throws(() => createBrandTheme({ primary: value }), TypeError);
        assert.throws(() => createBrandTheme({ secondary: value }), TypeError);
    }
    for (const options of [null, [], 'blue', { linkInfo: true }, { linkSuccess: true }, { primary: '#fff', linkInfo: 'true' }]) {
        assert.throws(() => createBrandTheme(options), TypeError);
    }
});

test('Brand maps are independent, deterministic and contain only registered names and valid hex values', () => {
    assert.deepEqual(createBrandTheme({}), {});
    for (const color of ['#000', '#fff', '#f00', '#0f0', '#00f', '#abcdef']) {
        const options = { primary: color, secondary: color, linkInfo: true, linkSuccess: true };
        const first = createBrandTheme(options), second = createBrandTheme(options);
        assert.notEqual(first, second); assert.deepEqual(first, second);
        for (const [key, value] of Object.entries(first)) {
            assert.ok(themeTokenNames.includes(key), key); assert.match(value, /^#[0-9A-F]{6}$/);
        }
        first['--color-primary-300'] = '#FFFFFF';
        assert.deepEqual(second, createBrandTheme(options));
    }
});

test('White and black edge cases preserve anchors and shade boundaries', () => {
    const black = createBrandTheme({ primary: '#000', secondary: '#000' });
    assert.equal(black['--color-primary-100'], '#CCCCCC');
    assert.equal(black['--color-primary-400'], '#000000');
    const white = createBrandTheme({ primary: '#fff', secondary: '#fff' });
    assert.equal(white['--color-primary-100'], '#FFFFFF');
    assert.equal(white['--color-primary-400'], '#999999');
    assert.equal(white['--color-secondary-500'], '#4D4D4D');
});

test('Contrast uses linearized sRGB luminance and unrounded WCAG ratios', () => {
    assert.equal(getColorContrast('#fff', '#000'), 21);
    assert.equal(getColorContrast('#ABC', '#aabbcc'), 1);
    assert.ok(Math.abs(getColorContrast('#fff', '#777') - 4.478089453577214) < 1e-10);
    assert.ok(getColorContrast('#fff', '#767676') >= 4.5);
    assert.ok(getColorContrast('#fff', '#777777') < 4.5);
    assert.equal(getColorContrast('#fff', '#6750A4'), getColorContrast('#6750A4', '#fff'));
    assert.throws(() => getColorContrast('transparent', '#fff'), TypeError);
});
