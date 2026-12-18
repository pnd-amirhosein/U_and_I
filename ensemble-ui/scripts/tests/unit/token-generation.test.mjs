import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { root, evaluateSource } from '../helpers/component-source.mjs';
import { synchronizeTokens } from '../../generation/generate-design-tokens.mjs';
import { validateTokenSources } from '../../validation/validate-tokens.mjs';
import { tokenMetadataDefinitions } from '../../validation/audit-tokens.mjs';

function load(file) {
    return evaluateSource(file, id => load(resolve(dirname(file), `${id}.ts`)));
}
const { renderPrimitiveTokens, flattenTokens } = load(join(root, 'packages/core/tokens/generate-tokens.ts'));
const cssFile = 'packages/core/theme/tokens.scss';
const namesFile = 'packages/core/theme/tokenNames.ts';
const semanticFile = 'packages/core/tokens/semantic.json';
const componentFile = 'packages/core/tokens/component.json';
const style = 'src/components/demo/demo.scss';
const css = ':root {\n  --color-a: #fff;\n  --color-b: #000;\n  --radius-lg: 8px;\n}\n';
const validSemantic = { '--eui-role': { light: '--color-a', dark: '--color-b' } };
const validComponent = { '--eui-demo-color': { component: 'demo', fallback: '--eui-role' } };
const validStyle = 'a { color: var(--eui-demo-color, var(--eui-role, var(--color-a))); @include scheme.dark { color: var(--eui-demo-color, var(--eui-role, var(--color-b))); } }';
function fixture(t) {
    const dir = mkdtempSync(join(tmpdir(), 'eui-token-generation-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const write = (file, value) => {
        const path = join(dir, file);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, typeof value === 'string' ? value : JSON.stringify(value));
    };
    mkdirSync(join(dir, 'packages/core/theme'), { recursive: true });
    write(semanticFile, validSemantic);
    write(componentFile, validComponent);
    write(style, validStyle);
    return { dir, write, read: file => readFileSync(join(dir, file), 'utf8') };
}

test('canonical primitive generator and both checked-in outputs are synchronized', () => {
    const generated = renderPrimitiveTokens();
    assert.equal(generated, readFileSync(join(root, cssFile), 'utf8').replace(/\r\n/g, '\n'));
    const { changed, report } = synchronizeTokens(root, generated, { check: true });
    assert.deepEqual(changed, []);
    assert.equal(report.definitions.length, 94);
    assert.ok(report.semanticDefinitions.length >= 40);
    assert.ok(report.componentDefinitions.length >= 67);
});

test('primitive flattening preserves case and shared palette aliases and rejects malformed values', () => {
    const shared = { 300: '#abc' };
    assert.deepEqual([...flattenTokens({ primary: shared, info: shared, font: { fontSize: '16px', fontWeight: 400 } })], [
        ['--primary-300', '#abc'], ['--info-300', '#abc'], ['--font-fontSize', '16px'], ['--font-fontWeight', '400'],
    ]);
    for (const value of [null, [], false, undefined, NaN, Infinity, '', '  ', 'red; color: blue', 'red !important', {}]) {
        assert.throws(() => flattenTokens({ color: value }), /Invalid token value|Empty token group/);
    }
    assert.throws(() => flattenTokens({ 'a-b': '1', a: { b: '2' } }), /Duplicate flattened token/);
    assert.throws(() => flattenTokens({ 'a b': '1' }), /Invalid token key/);
    const cyclic = {}; cyclic.self = cyclic;
    assert.throws(() => flattenTokens({ cyclic }), /Cyclic token object/);
});

test('generation creates both outputs and is idempotent, including CRLF checkouts', t => {
    const f = fixture(t);
    assert.deepEqual(synchronizeTokens(f.dir, css).changed, [cssFile, namesFile]);
    const names = f.read(namesFile);
    assert.match(names, /--icon-color/);
    assert.deepEqual(synchronizeTokens(f.dir, css).changed, []);
    f.write(cssFile, css.replace(/\n/g, '\r\n'));
    f.write(namesFile, names.replace(/\n/g, '\r\n'));
    assert.deepEqual(synchronizeTokens(f.dir, css, { check: true }).changed, []);
    assert.ok(f.read(cssFile).includes('\r\n'));
});

