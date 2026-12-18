import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createContext,runInContext} from 'node:vm';
import {settings,limits,performanceCases,freezeBenchmarkDate} from '../../qa/performance-plan.mjs';
import {inspectPerformanceRow,inspectPerformanceReport,comparePerformanceReports} from '../../qa/performance-report.mjs';
import {inspectReferences} from '../../qa/release/candidate-readiness.mjs';
import {servePerformance,performanceAssetPath} from '../../qa/performance-server.mjs';
const sample=()=>({mountMs:100,updateMs:50,documentElements:200,fixtureElements:100});
const snapshot=cycle=>({cycle,documents:1,nodes:100,jsEventListeners:20,usedHeapBytes:1024});
const cycle=i=>({cycle:i,opened:3,explicitCloses:1,disconnectsWhileOpen:2,connectedPortals:0,fixtureElements:0,elapsedMs:100});
function row(c){return {id:c.id,passed:true,browserErrors:[],registered:39,setupMs:100,clean:true,warmups:2,...(c.kind==='render'?{cold:sample(),samples:Array.from({length:5},sample),resources:[{path:'/loader/index.js',encodedBytes:200,decodedBytes:200}]}:{cycles:Array.from({length:20},(_,i)=>cycle(i+1)),snapshots:[0,5,10,15,20].map(snapshot)})};}
function report(){return {schema:1,sourceVersion:'0.0.106',passed:true,freshnessVerified:false,artifactDigest:'a'.repeat(64),fixtureDigest:'b'.repeat(64),sameArtifacts:true,sameFixtures:true,settings,limits,environment:{engine:'chromium',launchMode:'full-browser-headless',playwrightVersion:'1.58.2',browser:'145',node:'v22',platform:'win32',arch:'x64',release:'10',cpu:'CPU'},rows:performanceCases.map(row)};}
const render=performanceCases[0],lifetime=performanceCases.find(c=>c.kind==='lifetime');
test('exact compiled performance matrix inventories both registration modes and six popup paths',()=>{assert.equal(performanceCases.length,28);assert.equal(new Set(performanceCases.map(c=>c.id)).size,28);assert.equal(performanceCases.filter(c=>c.kind==='render').length,16);assert.equal(performanceCases.filter(c=>c.kind==='lifetime').length,12);});
test('complete evidence yields reviewed counts',()=>assert.deepEqual(inspectPerformanceReport(report()),{cases:28,renderCases:16,lifetimeCases:12,warmSamples:80,lifetimeCycles:240,heapSnapshots:60}));
test('reject missing, duplicated, reordered or failed rows',()=>{for(const modify of [r=>r.rows.pop(),r=>r.rows[1]=r.rows[0],r=>r.rows.reverse(),r=>r.rows[0].passed=false]){const r=report();modify(r);assert.throws(()=>inspectPerformanceReport(r));}});
test('reject missing, invalid, negative and nonfinite timing samples',()=>{for(const modify of [r=>r.samples.pop(),r=>r.samples[0].mountMs=NaN,r=>r.samples[0].updateMs=-1,r=>r.cold.mountMs=Infinity]){const r=row(render);modify(r);assert.throws(()=>inspectPerformanceRow(r,render));}});
test('reject cold, warm and registration budget violations',()=>{for(const modify of [r=>r.cold.mountMs=limits.coldMs+1,r=>r.samples[4].mountMs=limits.warmP95Ms+1,r=>r.setupMs=limits.setupMs+1]){const r=row(render);modify(r);assert.throws(()=>inspectPerformanceRow(r,render),/budget/);}});
test('reject failed resource, registration and deterministic cleanup evidence',()=>{for(const modify of [r=>r.browserErrors.push('404'),r=>r.registered=38,r=>r.clean=false,r=>r.resources=[]]){const r=row(render);modify(r);assert.throws(()=>inspectPerformanceRow(r,render));}});
test('reject incomplete lifecycle, retained portal and retained fixture',()=>{for(const modify of [r=>r.cycles.pop(),r=>r.cycles[4].opened=2,r=>r.cycles[5].connectedPortals=1,r=>r.cycles[6].fixtureElements=1,r=>r.cycles[7].disconnectsWhileOpen=1]){const r=row(lifetime);modify(r);assert.throws(()=>inspectPerformanceRow(r,lifetime));}});
test('reject missing or invalid GC snapshots and peak retention over budget',()=>{for(const modify of [r=>r.snapshots.pop(),r=>r.snapshots[2].nodes=-1,r=>r.snapshots[1].usedHeapBytes+=limits.heapBytes+1,r=>r.snapshots[2].jsEventListeners+=limits.jsEventListeners+1]){const r=row(lifetime);modify(r);assert.throws(()=>inspectPerformanceRow(r,lifetime));}});
test('report comparison allows version changes but rejects environment and fixture changes',()=>{const a=report(),b=report();b.sourceVersion='0.0.107';b.artifactDigest='c'.repeat(64);assert.equal(comparePerformanceReports(a,b).passed,true);b.environment.browser='146';assert.throws(()=>comparePerformanceReports(a,b),/Environment/);b.environment.browser='145';b.fixtureDigest='d'.repeat(64);assert.throws(()=>comparePerformanceReports(a,b),/Fixture/);});
test('comparison rejects a regression without rewriting the reference',()=>{const a=report(),b=report(),original=JSON.stringify(a);b.rows[0].samples[0].mountMs=201;const r=comparePerformanceReports(a,b);assert.equal(r.passed,false);assert.equal(r.regressions.length,1);assert.equal(JSON.stringify(a),original);});
test('strict evidence rejects changed artifacts or fixtures and cleanup errors',()=>{for(const modify of [r=>r.sameArtifacts=false,r=>r.sameFixtures=false,r=>r.cleanupError='locked',r=>r.environment.engine='firefox',r=>r.artifactDigest='']){const r=report();modify(r);assert.throws(()=>inspectPerformanceReport(r));}});
test('performance server serves explicit fixture and packaged font aliases, rejects forbidden paths',async t=>{const root=mkdtempSync(join(tmpdir(),'eui-perf-server-'));t.after(()=>rmSync(root,{recursive:true,force:true}));mkdirSync(join(root,'dist/ensemble-ui/fonts'),{recursive:true});mkdirSync(join(root,'scripts/performance'),{recursive:true});writeFileSync(join(root,'dist/ensemble-ui/fonts/HubotSans[slnt,wdth,wght].woff2'),'fixture');writeFileSync(join(root,'scripts/performance/browser-fixture.mjs'),'export {}');writeFileSync(join(root,'package.json'),'{}');const server=await servePerformance(root);try{const font=await fetch(server.url+'fonts/HubotSans%5Bslnt%2Cwdth%2Cwght%5D.woff2');assert.equal(font.status,200);assert.equal(await font.text(),'fixture');assert.equal((await fetch(server.url+'scripts/performance/browser-fixture.mjs')).status,200);assert.equal((await fetch(server.url+'package.json')).status,404);assert.equal((await fetch(server.url+'fonts/unknown.woff2')).status,404);assert.equal(performanceAssetPath('/dist/../package.json'),null);assert.equal((await fetch(server.url,{method:'POST'})).status,405);}finally{await server.close();}});


