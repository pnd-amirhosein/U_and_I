import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { auditTokens, expandSharedStyles, readSemanticTokens, readComponentTokens, scanTokenSource, tokenMetadataDefinitions, withoutComments } from '../../validation/audit-tokens.mjs';
import { root, evaluateSource } from '../helpers/component-source.mjs';

const read = file => readFileSync(join(root, file), 'utf8');
const registry = readSemanticTokens(root);
const components = readComponentTokens(root);
const defaults = evaluateSource(join(root, 'packages/core/theme/tokenNames.ts'), () => {}).typographyDefaults;
const { createTypographyTheme } = evaluateSource(join(root, 'packages/core/theme/typographyTheme.ts'), id => {
    assert.equal(id, './tokenNames.js'); return { typographyDefaults: defaults };
});
const sizes = [['sm', 'Sm', '0.6rem'], ['md', 'Md', '0.875rem'], ['lg', 'Lg', '1.1rem']];

test('all native and custom Button size variants retain their rem defaults and scale without changing root units', () => {
    const css = postcss.parse(withoutComments(read('src/components/button/button.scss')));
    for (const [size, key, value] of sizes) {
        const name = `--font-button${key}-fontSize`;
        assert.equal(defaults[name], value);
        const matches = [];
        css.walkRules(rule => {
            if (rule.selector.includes(`.btn--${size}`) && rule.selector.includes(`button[size="${size}"]`)) {
                matches.push(...rule.nodes.filter(n => n.type === 'decl' && n.prop === 'font-size'));
            }
        });
        assert.equal(matches.length, 1);
        assert.equal(matches[0].value, `var(${name})`);
        for (const scale of [.75, 1, 1.25, 1.5]) {
            const scaled = createTypographyTheme({ scale })[name];
            assert.ok(scaled.endsWith('rem'));
            assert.ok(Math.abs(parseFloat(scaled) - parseFloat(value) * scale) < 1e-9);
        }
        assert.equal(createTypographyTheme({ weightOffset: 100 })[name], undefined);
    }
});

test('every component stylesheet except the inherited Icon hook consumes a registered semantic or component token after expansion', () => {
    const files = auditTokens(root).files.filter(f => f.file.startsWith('src/components/') && f.file.endsWith('.scss'));
    assert.equal(files.length, 29);
    for (const { file } of files) {
        const refs = scanTokenSource(expandSharedStyles(root, join(root, file), read(file))).references;
        if (file.endsWith('/icon.scss')) {
            assert.ok(refs.some(r => r.name === '--icon-color'));
            continue;
        }
        assert.ok(refs.some(r => Object.hasOwn(registry, r.name) || Object.hasOwn(components, r.name)), file);
    }
});

test('popup shared roles appear in each actual consumer and metadata retains complete fallback chains', () => {
    const defs = tokenMetadataDefinitions(root, read('packages/core/theme/tokens.scss'));
    for (const owner of ['autocomplete', 'dropdown', 'chips']) {
        const file = `src/components/${owner}/${owner}.scss`;
        const refs = new Set(scanTokenSource(expandSharedStyles(root, join(root, file), read(file))).references.map(r => r.name));
        for (const name of ['--eui-surface', '--eui-text', '--eui-popup-border', '--eui-popup-hover-background', '--eui-popup-hover-text']) {
            assert.ok(refs.has(name), `${owner}: ${name}`);
            assert.equal(defs.get(name), `var(${registry[name].light})`);
        }
    }
    assert.equal(defs.get('--eui-input-border'), 'var(--eui-border, var(--color-neutral-200))');
    assert.equal(defs.get('--eui-checkbox-selected-color'), 'var(--eui-selection-accent, var(--color-secondary-300))');
    assert.equal(defs.get('--eui-textarea-border'), 'var(--color-neutral-500)');
});

test('new hooks preserve meaningful role distinctions and light inherited text-control backgrounds', () => {
    assert.equal(components['--eui-input-invalid-color'].fallback, '--eui-field-invalid');
    assert.equal(components['--eui-textarea-invalid-color'].fallback, '--eui-field-invalid');
    assert.equal(components['--eui-card-background'].fallback, '--eui-surface-accent');
    assert.equal(components['--eui-chips-chip-background'].fallback, '--eui-selection-surface');
    assert.equal(registry['--eui-popup-border'].light, '--color-neutral-500');
    assert.equal(registry['--eui-popup-border'].dark, '--color-neutral-500');
    for (const owner of ['input', 'textarea']) {
        const tree = postcss.parse(withoutComments(read(`src/components/${owner}/${owner}.scss`)));
        const wrapper = tree.nodes.find(n => n.type === 'rule' && n.selector.includes(`.${owner}-wrapper`));
        const field = wrapper.nodes.find(n => n.type === 'rule' && n.selector === `.${owner}`);
        assert.equal(field.nodes.filter(n => n.type === 'decl' && n.prop === 'background-color').at(-1).value, 'inherit');
        assert.ok(field.nodes.some(n => n.type === 'decl' && n.prop === 'border-radius' && n.value === `var(--eui-${owner}-radius, var(--radius-lg))`));
    }
});