test('check detects stale or missing CSS and runtime types without rewriting either file', t => {
    const f = fixture(t);
    synchronizeTokens(f.dir, css);
    f.write(cssFile, ':root { --color-a: red; }');
    f.write(namesFile, '// stale');
    assert.throws(() => synchronizeTokens(f.dir, css, { check: true }), /Stale generated token files:[\s\S]*tokens\.scss[\s\S]*tokenNames\.ts/);
    assert.equal(f.read(namesFile), '// stale');
    assert.equal(f.read(cssFile), ':root { --color-a: red; }');
    unlinkSync(join(f.dir, namesFile));
    assert.throws(() => synchronizeTokens(f.dir, css, { check: true }), /tokenNames\.ts/);
    assert.deepEqual(synchronizeTokens(f.dir, css).changed, [cssFile, namesFile]);
});

test('registry validation rejects duplicate JSON keys, malformed roles, cross-layer names and cyclic fallbacks', t => {
    const f = fixture(t);
    const invalid = [
        ['{"--eui-role":{"light":"--color-a","dark":"--color-b"},"--eui-r\\u006fle":{"light":"--color-a","dark":"--color-b"}}', /duplicate key --eui-role/],
        ['{"--eui-role":{"light":"--color-a","light":"--color-b","dark":"--color-b"}}', /duplicate key light/],
        [null, /expected a nonempty object/],
        [{ '--eui-role': null }, /invalid semantic role shape/i],
        [{ '--eui-role': { light: '--color-a', dark: '--color-missing' } }, /unknown dark primitive/],
    ];
    for (const [value, pattern] of invalid) {
        f.write(semanticFile, value);
        assert.throws(() => synchronizeTokens(f.dir, css), pattern);
    }
    f.write(semanticFile, validSemantic);
    f.write(componentFile, { '--eui-demo-color': { component: 'demo', fallback: '--eui-demo-color' } });
    assert.throws(() => synchronizeTokens(f.dir, css), /unknown or cyclic fallback/);
    f.write(componentFile, { '--eui-role': { component: 'demo', fallback: '--color-a' } });
    assert.throws(() => synchronizeTokens(f.dir, css), /Token name collision/);
    f.write(componentFile, validComponent);
    unlinkSync(join(f.dir, semanticFile));
    assert.throws(() => synchronizeTokens(f.dir, css), /semantic\.json/);
});

test('gate rejects missing references, unknown external hooks, invalid owners and wrong scheme fallbacks before writing', t => {
    const f = fixture(t);
    synchronizeTokens(f.dir, css);
    const cases = [
        ['a { color: var(--missing); }', /missingRequired/],
        ['a { color: var(--typo, red); }', /Unregistered external hook/],
        ['a { color: var(--eui-typo, var(--color-a)); }', /unregisteredSemanticReferences/],
        ['a { color: var(--eui-demo-color, var(--color-a)); }', /componentMismatches/],
        ['a { color: var(--eui-demo-color, var(--eui-role, var(--color-b))); }', /expected light fallback --color-a/],
        ['a { @include scheme.dark { color: var(--eui-role, var(--color-a)); } }', /expected dark fallback --color-b/],
        ['a { --eui-role: red; }', /registered hook must remain unset/],
        ['a { font-family: var(--font-form-fontSize); }', /typographyMismatches/],
    ];
    const changedCss = css.replace('#fff', '#eee');
    const oldNames = f.read(namesFile);
    for (const [value, pattern] of cases) {
        f.write(style, value);
        assert.throws(() => synchronizeTokens(f.dir, changedCss), pattern);
        assert.equal(f.read(cssFile), css);
        assert.equal(f.read(namesFile), oldNames);
    }
    f.write(style, validStyle);
    f.write('src/components/other/other.scss', validStyle);
    assert.throws(() => synchronizeTokens(f.dir, css), /componentMismatches/);
});

test('primitive validation rejects duplicate declarations, references and invalid typography defaults', t => {
    const f = fixture(t);
    for (const [extra, expected] of [
        ['--color-a: red;', /duplicateDefinitions/],
        ['--color-c: var(--color-a);', /Primitive values must not reference/],
        ['--font-form-fontSize: 1rem;', /Expected px typography size/],
        ['--font-buttonSm-fontSize: 12px;', /Expected rem typography size/],
        ['--font-buttonMd-fontSize: 0rem;', /Expected rem typography size/],
        ['--font-buttonLg-fontSize: -1rem;', /Expected rem typography size/],
        ['--font-form-fontWeight: 50;', /typography weight/],
        ['color: red;', /only literal custom property/],
    ]) {
        assert.match(validateTokenSources(f.dir, css.replace('}', `  ${extra}\n}`)).errors.join('\n'), expected);
    }
});

