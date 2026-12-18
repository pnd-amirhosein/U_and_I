import assert from 'node:assert/strict';

// Each group is executed in a separate Node process, without a DOM shim.
export const serverCases = [
    'root-import', 'root-require', 'loader-import', 'loader-require', 'individual-components', 'theme',
    'angular-import', 'angular-forms-import', 'react-import', 'react-server-render', 'vue-import', 'vue-server-render',
];
export const domGlobals = ['window', 'document', 'HTMLElement', 'customElements'];
export function assertNoDom(global = globalThis) {
    for (const name of domGlobals) assert.equal(typeof global[name], 'undefined', `Unexpected browser global: ${name}`);
}
function exported(module, name) {
    assert.equal(typeof module[name], 'function', `Missing callable export: ${name}`);
    return module[name];
}
export function checkServerMarkup(html) {
    assert.equal(typeof html, 'string');
    assert.match(html, /<eui-input(?:\s|>)/, 'Missing server-rendered Input host');
    assert.match(html, /<eui-button(?:\s|>)/, 'Missing server-rendered Button host');
    assert.match(html, /Server profile/, 'Missing projected Button text');
    return html;
}
// Wrapper runtimes may omit primitive element properties in server HTML.
// Record that separately rather than pretending markup proves hydrated state.
export function renderEvidence(firstMarkup, secondMarkup) {
    assert.ok(!firstMarkup.includes('server-two') && !secondMarkup.includes('server-one'), 'Previous server model leaked into another render');
    return { firstMarkup, secondMarkup, primitiveValueSerialized: [firstMarkup.includes('server-one'), secondMarkup.includes('server-two')] };
}
export async function runServerCase(name, { load, require, tags, global = globalThis }) {
    assertNoDom(global);
    let evidence = {};
    switch (name) {
        case 'root-import': exported(await load('@ilecy/ensemble-ui'), 'setNonce'); break;
        case 'root-require': exported(require('@ilecy/ensemble-ui'), 'setNonce'); break;
        case 'loader-import': case 'loader-require': {
            const module = name === 'loader-import' ? await load('@ilecy/ensemble-ui/loader') : require('@ilecy/ensemble-ui/loader');
            // No browser registry or fake window supplied; server call must be harmless.
            await exported(module, 'defineCustomElements')();
            break;
        }
        case 'individual-components': {
            assert.ok(tags.length && new Set(tags).size === tags.length && tags.every(tag => /^eui-[a-z0-9-]+$/.test(tag)), 'Invalid component inventory');
            for (const tag of tags) {
                try {
                    const module = await load(`@ilecy/ensemble-ui/components/${tag}.js`);
                    await exported(module, 'defineCustomElement')();
                    await exported(module, 'defineCustomElement')();
                    assertNoDom(global);
                } catch (error) { throw new Error(`${tag}: ${error.message}`, { cause: error }); }
            }
            evidence = { components: tags.length, registrationCalls: tags.length * 2 };
            break;
        }
        case 'theme': {
            const theme = await load('@ilecy/ensemble-ui/theme');
            const palette = exported(theme, 'createBrandTheme')({ primary: '#123456' });
            assert.equal(palette['--color-primary-300'], '#123456');
            exported(theme, 'createTypographyTheme');
            assert.throws(() => exported(theme, 'createThemeController')(undefined), /HTML element/);
            break;
        }
        case 'angular-import': case 'angular-forms-import': {
            // APF partial declarations normally undergo the Angular linker. In a raw
            // Node process the installed compiler supplies JIT declaration support.
            // This is an import probe, NOT Angular platform-server or hydration.
            await load('@angular/compiler');
            const module = await load(name === 'angular-import' ? '@ilecy/ensemble-ui/angular' : '@ilecy/ensemble-ui/angular/forms');
            exported(module, name === 'angular-import' ? 'EuiInput' : 'EuiValueAccessor');
            if (name === 'angular-import') exported(module, 'EuiButton');
            evidence = { compilerPreloaded: true };
            break;
        }
        case 'react-import': {
            const module = await load('@ilecy/ensemble-ui/react');
            // ForwardRef components may be objects rather than callable functions.
            assert.ok(module.EuiInput && module.EuiButton, 'Missing React wrapper exports');
            exported(await load('@ilecy/ensemble-ui/react/forms'), 'useEuiField');
            break;
        }
        case 'vue-import': {
            const module = await load('@ilecy/ensemble-ui/vue');
            assert.ok(module.EuiInput && module.EuiButton, 'Missing Vue wrapper exports');
            exported(await load('@ilecy/ensemble-ui/vue/forms'), 'useEuiField');
            break;
        }
        case 'react-server-render': {
            const React = (await load('react')).default;
            const { renderToString } = await load('react-dom/server');
            const { EuiInput, EuiButton } = await load('@ilecy/ensemble-ui/react');
            const { useEuiField } = await load('@ilecy/ensemble-ui/react/forms');
            const unexpected = () => { throw new Error('Server render invoked a field callback'); };
            function Profile({ value }) {
                const field = useEuiField('eui-input', { value, onChange: unexpected, onTouched: unexpected });
                return React.createElement('form', null, React.createElement(EuiInput, field.fieldProps), React.createElement(EuiButton, null, 'Server profile'));
            }
            const render = value => checkServerMarkup(renderToString(React.createElement(Profile, { value })));
            evidence = renderEvidence(render('server-one'), render('server-two'));
            break;
        }
        case 'vue-server-render': {
            const { createSSRApp, h } = await load('vue');
            const { renderToString } = await load('vue/server-renderer');
            const { EuiInput, EuiButton } = await load('@ilecy/ensemble-ui/vue');
            const { useEuiField } = await load('@ilecy/ensemble-ui/vue/forms');
            const unexpected = () => { throw new Error('Server render invoked a field callback'); };
            const render = async value => checkServerMarkup(await renderToString(createSSRApp({
                setup() {
                    const field = useEuiField('eui-input', () => ({ value, onChange: unexpected, onTouched: unexpected }));
                    return () => h('form', null, [h(EuiInput, { ...field.fieldProps.value, ref: field.ref }), h(EuiButton, null, { default: () => 'Server profile' })]);
                },
            })));
            evidence = renderEvidence(await render('server-one'), await render('server-two'));
            break;
        }
        default: throw new Error(`Unknown SSR case: ${name}`);
    }
    assertNoDom(global);
    return evidence;
}
