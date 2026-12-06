import { performance } from 'node:perf_hooks';
import { platform, arch, cpus } from 'node:os';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { component, evaluateSource, root } from './tests/helpers/component-source.mjs';
import { benchmarkOptions, summarizeSamples } from './performance/metrics.mjs';
import { datasetSizes, makeOptions, makeTree } from './performance/fixtures.mjs';
const modules=new Map();
function helper(name){if(!modules.has(name))modules.set(name,evaluateSource(join(root,`packages/core/utils/helpers/${name}.ts`),id=>helper(id.slice(2))));return modules.get(name);}
const {searchOptions,selectionMembership}=helper('selectionData'),{deepEqual}=helper('deep');
// The fallback is the original v0.0.70 Chips row-membership operation;
// the same runner can be copied into that checkout for equivalent comparison.
const membership=selectionMembership??(selected=>item=>selected.some(x=>deepEqual(x,item)));
const settings=benchmarkOptions(process.argv.slice(2)),results=[];
function measure(name,size,expected,operation){const samples=[];for(let i=-settings.warmups;i<settings.runs;i++){const start=performance.now();const actual=operation();const elapsed=performance.now()-start;if(actual!==expected)throw Error(`${name}: expected ${expected}, got ${actual}`);if(i>=0)samples.push(elapsed);}results.push({name,size,expected,unit:'ms',...summarizeSamples(samples)});}
for(const size of datasetSizes){
 const options=makeOptions(size), primitives=options.map(x=>x.id), selected=primitives.filter(x=>x%10===0);
 const tree=component('tree','EUITree');tree.data=makeTree(size);
 measure('selection-filter',size,selected.length,()=>searchOptions(options,'label','target').length);
 measure('chips-primitive-membership',size,selected.length,()=>primitives.filter(membership(selected)).length);
 measure('tree-visible-projection',size,size,()=>tree.visibleRows().length);
}
console.log(JSON.stringify({schema:1,sourceVersion:JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version,environment:{node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model},settings,method:'Handwritten source helper elapsed time, deterministic data created outside samples. Tree uses mocked Stencil source harness; no compiled DOM or paint. Chips selects 10% primitive values; includes index construction.',results},null,2));
