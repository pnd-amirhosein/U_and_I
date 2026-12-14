import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inventory, groupOf, kindOf } from '../../performance/inventory.mjs';
import { sizeOf, summarizeSamples, benchmarkOptions } from '../../performance/metrics.mjs';
import { makeOptions, makeEvents, makeTree } from '../../performance/fixtures.mjs';
import { scenarios } from '../../performance/browser-fixture.mjs';

test('performance inventory assigns package sections and file kinds without overlaps',()=>{
  assert.equal(groupOf('dist/esm/a.js'),'dist/esm');assert.equal(groupOf('dist/components.json'),'dist');
  assert.equal(groupOf('package.json'),'package-root');assert.equal(kindOf('x.d.ts'),'declaration');
  assert.equal(kindOf('a.js.map'),'source-map');assert.equal(kindOf('a.woff2'),'font');
});
test('performance inventory reconciles exact totals and reports byte-identical duplicate files',t=>{
  const root=mkdtempSync(join(tmpdir(),'eui-perf-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
  mkdirSync(join(root,'dist'));const bytes=Buffer.from('repeat me '.repeat(100));
  writeFileSync(join(root,'dist/a.js'),bytes);writeFileSync(join(root,'dist/b.js'),bytes);writeFileSync(join(root,'package.json'),'{}');
  const result=inventory(root,['package.json','dist/b.js','dist/a.js']);
  assert.equal(result.total.raw,bytes.length*2+2);assert.equal(result.total.files,3);
  assert.equal(result.total.gzip,sizeOf(bytes).gzip*2+sizeOf(Buffer.from('{}')).gzip);
  assert.equal(result.duplicateRawBytes,bytes.length);assert.deepEqual(result.duplicates[0].paths,['dist/a.js','dist/b.js']);
  assert.equal(result.kinds.javascript.files,2);assert.equal(result.groups.dist.raw,bytes.length*2);
});
test('inventory rejects traversal, duplicate and missing paths',t=>{
  const root=mkdtempSync(join(tmpdir(),'eui-perf-'));t.after(()=>rmSync(root,{recursive:true,force:true}));writeFileSync(join(root,'a'),'x');
  for(const paths of [[],['../a'],['a','a'],['missing'],['a/../a'],['a\\b']])assert.throws(()=>inventory(root,paths));
});
test('benchmark statistics keep original samples, use median and nearest-rank p95',()=>{
  assert.deepEqual(summarizeSamples([4,1,3,2]),{count:4,min:1,median:2.5,p95:4,max:4,samples:[4,1,3,2]});
  assert.equal(summarizeSamples(Array.from({length:20},(_,i)=>i+1)).p95,19);
  for(const values of [[],[NaN],[Infinity],[-1]])assert.throws(()=>summarizeSamples(values));
});
test('benchmark options validate repetitions and never imply fresh artifacts by default',()=>{
  assert.equal(benchmarkOptions([]).label,'unverified-existing-artifacts');
  assert.deepEqual(benchmarkOptions(['--runs','3','--warmups','0','--label','local build']),{runs:3,warmups:0,label:'local build'});
  for(const args of [['--runs','0'],['--runs','101'],['--warmups','-1'],['--label'],['--oops','1']])assert.throws(()=>benchmarkOptions(args));
});
test('benchmark fixtures are deterministic and contain exact requested counts',()=>{
  assert.deepEqual(makeOptions(101),makeOptions(101));assert.equal(makeOptions(101).filter(x=>x.label.includes('target')).length,11);
  assert.equal(makeTree(101).reduce((n,x)=>n+1+x.Children.length,0),101);
  const events=makeEvents(1000);assert.equal(events.length,1000);assert.ok(events.every(e=>e.startDate.getMonth()===1&&+e.dueDate-+e.startDate===2700000));
  assert.equal(scenarios.length,8);assert.equal(new Set(scenarios.map(s=>`${s.name}/${s.size}`)).size,8);
});