test('metadata and runtime retain shared fallback definitions and optional hook semantics', t => {
    const f = fixture(t);
    f.write(style, `${validStyle} b { color: var(--icon-color, inherit); }`);
    const result = synchronizeTokens(f.dir, css);
    const definitions = tokenMetadataDefinitions(f.dir, css);
    assert.deepEqual([...definitions], [
        ['--color-a', '#fff'], ['--color-b', '#000'], ['--radius-lg', '8px'],
        ['--eui-role', 'var(--color-a)'], ['--eui-demo-color', 'var(--eui-role, var(--color-a))'],
    ]);
    assert.equal(result.report.optionalExternal.length, 1);
    assert.ok(result.report.unused.includes('--radius-lg'));
    assert.match(f.read(namesFile), /--eui-demo-color/);
    assert.match(f.read(namesFile), /--icon-color/);
});

test('metadata follows declared shared styles and inline TSX references rather than unrelated directory files', async t => {
    const f = fixture(t);
    f.write(cssFile, css);
    f.write('src/components/demo/nested/demo.tsx', `@Component({ tag: 'eui-demo', styleUrl: '../demo.scss', styleUrls: { extra: ['./extra.scss'] } }) class Demo { render() { return 'var(--radius-lg)'; } }`);
    f.write('packages/core/theme/_popup.scss', '@mixin used { color: var(--color-b); } @mixin unused { color: var(--unused); }');
    f.write('src/components/demo/nested/extra.scss', '@use "../../../../packages/core/theme/popup" as popup; a { @include popup.used; }');
    f.write('src/components/demo/nested/unrelated.scss', 'a { color: var(--unrelated); }');
    const rows = [{ tag: 'eui-demo', sourceFile: 'src/components/demo/nested/demo.tsx' }];
    const mocks = {
        '../token-reference.mjs': await import('../../metadata/token-reference.mjs'),
        'node:fs/promises': await import('node:fs/promises'),
        'node:path': await import('node:path'),
        'typescript': (await import('typescript')).default,
        '../../validation/audit-tokens.mjs': await import('../../validation/audit-tokens.mjs'),
        '../../_shared/logger.mjs': { log: { step() {}, success() {}, warn(message) { assert.fail(message); }, info() {} } },
        '../config': { ROOT: f.dir, PATHS: { normalizedProps: 'unused', tokenSource: join(f.dir, cssFile) } },
        '../utils/json': { readJson: async () => rows, writeJson: async () => {} },
    };
    const { extractTokens } = evaluateSource(join(root, 'scripts/metadata/steps/extract-tokens.ts'), id => {
        assert.ok(Object.hasOwn(mocks, id), id); return mocks[id];
    });
    await extractTokens();
    assert.deepEqual(rows[0].tokens, [
        { name: '--color-a', value: '#fff' }, { name: '--color-b', value: '#000' },
        { name: '--eui-demo-color', value: 'var(--eui-role, var(--color-a))' },
        { name: '--eui-role', value: 'var(--color-a)' }, { name: '--radius-lg', value: '8px' },
    ]);
});


test('strict token generation rejects invalid shared includes, wrong inclusion contexts and component hooks in shared mixins', t => {
    const f = fixture(t);
    const module = 'packages/core/theme/_popup.scss';
    f.write(module, '@mixin used { color: var(--color-a); }');
    const source = '@use "../../../packages/core/theme/popup" as popup; a { @include popup.used; }';
    f.write(style, source);
    assert.deepEqual(validateTokenSources(f.dir, css).errors, []);
    f.write(style, source.replace('popup.used', 'popup.missing'));
    assert.match(validateTokenSources(f.dir, css).errors.join('\n'), /unsupported shared style include/);
    f.write(style, source);
    f.write(module, '@mixin used { color: var(--eui-role, var(--color-a)); }');
    assert.deepEqual(validateTokenSources(f.dir, css).errors, []);
    f.write(style, source.replace('a { @include popup.used; }', 'a { @include scheme.dark { @include popup.used; } }'));
    assert.match(validateTokenSources(f.dir, css).errors.join('\n'), /expected dark fallback --color-b/);
    f.write(module, '@mixin used { color: var(--eui-role, var(--color-b)); }');
    assert.deepEqual(validateTokenSources(f.dir, css).errors, []);
    f.write(style, source);
    assert.match(validateTokenSources(f.dir, css).errors.join('\n'), /expected light fallback --color-a/);
    f.write(module, '@mixin used { color: var(--eui-demo-color, var(--eui-role, var(--color-a))); }');
    assert.match(validateTokenSources(f.dir, css).errors.join('\n'), /shared mixins require primitive or semantic references/);
    f.write(module, '@mixin used { color: var(--missing); }');
    assert.match(validateTokenSources(f.dir, css).errors.join('\n'), /missingRequired/);
});
