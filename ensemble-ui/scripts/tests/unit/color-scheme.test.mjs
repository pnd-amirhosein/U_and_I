import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { root } from '../helpers/component-source.mjs';
import { auditTokens } from '../../validation/audit-tokens.mjs';

const report = auditTokens(root);
const policy = 'packages/core/theme/color-scheme.scss';
const policySource = readFileSync(join(root, policy), 'utf8');
const stripComments = css => css.replace(/\/\/[^\n]*/g, '');

// Keep the full set of dark branches in a single scheme policy, not independent
// OS-only selectors that can contradict the selected application mode.
test('all component and global dark branches use the shared color-scheme policy', () => {
    const migrated = report.files.filter(file => file.schemeBlocks);
    assert.ok(migrated.length >= 29);
    assert.ok(migrated.reduce((sum, file) => sum + file.schemeBlocks, 0) >= 123);
    assert.deepEqual(report.files.filter(file => file.darkQueries).map(file => file.file), [policy]);
    for (const { file } of migrated) {
        const source = readFileSync(join(root, file), 'utf8');
        assert.match(source, /@use ["'][^"']*color-scheme["'] as scheme;/, file);
        assert.equal(source.includes('@include scheme.shadow-dark'), file === 'src/components/checkbox/checkbox.scss', file);
    }
    assert.deepEqual(report.semanticMismatches, []);
    assert.deepEqual(report.componentMismatches, []);
});

test('scheme selectors gate system mode and preserve CSS specificity, including the shadow host', () => {
    const ast = postcss.parse(stripComments(policySource));
    const mixins = new Map(ast.nodes.filter(node => node.name === 'mixin').map(node => [node.params, node]));
    assert.ok(mixins.has('dark') && mixins.has('shadow-dark'));
    for (const [name, mixin] of mixins) {
        const attr = name === 'dark' ? 'data-eui-scheme' : 'data-eui-checkbox-scheme';
        let system = 0, explicit = 0;
        mixin.walkAtRules('content', content => {
            const selector = content.parent.selector;
            assert.ok(selector.startsWith(':where('), selector);
            let inMedia = false;
            for (let p = content.parent; p; p = p.parent) {
                if (p.type === 'atrule' && p.name === 'media') {
                    assert.equal(p.params, '(prefers-color-scheme: dark)'); inMedia = true;
                }
            }
            if (inMedia) {
                assert.ok(selector.includes(`:not([${attr}="light"], [${attr}="dark"])`), selector);
                system++;
            } else {
                assert.ok(selector.includes(`[${attr}="dark"]`) && !selector.includes(':not('), selector);
                explicit++;
            }
        });
        assert.equal(system, explicit); assert.ok(system > 0);
    }
});

// Sass may serialize identifier-valued attribute selectors with or without
// quotes. Normalize only our scheme attributes, not arbitrary CSS strings.
function normalizeSchemeSelector(selector) {
    return selector.replace(
        /\[(data-eui-(?:checkbox-)?scheme)\s*=\s*(?:"(light|dark)"|'(light|dark)'|(light|dark))\s*\]/g,
        (_, attr, doubleQuoted, singleQuoted, bare) => `[${attr}=${doubleQuoted ?? singleQuoted ?? bare}]`
    ).replace(/(\[data-eui-(?:checkbox-)?scheme=light\]),\s*(\[data-eui-(?:checkbox-)?scheme=dark\])/g, '$1, $2');
}

function assertEquivalentDarkDeclarations(css, file) {
    const system = [], explicit = [];
    postcss.parse(css).walkDecls(declaration => {
        if (declaration.parent.type !== 'rule') return;
        const selector = normalizeSchemeSelector(declaration.parent.selector);
        let inMedia = false;
        for (let p = declaration.parent; p; p = p.parent) {
            if (p.type === 'atrule' && p.name === 'media' && p.params === '(prefers-color-scheme: dark)') inMedia = true;
        }
        const attr = selector.includes('data-eui-checkbox-scheme') ? 'data-eui-checkbox-scheme' : 'data-eui-scheme';
        // Native color-scheme declarations on the document root are not component state rules.
        if (declaration.prop === 'color-scheme') return;
        if (inMedia) {
            assert.ok(selector.includes(`:not([${attr}=light], [${attr}=dark])`), `${file}: ${selector}`);
            system.push([declaration.prop, declaration.value, !!declaration.important]);
        } else if (selector.includes(`[${attr}=dark]`) && !selector.includes(`:not([${attr}=light]`)) {
            explicit.push([declaration.prop, declaration.value, !!declaration.important]);
        }
    });
    assert.ok(system.length > 0, file);
    assert.deepEqual(explicit, system, file);
}

test('compiled dark declaration comparison accepts quoted and unquoted scheme selectors without masking regressions', () => {
    for (const attr of ['data-eui-scheme', 'data-eui-checkbox-scheme']) {
        const context = condition => attr === 'data-eui-scheme' ? `:root${condition}` : `:host(${condition})`;
        for (const quote of ['', '"', "'"]) {
            const light = `[${attr}=${quote}light${quote}]`;
            const dark = `[${attr}=${quote}dark${quote}]`;
            for (const separator of [', ', ',']) {
                const gate = `:where(${context(`:not(${light}${separator}${dark})`)}) .suggestion-list`;
                const explicit = `:where(${context(dark)}) .suggestion-list`;
                const css = `@media (prefers-color-scheme: dark) { ${gate} { background: var(--color-neutral-900); } }
                    ${explicit} { background: var(--color-neutral-900); }`;
                assertEquivalentDarkDeclarations(css, 'compiled selector fixture');
                assert.throws(() => assertEquivalentDarkDeclarations(css.replace(gate, '.suggestion-list'), 'missing system gate'));
                assert.throws(() => assertEquivalentDarkDeclarations(css.replace(explicit, '.suggestion-list'), 'missing explicit gate'));
                assert.throws(() => assertEquivalentDarkDeclarations(css.replace('var(--color-neutral-900)', 'red'), 'different declaration'));
                assert.throws(() => assertEquivalentDarkDeclarations(css.replace('background: var(--color-neutral-900)', 'background: var(--color-neutral-900) !important'), 'different priority'));
            }
        }
    }
});

// The full developer environment already includes Dart Sass. Run its real
// compiler there; a source-only test environment must not claim Sass passed.
let sass;
try { sass = await import('sass'); }
catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' || !error.message.includes("package 'sass'")) throw error;
}
test('Dart Sass compiles every scheme consumer and emits equivalent explicit/system dark declarations', { skip: !sass && 'Dart Sass not installed' }, () => {
    for (const { file } of report.files.filter(file => file.schemeBlocks)) {
        const css = sass.compile(join(root, file), { style: 'expanded', logger: sass.Logger.silent }).css;
        assertEquivalentDarkDeclarations(css, file);
    }
});
