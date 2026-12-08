import { readFileSync, appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Exercise the handwritten methods and JSX output without claiming to run
// Stencil's generated custom elements. Stencil and Floating UI are mocked.
const require = createRequire(import.meta.url);
const ts = require('typescript');
export const root = fileURLToPath(new URL('../../../', import.meta.url));
const noopDecorator = () => () => {};
const stencil = {
    AttachInternals: noopDecorator, Component: noopDecorator, Element: noopDecorator, Prop: noopDecorator,
    State: noopDecorator, Method: noopDecorator, Event: noopDecorator, Watch: noopDecorator, Listen: noopDecorator,
    Host: 'host', h: (tag, props, ...children) => ({ tag, props: props ?? {}, children: children.flat(Infinity) }),
};
const modules = new Map();
export function evaluateSource(path, localRequire) {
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
        if (id === '@floating-ui/dom') return {
            autoUpdate: () => () => {}, computePosition: async () => ({ x: 0, y: 0 }),
            flip: () => ({}), offset: () => ({}), shift: () => ({}),
        };
        if (id.startsWith('packages/')) return loadSource(`${id}.ts`);
        if (id.startsWith('.')) return loadSource(resolve(dirname(path), `${id}.ts`));
        throw new Error(`Unexpected source fixture import: ${id}`);
    };
    const exports = evaluateSource(path, localRequire);
    modules.set(path, exports);
    return exports;
}
const traced=new Set();
export function component(folder, name) {
    const file = folder.includes('/') ? folder : `${folder}/${folder}`;
    const instance = new (loadSource(`src/components/${file}.tsx`)[name])();
    if(process.env.EUI_QA_TRACE_DIR){
        const sourceFile=`src/components/${file}.tsx`;
        if(!traced.has(sourceFile)){
            appendFileSync(join(process.env.EUI_QA_TRACE_DIR,`${process.pid}.jsonl`),JSON.stringify({sourceFile})+'\n','utf8');
            traced.add(sourceFile);
        }
    }
    instance.hostEl = { attributes: [], isConnected: true, setAttribute() {}, getAttribute: () => null, querySelector: () => null, querySelectorAll: () => [] };
    return instance;
}
export function nodes(node, predicate) {
    if (!node || typeof node !== 'object') return [];
    return [...(predicate(node) ? [node] : []), ...(node.children ?? []).flatMap(child => nodes(child, predicate))];
}
export const withClass = name => node => typeof node.props.class === 'string'
    ? node.props.class.split(' ').includes(name) : !!node.props.class?.[name];
