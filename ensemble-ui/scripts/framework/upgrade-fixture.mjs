import { registerNative } from './native-fixture.mjs';

// Parsed as ordinary HTML before any EUI code is evaluated. This is native
// custom-element upgrade, NOT React hydrateRoot, Vue hydration or Angular SSR.
export const serverMarkup = `<form id="server-form">
  <eui-button id="server-button" disabled>Server profile</eui-button>
  <eui-input id="server-input" name="username" value="server-seed" required></eui-input>
  <eui-checkbox id="server-checkbox" value="true">Server consent</eui-checkbox>
</form>`;
const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
async function until(predicate, label) {
    const deadline = performance.now() + 10000;
    while (!predicate()) {
        if (performance.now() >= deadline) throw new Error(`Timed out: ${label}`);
        await new Promise(resolve => requestAnimationFrame(resolve));
    }
}
function equal(actual, expected, label) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
export async function runUpgradeContracts(mode, tags) {
    const checks = [];
    let stage = 'server markup before definition';
    const form = document.getElementById('server-form');
    const button = document.getElementById('server-button');
    const input = document.getElementById('server-input');
    const checkbox = document.getElementById('server-checkbox');
    let dropdown;
    try {
        if (![form, button, input, checkbox].every(node => node?.isConnected)) throw new Error('Missing pre-existing markup');
        if (tags.some(tag => customElements.get(tag))) throw new Error('Elements registered before initial markup check');
        equal(button.textContent.trim(), 'Server profile', 'initial slot');
        equal(input.getAttribute('value'), 'server-seed', 'initial input attribute');
        equal(checkbox.getAttribute('value'), 'true', 'initial checkbox attribute');
        checks.push({ name: stage });
        stage = 'upgrade existing hosts and rendered values';
        const events = [];
        form.addEventListener('valueChange', event => { if (event.target === input) events.push(event.detail); });
        const registered = await registerNative(mode, tags, customElements, path => import(path), window);
        await until(() => !!button.querySelector('button') && !!input.querySelector('input') && !!checkbox.shadowRoot?.querySelector('[role="checkbox"]'), 'rendered server markup');
        await settle();
        equal([document.getElementById('server-button') === button, document.getElementById('server-input') === input, document.getElementById('server-checkbox') === checkbox], [true, true, true], 'existing host identity');
        const native = input.querySelector('input');
        equal([button.querySelector('button').disabled, button.querySelector('button').textContent.trim()], [true, 'Server profile'], 'button attributes and slot');
        equal([input.value, native.value, new FormData(form).get('username'), native.required], ['server-seed', 'server-seed', 'server-seed', true], 'text and native form state');
        equal([checkbox.value, checkbox.shadowRoot.querySelector('[role="checkbox"]').getAttribute('aria-checked')], ['true', 'true'], 'shadow editor state');
        equal(events, [], 'upgrade does not emit user requests');
        checks.push({ name: stage, registered });
        stage = 'interaction after upgrade and silent external write';
        button.removeAttribute('disabled');
        await until(() => !button.querySelector('button').disabled, 'enabled upgraded button');
        await input.setFocus();
        equal(document.activeElement === native, true, 'upgraded input focus');
        native.value = 'client-edit';
        native.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
        await until(() => input.value === 'client-edit' && new FormData(form).get('username') === 'client-edit', 'client edit');
        equal(events, ['client-edit'], 'exactly one user request');
        input.value = 'external';
        await until(() => native.value === 'external', 'external value');
        equal(events, ['client-edit'], 'external update is silent');
        checks.push({ name: stage });
        stage = 'client-only complex properties after definition';
        const country = { code: 'DE', name: 'Germany' }, data = [country, { code: 'FR', name: 'France' }];
        dropdown = document.createElement('eui-dropdown');
        Object.assign(dropdown, { data, displayField: 'name', value: country });
        form.append(dropdown);
        await until(() => dropdown.querySelector('input')?.value === 'Germany', 'client selection editor');
        equal([dropdown.data === data, dropdown.value === country], [true, true], 'client domain identity');
        await dropdown.open();
        const popup = () => document.body.querySelector(':scope > .eui-dropdown-suggestions');
        await until(() => popup()?.querySelectorAll('[role=option]').length === 2 && getComputedStyle(popup()).visibility === 'visible', 'client popup rendered and visible');
        const portal = popup();
        form.remove();
        await until(() => !dropdown.isConnected && !portal.isConnected && !document.body.querySelector(':scope > .eui-dropdown-suggestions'), 'client teardown');
        checks.push({ name: stage });
        return { mode, passed: true, checks };
    } catch (error) {
        return { mode, passed: false, stage, error: error.message, checks,
            hosts: [button, input, checkbox, dropdown].filter(Boolean).map(host => ({ tag: host.localName, connected: host.isConnected, rendered: host.childElementCount, shadowChildren: host.shadowRoot?.childElementCount ?? 0, defined: !!customElements.get(host.localName) })),
            body: document.body.innerHTML.slice(0, 4000) };
    } finally { form?.remove(); }
}
