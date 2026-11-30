import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Exercise the handwritten methods and JSX output without claiming to run
// Stencil's generated custom elements. Only the decorators/h() are mocked.
const require = createRequire(import.meta.url);
const ts = require('typescript');
const root = fileURLToPath(new URL('../../', import.meta.url));
const noopDecorator = () => () => {};
const stencil = {
    Component: noopDecorator, Element: noopDecorator, Prop: noopDecorator,
    State: noopDecorator, Event: noopDecorator, Watch: noopDecorator, Listen: noopDecorator,
    Host: 'host', h: (tag, props, ...children) => ({ tag, props: props ?? {}, children: children.flat(Infinity) }),
};
const modules = new Map();
function evaluateSource(path, localRequire) {
    const { outputText } = ts.transpileModule(readFileSync(path, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
            experimentalDecorators: true, esModuleInterop: true, jsx: ts.JsxEmit.React, jsxFactory: 'h' },
        fileName: path,
    });
    const module = { exports: {} };
    new Function('require', 'module', 'exports', outputText)(localRequire, module, module.exports);
    return module.exports;
}
function loadSource(file) {
    const path = resolve(root, file);
    if (modules.has(path)) return modules.get(path);
    const localRequire = id => {
        if (id === '@stencil/core') return stencil;
        if (id.startsWith('packages/')) return loadSource(`${id}.ts`);
        throw new Error(`Unexpected source fixture import: ${id}`);
    };
    const exports = evaluateSource(path, localRequire);
    modules.set(path, exports);
    return exports;
}
function component(folder, name) {
    const instance = new (loadSource(`src/components/${folder}/${folder}.tsx`)[name])();
    instance.hostEl = { attributes: [], setAttribute() {} };
    return instance;
}
function nodes(node, predicate) {
    if (!node || typeof node !== 'object') return [];
    return [...(predicate(node) ? [node] : []), ...(node.children ?? []).flatMap(child => nodes(child, predicate))];
}
const withClass = name => node => typeof node.props.class === 'string'
    ? node.props.class.split(' ').includes(name) : !!node.props.class?.[name];

function radioFixture() {
    const group = component('radio-group', 'EUIRadioGroup');
    const radios = ['', 'a', 'b'].map(value => ({ value, checked: false, tagName: 'EUI-RADIO', closest: () => group.hostEl }));
    const nested = { value: 'a', checked: true, tagName: 'EUI-RADIO', closest: () => ({}) };
    group.hostEl.querySelectorAll = () => [...radios, nested];
    const events = [];
    group.changed = { emit: value => events.push(value) };
    return { group, radios, nested, events };
}

test('radio orientation alias overrides legacy alignment and is not forwarded', () => {
    const { group } = radioFixture();
    group.alignment = 'vertical';
    assert.equal(nodes(group.render(), withClass('rdo--vertical')).length, 1);
    group.orientation = 'horizontal';
    group.hostEl.attributes = [{ name: 'orientation', value: 'horizontal' }];
    const [wrapper] = nodes(group.render(), withClass('rdo--horizontal'));
    assert.ok(wrapper);
    assert.equal(wrapper.props.orientation, undefined);
});

test('radio value supports empty strings and explicit null without falling back', () => {
    const { group, radios, nested, events } = radioFixture();
    group.selected = 'b';
    group.value = '';
    group.componentDidLoad();
    assert.deepEqual(radios.map(r => r.checked), [true, false, false]);
    group.value = null;
    group.selectedChanged();
    assert.deepEqual(radios.map(r => r.checked), [false, false, false]);
    assert.equal(nested.checked, true);
    group.value = undefined;
    group.selectedChanged();
    assert.equal(radios[2].checked, true);
    assert.deepEqual(events, []);
});

test('radio user selection preserves legacy event and updates the opted-in value', () => {
    const { group, radios, nested, events } = radioFixture();
    group.value = null;
    group.handleRadioSelected({ target: radios[1], detail: 'a' });
    group.handleRadioSelected({ target: nested, detail: 'b' });
    assert.equal(group.value, 'a');
    assert.equal(group.selected, 'a');
    assert.deepEqual(events, ['a']);
    group.value = undefined;
    group.handleRadioSelected({ target: radios[2], detail: 'b' });
    assert.equal(group.value, undefined);
    assert.equal(group.selected, 'b');
    assert.deepEqual(events, ['a', 'b']);
});

test('tab canonical zero wins over selectedTab; external writes are silent', () => {
    const tab = component('tab', 'EUITab');
    const events = [];
    tab.itemSelected = { emit: value => events.push(value) };
    tab.selectedTab = 2;
    tab.value = 0;
    tab.componentWillLoad();
    assert.equal(tab.currentTab, 0);
    tab.value = 1;
    tab.valueChanged();
    assert.equal(tab.currentTab, 1);
    tab.changeSelected(2);
    assert.equal(tab.value, 2);
    assert.deepEqual(events, [2]);
    tab.disabled = true;
    tab.changeSelected(0);
    assert.equal(tab.value, 2);
    assert.deepEqual(events, [2]);
});