test('date-only benchmark setup preserves explicit Date construction and static methods',()=>{
  const ctx=createContext({fixedTime:settings.fixedTime});
  runInContext(`globalThis.NativeDate=Date; (${freezeBenchmarkDate.toString()})(fixedTime);`,ctx);
  assert.equal(runInContext('Date.now()',ctx),Date.parse(settings.fixedTime));
  assert.equal(runInContext('new Date().toISOString()',ctx),settings.fixedTime);
  assert.equal(runInContext('Date()===new NativeDate(fixedTime).toString()',ctx),true);
  assert.equal(runInContext('new Date(0).getTime()',ctx),0);
  assert.equal(runInContext('new Date(2024,1,29).getDate()',ctx),29);
  assert.equal(runInContext('Date.parse(fixedTime)',ctx),Date.parse(settings.fixedTime));
  assert.equal(runInContext('Date.UTC(2024,1,15)',ctx),Date.UTC(2024,1,15));
  assert.equal(runInContext('Number.isNaN(new Date(undefined).getTime())',ctx),true);
  assert.equal(runInContext('new Date() instanceof Date && new Date() instanceof NativeDate',ctx),true);
  assert.equal(runInContext('class Derived extends Date {} ; new Derived() instanceof Derived',ctx),true);
  assert.throws(()=>runInContext(`(${freezeBenchmarkDate.toString()})('invalid')`,createContext({})),/Invalid fixed benchmark date/);
});

test('date-only benchmark setup leaves resource entries, monotonic timing and frame scheduling intact',()=>{
  const entries=[{name:'http://127.0.0.1/loader/index.js',decodedBodySize:200,encodedBodySize:200}];
  let tick=10;
  const perf={now:()=>++tick,getEntriesByType:type=>type==='resource'?entries:[]};
  const raf=()=>1;
  const ctx=createContext({fixedTime:settings.fixedTime,performance:perf,requestAnimationFrame:raf,setTimeout,clearTimeout,Intl});
  runInContext(`(${freezeBenchmarkDate.toString()})(fixedTime)`,ctx);
  assert.equal(ctx.performance,perf);
  assert.equal(ctx.requestAnimationFrame,raf);
  assert.equal(ctx.setTimeout,setTimeout);
  assert.equal(ctx.clearTimeout,clearTimeout);
  assert.equal(ctx.Intl,Intl);
  assert.equal(runInContext('performance.getEntriesByType("resource")',ctx),entries);
  assert.equal(runInContext('performance.now()',ctx),11);
  assert.equal(runInContext('performance.now()',ctx),12);
});

test('historical valid performance evidence cannot serve as current fixture evidence',()=>{
  const dir=mkdtempSync(join(tmpdir(),'eui-font-reference-'));
  try {const path=join(dir,'historic.json'),historical=report(),bytes=JSON.stringify(historical);writeFileSync(path,bytes);
    assert.equal(inspectPerformanceReport(historical).cases,28);
    const r=inspectReferences({performanceReference:path},'0.0.117');
    assert.equal(r.performance.status,'invalid');assert.match(r.performance.reason,/Performance fixture changed/);
  } finally {rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
});
