import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, lstatSync } from 'node:fs';
import { join } from 'node:path';

const original = "import { createComponent } from '@stencil/react-output-target/runtime';";
const corrected = "import { createComponent } from './hydration-runtime.js';";
const count = (text, token) => text.split(token).length - 1;

// Only touch generated React JS. Declarations and generated TS are unchanged.
// Validate the full barrel inventory before making any changes. Repeated
// finalization is safe, and unexpected output shapes fail rather than guess.
export function finalizeReactHydration(root) {
    const dir = join(root, 'dist-react');
    const barrel = readFileSync(join(dir, 'components.js'), 'utf8');
    const expected = [...barrel.matchAll(/\bfrom\s+["']\.\/(eui-[\w-]+\.js)["']/g)].map(m => m[1]).sort();
    const actual = readdirSync(dir).filter(name => /^eui-[\w-]+\.js$/.test(name)).sort();
    assert.ok(expected.length, 'Empty React wrapper barrel');
    assert.deepEqual(actual, expected, 'React wrapper/barrel inventory mismatch');
    const planned = actual.map(name => {
        const file = join(dir, name);
        assert.ok(lstatSync(file).isFile(), `Not a regular wrapper file: ${name}`);
        const source = readFileSync(file, 'utf8');
        assert.equal(count(source, original) + count(source, corrected), 1, `Unexpected React wrapper import: ${name}`);
        assert.match(source, /\bcreateComponent\s*\(/, `Missing React wrapper factory: ${name}`);
        assert.match(source, /\bdefineCustomElement\s*:\s*\w+/, `Missing registration callback: ${name}`);
        return { file, source, output: source.replace(original, corrected) };
    });
    const runtime = readFileSync(new URL('./react-hydration-runtime.mjs', import.meta.url), 'utf8');
    writeFileSync(join(dir, 'hydration-runtime.js'), runtime);
    let changed = 0;
    for (const {file, source, output} of planned) {
        if (source !== output) { writeFileSync(file, output); changed++; }
    }
    return { wrappers: planned.length, changed };
}
