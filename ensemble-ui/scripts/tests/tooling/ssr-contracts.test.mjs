import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertNoDom, runServerCase, serverCases, checkServerMarkup, renderEvidence } from '../../framework/ssr-contracts.mjs';
import { runSsrProcess } from '../../_shared/ssr-process.mjs';
import { serverMarkup } from '../../framework/upgrade-fixture.mjs';
import { evaluateSource, root } from '../helpers/component-source.mjs';

const never = () => { throw new Error('Unexpected import'); };
const env = { load: never, require: never, tags: ['eui-input', 'eui-checkbox'], global: {} };
test('SSR case inventory separates native, framework imports and representative renders', () => {
    assert.equal(serverCases.length, 12);
    assert.equal(new Set(serverCases).size, serverCases.length);
    assert.ok(serverCases.includes('root-import') && serverCases.includes('root-require') && serverCases.includes('react-server-render') && serverCases.includes('vue-server-render'));
    assertNoDom({ navigator: {} }); // Node itself may expose navigator.
    for (const name of ['window', 'document', 'HTMLElement', 'customElements']) assert.throws(() => assertNoDom({ [name]: {} }), new RegExp(name));
});
test('native server probes resolve public entries in both module modes and call the loader without a fake window', async () => {
    const calls = [];
    const module = { setNonce() {}, defineCustomElements(...args) { assert.deepEqual(args, []); calls.push('define'); } };
    const options = { ...env, load: async id => { calls.push('import ' + id); return module; }, require: id => { calls.push('require ' + id); return module; } };
    for (const name of ['root-import', 'root-require', 'loader-import', 'loader-require']) await runServerCase(name, options);
    assert.deepEqual(calls, ['import @ilecy/ensemble-ui', 'require @ilecy/ensemble-ui', 'import @ilecy/ensemble-ui/loader', 'define', 'require @ilecy/ensemble-ui/loader', 'define']);
});
test('individual server registration is checked twice per component and rejects missing exports and global mutation', async () => {
    const calls = [];
    const load = async id => ({ defineCustomElement() { calls.push(id); } });
    assert.deepEqual(await runServerCase('individual-components', { ...env, load }), { components: 2, registrationCalls: 4 });
    assert.deepEqual(calls, ['@ilecy/ensemble-ui/components/eui-input.js','@ilecy/ensemble-ui/components/eui-input.js','@ilecy/ensemble-ui/components/eui-checkbox.js','@ilecy/ensemble-ui/components/eui-checkbox.js']);
    await assert.rejects(runServerCase('individual-components', { ...env, load: async () => ({}) }), /eui-input: Missing callable export/);
    const global = {};
    await assert.rejects(runServerCase('individual-components', { ...env, global, load: async () => ({ defineCustomElement() { global.document = {}; } }) }), /Unexpected browser global: document/);
    await assert.rejects(runServerCase('individual-components', { ...env, tags: ['eui-input', 'eui-input'], load }), /Invalid component inventory/);
});
test('Angular probe explicitly preloads compiler before APF entry and checks real exported names', async () => {
    const calls = [];
    const load = async id => { calls.push(id); return { EuiInput() {}, EuiButton() {}, EuiValueAccessor() {} }; };
    for (const name of ['angular-import', 'angular-forms-import']) assert.deepEqual(await runServerCase(name, { ...env, load }), { compilerPreloaded: true });
    assert.deepEqual(calls, ['@angular/compiler', '@ilecy/ensemble-ui/angular', '@angular/compiler', '@ilecy/ensemble-ui/angular/forms']);
    await assert.rejects(runServerCase('angular-import', { ...env, load: async () => ({}) }), /Missing callable export: EuiInput/);
});
test('server markup validation requires both hosts and projected text, records omitted primitive values without promising hydration', () => {
    const html = '<form><eui-input></eui-input><eui-button>Server profile</eui-button></form>';
    assert.equal(checkServerMarkup(html), html);
    for (const bad of ['', '<eui-input></eui-input>', '<eui-input></eui-input><eui-button></eui-button>']) assert.throws(() => checkServerMarkup(bad));
    assert.deepEqual(renderEvidence(html, html).primitiveValueSerialized, [false,false]);
    assert.deepEqual(renderEvidence(html.replace('eui-input>', 'eui-input value="server-one">'), html.replace('eui-input>', 'eui-input value="server-two">')).primitiveValueSerialized, [true,true]);
    assert.throws(() => renderEvidence(html, html + 'server-one'), /Previous server model leaked/);
});
async function workerFixture(t, source, timeout = 3000) {
    const dir = await mkdtemp(join(tmpdir(), 'eui-ssr-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const worker = join(dir, 'worker.mjs');
    await writeFile(worker, source);
    return runSsrProcess({ root: dir, worker, name: 'probe', tags: [], timeout });
}
const success = `console.log('EUI_SSR_RESULT '+JSON.stringify({name:'probe',evidence:{ok:true}}));`;
test('child result accepts one matching sentinel, preserves library diagnostics and permits expected warnings', async t => {
    const result = await workerFixture(t, `console.log('library message'); console.warn('warning'); ${success}`);
    assert.equal(result.passed, true); assert.deepEqual(result.evidence, {ok:true});
    assert.equal(result.stdout, 'library message'); assert.equal(result.stderr, 'warning');
});
test('child result fails on missing, malformed, mismatched and repeated sentinel', async t => {
    for (const source of ['', `console.log('EUI_SSR_RESULT not-json')`, success.replace("name:'probe'", "name:'wrong'"), success + success]) {
        const result = await workerFixture(t, source); assert.equal(result.passed, false); assert.ok(result.error);
    }
});
test('child result fails on later unhandled rejection, nonzero exit and a hanging process even after success', async t => {
    for (const [source, timeout] of [[success + `Promise.reject(new Error('late rejection'));`, 3000], [success + 'process.exitCode=2;', 3000], [success + 'setInterval(()=>{},1000);', 400]]) {
        const result = await workerFixture(t, source, timeout); assert.equal(result.passed, false); assert.ok(result.error);
    }
});
test('React and Vue field sources construct server bindings without DOM access or client lifecycle execution', () => {
    const file = path => join(root, 'packages/framework-forms', path);
    const shared = evaluateSource(file('shared/field.ts'), never);
    let effects = 0, scopes = 0, watches = 0;
    const boundary = { ...shared, connectField: never, focusField: never };
    const react = evaluateSource(file('react/index.ts'), id => {
        if (id === '../shared/field.js') return boundary;
        if (id === 'react') return {
            useEffect() { effects++; }, useLayoutEffect() { throw new Error('Server layout effect'); },
            useRef: current => ({current}), useCallback: fn => fn,
        };
        return never();
    });
    const vue = evaluateSource(file('vue/index.ts'), id => id === '../shared/field.js' ? boundary : id === 'vue' ? {
        computed: getter => ({get value() { return getter(); }}), getCurrentScope: () => ({}),
        onScopeDispose() { scopes++; }, watch() { watches++; },
    } : never());
    for (const value of ['one', 'two']) {
        const r = react.useEuiField('eui-input', {value, onChange: never});
        const v = vue.useEuiField('eui-input', () => ({value, onChange: never}));
        assert.equal(r.fieldProps.value, value); assert.equal(v.fieldProps.value.value, value);
        assert.equal(r.fieldProps.valueMode, 'controlled'); assert.equal(v.fieldProps.value.valueMode, 'controlled');
    }
    assert.deepEqual([effects, scopes, watches], [2, 2, 2]);
    assert.equal(shared.fieldTags.length, 11); assertNoDom();
});
test('upgrade fixture starts with unrendered primitive server hosts and does not serialize object values into attributes', async () => {
    assert.match(serverMarkup, /<eui-button id="server-button" disabled>Server profile<\/eui-button>/);
    assert.match(serverMarkup, /<eui-input[^>]+value="server-seed"[^>]+required>/);
    assert.match(serverMarkup, /<eui-checkbox[^>]+value="true">/);
    assert.doesNotMatch(serverMarkup, /class="hydrated"|<script|<eui-dropdown|<input/);
    const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    assert.match(pkg.scripts['test:ssr'], /test-ssr\.mjs/);
    assert.match(pkg.scripts['test:browser:upgrade'], /test-browser-upgrade\.mjs/);
    assert.doesNotMatch(pkg.scripts.build, /test:ssr|test:browser:upgrade/);
});
