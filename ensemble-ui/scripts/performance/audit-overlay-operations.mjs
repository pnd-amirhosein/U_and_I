import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { evaluateSource, root } from '../tests/helpers/component-source.mjs';

// Optional diagnostic only; not a build gate or a browser latency benchmark.
const paths = ['overlayPosition.ts', 'lifecycle.ts'].map(name =>
    join(root, 'packages/core/utils/helpers', name));
const load = path => evaluateSource(path, id => { throw Error(`Unexpected runtime import: ${id}`); });
const { createOverlayPositioner } = load(paths[0]);
const { CleanupScope } = load(paths[1]);
const settle = async () => { await Promise.resolve(); await Promise.resolve(); };

async function inspect(name, notifications, batch, changing) {
    const scope = new CleanupScope();
    const counts = { measurements: 0, widthReads: 0, styleAssignments: 0, observerDisposals: 0 };
    let width = 120, x = 10, update;
    const anchor = { isConnected: true, get offsetWidth() { counts.widthReads++; return width; } };
    const values = {};
    const popup = { isConnected: true, style: new Proxy(values, {
        set(target, key, value) { counts.styleAssignments++; return Reflect.set(target, key, value); },
    }) };
    const position = createOverlayPositioner((_anchor, _popup, callback) => {
        update = callback;
        update();
        return () => { counts.observerDisposals++; };
    }, async () => { counts.measurements++; return { x, y: 20 }; });
    try {
        position(scope, anchor, popup);
        await settle();
        assert.equal(values.visibility, 'visible');
        const initial = { ...counts };
        for (const key of Object.keys(counts)) counts[key] = 0;
        for (let i = 0; i < notifications; i++) {
            if (changing) { width = 121 + i; x = 11 + i; }
            update();
            if ((i + 1) % batch === 0) await settle();
        }
        await settle();
        assert.equal(values.width, `${width}px`);
        assert.equal(values.left, `${x}px`);
        assert.equal(values.top, '20px');
        assert.equal(values.visibility, 'visible');
        const operations = { ...counts };
        scope.clear();
        scope.clear();
        assert.equal(counts.observerDisposals, 1);
        update();
        await settle();
        assert.equal(counts.measurements, operations.measurements);
        assert.equal(counts.styleAssignments, operations.styleAssignments);
        assert.equal(counts.widthReads, operations.widthReads);
        return { name, notifications, batch, changing, initial, operations,
            finalGeometry: { ...values }, observerDisposals: counts.observerDisposals,
            staleCallbackAfterClose: 'ignored' };
    } finally { scope.clear(); }
}
const results = [];
for (const args of [
    ['single-notification', 1, 1, false],
    ['stable-burst', 1000, 1000, false],
    ['changing-batches', 1000, 10, true],
    ['stable-separate-checkpoints', 1000, 1, false],
]) results.push(await inspect(...args));
console.log(JSON.stringify({ schema: 1,
    sourceVersion: JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version,
    runtimeSourceSHA256: Object.fromEntries(paths.map(path => [path.slice(root.length).replaceAll('\\', '/'), createHash('sha256').update(readFileSync(path)).digest('hex')])),
    method: 'Actual source positioner and CleanupScope, mocked observer, geometry and style assignment proxy. Initial positioning counted separately. Microtask checkpoints are not browser frames. No real Floating UI, theme mirroring, DOM layout or latency measurements.',
    results }, null, 2));
