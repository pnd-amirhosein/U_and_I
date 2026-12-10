import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { join } from 'node:path';

const original = "import { defineContainer } from '@stencil/vue-output-target/runtime';";
const corrected = "import { defineContainer } from './hydration-runtime.js';";
const count = (source, token) => source.split(token).length - 1;

// Validate the full generated Vue barrel before changing its runtime import.
export function finalizeVueHydration(root) {
    const dir = join(root, 'dist-vue');
    const file = join(dir, 'components.js');
    assert.ok(lstatSync(file).isFile(), 'Not a regular Vue wrapper barrel');
    const source = readFileSync(file, 'utf8');
    assert.equal(count(source, original) + count(source, corrected), 1, 'Unexpected Vue wrapper runtime import');
    const imports = [...source.matchAll(/\bimport\s*\{\s*defineCustomElement\s+as\s+(\w+)\s*\}\s*from\s*["'][^"']*\/(eui-[\w-]+)\.js["']/g)].map(m=>`${m[2]}:${m[1]}`).sort();
    const wrappers = [...source.matchAll(/\bdefineContainer\s*\(\s*["'](eui-[\w-]+)["']\s*,\s*(\w+)\s*,/g)].map(m=>`${m[1]}:${m[2]}`).sort();
    assert.ok(imports.length, 'Empty Vue wrapper barrel');
    assert.equal(new Set(imports).size, imports.length, 'Duplicate Vue registration imports');
    assert.deepEqual(wrappers, imports, 'Vue wrapper/registration inventory mismatch');
    const runtime = readFileSync(new URL('./vue-hydration-runtime.mjs', import.meta.url), 'utf8');
    writeFileSync(join(dir, 'hydration-runtime.js'), runtime);
    const output = source.replace(original, corrected);
    if (output !== source) writeFileSync(file, output);
    return { wrappers: wrappers.length, changed: output === source ? 0 : wrappers.length };
}
