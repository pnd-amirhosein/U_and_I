import { performance } from 'node:perf_hooks';
import { platform, arch, cpus } from 'node:os';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateSource, root } from './tests/helpers/component-source.mjs';
import { benchmarkOptions, summarizeSamples } from './performance/metrics.mjs';

// Both revisions run the same observer schedule against their actual source
// positioner; the geometry provider and CSS writes are instrumented mocks.
const source = name => evaluateSource(join(root, `packages/core/utils/helpers/${name}.ts`), id => { throw Error(`Unexpected runtime import ${id}`); });
const { createOverlayPositioner } = source('overlayPosition');
const { CleanupScope } = source('lifecycle');
const settings = benchmarkOptions(process.argv.slice(2)), results = [];
const settle = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
async function sample(size, burst, changing) {
    const scope = new CleanupScope(), trigger = { isConnected: true, offsetWidth: 120 };
    let writes = 0, measures = 0, reads = 0, x = 10, update;
    const values = { getPropertyPriority: () => '' }, style = new Proxy(values, { set(target, key, value) { writes++; return Reflect.set(target,key,value); } });
    const anchor = { isConnected: true, get offsetWidth() { reads++; return trigger.offsetWidth; } };
    const popup = { isConnected: true, style };
    const position = createOverlayPositioner((_a,_b,next) => { update = next; next(); return () => {}; }, async () => { measures++; return { x, y: 20 }; });
    position(scope, trigger, popup, {}, anchor); await settle();
    writes = measures = reads = 0;
    try {
        const start = performance.now();
        for (let i=0;i<size;i++) {
            if (changing) { x = i+11; trigger.offsetWidth = 121+i; }
            update();
            if ((i+1)%burst===0) await settle();
        }
        await settle();
        const elapsed = performance.now()-start;
        if (style.left!==`${x}px` || style.top!=='20px' || style.width!==`${trigger.offsetWidth}px` || style.visibility!=='visible') throw Error('Incorrect final overlay geometry');
        return { elapsed, measures, reads, writes };
    } finally { scope.clear(); }
}
for (const [name,size,burst,changing] of [['same-turn-stable',1000,1000,false],['ten-per-turn-changing',1000,10,true],['separate-turn-stable',1000,1,false]]) {
    const samples=[],counts=[];
    for(let i=-settings.warmups;i<settings.runs;i++) {
        const {elapsed,...operations}=await sample(size,burst,changing);
        if(i>=0){samples.push(elapsed);counts.push(operations);}
    }
    if(counts.some(x=>JSON.stringify(x)!==JSON.stringify(counts[0])))throw Error('Non-deterministic operation counts');
    results.push({name,size,burst,unit:'ms',...summarizeSamples(samples),operations:counts[0]});
}
console.log(JSON.stringify({schema:1,sourceVersion:JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version,environment:{node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model},settings,method:'Actual source scheduling with mocked observer, asynchronous geometry provider and counted style assignments; initial positioning excluded. Batches are separated by microtask checkpoints, not browser event-loop turns. No real Floating UI, browser layout, or paint.',results},null,2));