test('legacy tab still initializes from selectedTab and emits index without creating value', () => {
    const tab = component('tab', 'EUITab');
    const events = [];
    tab.itemSelected = { emit: value => events.push(value) };
    tab.selectedTab = 1;
    tab.componentWillLoad();
    tab.changeSelected(0);
    assert.equal(tab.currentTab, 0);
    assert.equal(tab.selectedTab, 1);
    assert.equal(tab.value, undefined);
    assert.deepEqual(events, [0]);
});

test('tab lowercase data wins, including empty fields; legacy data still renders', () => {
    const tab = component('tab', 'EUITab');
    tab.data = [{ Title: 'Old', Icon: 'check' }, { title: 'New', icon: 'x-mark', Title: 'Ignored' }, { title: '', icon: '', Title: 'Hidden', Icon: 'hidden' }];
    const view = tab.render();
    assert.deepEqual(nodes(view, withClass('title')).map(n => n.children[0]), ['Old', 'New']);
    assert.deepEqual(nodes(view, n => n.tag === 'eui-icon').map(n => n.props.name), ['check', 'x-mark']);
});

test('stepper canonical zero and completion sentinel render without mutating legacy currentStep', () => {
    const stepper = component('stepper', 'EUIStepper');
    const events = [];
    stepper.stepSelect = { emit: value => events.push(value) };
    stepper.steps = ['A', 'B'];
    stepper.currentStep = 1;
    stepper.value = 0;
    let view = stepper.render();
    assert.deepEqual(nodes(view, n => n.tag === 'eui-badge').map(n => n.children[0]), ['In progress', 'Pending']);
    nodes(view, withClass('bottom'))[1].props.onClick();
    assert.equal(stepper.value, 0);
    assert.deepEqual(events, [1]);
    stepper.value = 2;
    view = stepper.render();
    assert.deepEqual(nodes(view, n => n.tag === 'eui-badge').map(n => n.children[0]), ['Completed', 'Completed']);
    assert.equal(stepper.currentStep, 1);
    stepper.value = undefined;
    assert.deepEqual(nodes(stepper.render(), n => n.tag === 'eui-badge').map(n => n.children[0]), ['Completed', 'In progress']);
});

test('paginator uses canonical page, updates on external writes, retains numeric event', () => {
    const paginator = component('paginator', 'EUIPaginator');
    const events = [];
    paginator.currentPage = { emit: value => events.push(value) };
    paginator.totalPages = 10;
    paginator.defaultCurrentPage = 7;
    paginator.value = 1;
    paginator.componentWillLoad();
    assert.deepEqual(paginator.paginatorFormat, [1, 2, '...', 10]);
    paginator.value = 5;
    paginator.nameOrTypeChanged();
    assert.deepEqual(paginator.paginatorFormat, [1, '...', 4, 5, 6, '...', 10]);
    assert.deepEqual(events, []);
    paginator.changePage(6);
    assert.equal(paginator.value, 6);
    assert.equal(paginator.defaultCurrentPage, 6);
    paginator.changePage(NaN);
    paginator.changePage(11);
    paginator.disabled = true;
    paginator.changePage(5);
    assert.deepEqual(events, [6]);
});

test('legacy paginator remains mutable without opting into canonical value', () => {
    const paginator = component('paginator', 'EUIPaginator');
    paginator.totalPages = 10;
    paginator.defaultCurrentPage = 4;
    paginator.componentWillLoad();
    paginator.changePage(5);
    assert.equal(paginator.defaultCurrentPage, 5);
    assert.equal(paginator.value, undefined);
});


test('metadata retains literal unions for shared prop aliases and their arrays', async () => {
    let inventory;
    const sourceFiles = readdirSync(resolve(root, 'src/components'), { recursive: true })
        .filter(file => file.endsWith('.tsx')).map(file => `src/components/${file}`);
    const mocks = {
        'fast-glob': async () => sourceFiles,
        '../../_shared/logger.mjs': { log: { step() {}, success() {} } },
        '../config': { ROOT: root, PATHS: { componentsGlob: 'src/components/*/*.tsx', rawProps: 'unused' } },
        '../utils/json': { writeJson: async (_path, rows) => { inventory = rows; } },
    };
    const { extractProps } = evaluateSource(resolve(root, 'scripts/metadata/steps/extract-props.ts'), id => {
        if (Object.hasOwn(mocks, id)) return mocks[id];
        return require(id);
    });
    await extractProps();
    const prop = (tag, name) => inventory.find(row => row.tag === tag).props.find(p => p.name === name);
    assert.equal(prop('eui-button', 'size').type, "'sm' | 'md' | 'lg'");
    assert.equal(prop('eui-checkbox', 'value').type, "'null' | 'false' | 'partial' | 'true'");
    assert.equal(prop('eui-checkbox', 'states').type, "Array<'null' | 'false' | 'partial' | 'true'>");
    assert.equal(prop('eui-radio-group', 'orientation').type, "'horizontal' | 'vertical'");
    assert.equal(prop('eui-radio-group', 'value').optional, true);
    assert.equal(prop('eui-toggle', 'value').type, 'number');
});
