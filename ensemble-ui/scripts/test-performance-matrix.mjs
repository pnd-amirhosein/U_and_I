import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {platform,arch,release,cpus} from 'node:os';
import {createHash} from 'node:crypto';
import {inspectBrowserBuild} from './qa/browser-build.mjs';
import {launchPlaywrightBrowser,launchMode,playwrightVersion} from './qa/browser-adapter.mjs';
import {servePerformance} from './qa/performance-server.mjs';
import {performanceCases,settings,limits,freezeBenchmarkDate} from './qa/performance-plan.mjs';
import {inspectPerformanceRow,inspectPerformanceReport,comparePerformanceReports} from './qa/performance-report.mjs';
import {withDeadline} from './qa/deadline.mjs';
import {verifyMetadata} from './metadata/verify.mjs';
import {sourceComponents} from './metadata/audit.mjs';
import {summarizeSamples} from './performance/metrics.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
const args=process.argv.slice(2);
const jsonFile=p=>{const b=readFileSync(p);return JSON.parse((b[0]===255&&b[1]===254?b.toString('utf16le'):b.toString('utf8')).replace(/^\uFEFF/,''));};
const hash=b=>createHash('sha256').update(b).digest('hex');
const files=['scripts/test-performance-matrix.mjs','scripts/qa/performance-plan.mjs','scripts/qa/performance-report.mjs','scripts/qa/performance-server.mjs','scripts/performance/browser-fixture.mjs','scripts/performance/resource-fixture.mjs','scripts/performance/fixtures.mjs','scripts/performance/metrics.mjs','scripts/framework/native-fixture.mjs','scripts/qa/browser-adapter.mjs','scripts/qa/deadline.mjs'];
const digest=()=>hash(JSON.stringify(files.map(p=>[p,hash(readFileSync(join(root,p)))])));
const report={schema:1,sourceVersion:version,freshnessVerified:false,passed:false,method:'Chromium compiled workloads, cold first render and five warm samples after two warmups; six overlay lifetimes per mode, twenty recorded cycles and forced-GC snapshots every five cycles. Timing includes frame waits; isolate counters are coarse retention signals, not proof of leak freedom.',settings,limits,rows:[]};
let browser,server;
async function snapshot(cdp,cycle){await cdp.send('HeapProfiler.collectGarbage');const dom=await cdp.send('Memory.getDOMCounters'),heap=await cdp.send('Runtime.getHeapUsage');return {cycle,documents:dom.documents,nodes:dom.nodes,jsEventListeners:dom.jsEventListeners,usedHeapBytes:heap.usedSize};}
try{
  if(args.length===3&&args[0]==='--compare'){const result=comparePerformanceReports(jsonFile(args[1]),jsonFile(args[2]));console.log(JSON.stringify(result,null,2));process.exit(result.passed?0:1);}
  if(args.length)throw Error('Usage: test:browser:performance [--compare reference.json current.json]');
  report.build=inspectBrowserBuild(root);if(!report.build.passed)throw Error('Browser build guard: '+report.build.error);
  verifyMetadata(root);report.artifactDigest=report.build.artifactDigest;report.fixtureDigest=digest();const tags=sourceComponents(root).map(t=>t.tag).sort();if(tags.length!==39)throw Error('Registration inventory differs');
  browser=await launchPlaywrightBrowser('chromium');server=await servePerformance(root);
  report.environment={engine:'chromium',launchMode:launchMode('chromium'),playwrightVersion,browser:browser.version(),node:process.version,platform:platform(),arch:arch(),release:release(),cpu:cpus()[0]?.model,viewport:settings.viewport,timezoneId:settings.timezoneId,locale:settings.locale};
  for(const c of performanceCases){
    const row={id:c.id,passed:false,browserErrors:[]};report.rows.push(row);let context,cdp;
    try{
      context=await browser.newContext({viewport:settings.viewport,deviceScaleFactor:1,locale:settings.locale,timezoneId:settings.timezoneId,colorScheme:'light',reducedMotion:'reduce'});
      await context.route('**/*',r=>r.request().url().startsWith(server.url)?r.continue():r.abort());
      const page=await context.newPage();page.on('pageerror',e=>row.browserErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')row.browserErrors.push(m.text());});page.on('response',r=>{if(r.status()>=400)row.browserErrors.push(`${r.status()} ${r.url()}`);});page.on('requestfailed',r=>row.browserErrors.push(`${r.url()}: ${r.failure()?.errorText}`));
      await page.addInitScript(freezeBenchmarkDate,settings.fixedTime);await page.goto(server.url,{waitUntil:'load',timeout:30000});
      const setup=await withDeadline(()=>page.evaluate(async({mode,tags})=>{const start=performance.now();const {registerNative}=await import('/scripts/framework/native-fixture.mjs');const registered=await registerNative(mode,tags,customElements,p=>import(p),window);return {registered,setupMs:performance.now()-start};},{mode:c.mode,tags}),c.id+' setup',60000);Object.assign(row,setup);
      await withDeadline(()=>page.evaluate(async()=>{for(const [family,text] of [['Hubot Sans','Ensemble UI'],['Yekan Bakh','آزمایش']]){const fonts=await document.fonts.load(`400 14px "${family}"`,text);if(!fonts.length||fonts.some(f=>f.status!=='loaded'))throw Error(`Missing font ${family}`);}await document.fonts.ready;}),c.id+' fonts',20000);
      const clean=async()=>{const state=await page.evaluate(()=>({main:document.querySelector('main').childElementCount,portals:[...document.body.children].filter(e=>e.matches('.eui-dropdown-suggestions,.eui-autocomplete-suggestions,.eui-chips-suggestions,.eui-chips-selected-menu,.eui-datepicker-menu,.eui-color-picker-popup')).length}));if(state.main||state.portals)throw Error(`Connected fixture retained: ${JSON.stringify(state)}`);if(row.browserErrors.length)throw Error(row.browserErrors.join('\n'));};
      if(c.kind==='render'){
        await page.evaluate(async()=>{window.qaPerf=await import('/scripts/performance/browser-fixture.mjs');});
        const sample=async()=>{const s=await withDeadline(()=>page.evaluate(({name,size})=>window.qaPerf.runSample(name,size),c.scenario),c.id+' sample',60000);await clean();return s;};
        row.cold=await sample();row.resources=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>({path:new URL(r.name).pathname,decodedBytes:r.decodedBodySize,encodedBytes:r.encodedBodySize})));
        for(let i=0;i<settings.warmups;i++)await sample();row.warmups=settings.warmups;row.samples=[];for(let i=0;i<settings.runs;i++)row.samples.push(await sample());
        row.measurements=Object.fromEntries(['mountMs','updateMs','documentElements','fixtureElements'].map(k=>[k,summarizeSamples(row.samples.map(s=>s[k]))]));
      }else{
        await page.evaluate(async()=>{window.qaPerf=await import('/scripts/performance/resource-fixture.mjs');});
        const cycle=async()=>{const start=performance.now();const s=await withDeadline(()=>page.evaluate(s=>window.qaPerf.resourceCycle(s),c.scenario),c.id+' cycle',60000);await clean();return {...s,elapsedMs:performance.now()-start};};
        for(let i=0;i<settings.warmups;i++)await cycle();row.warmups=settings.warmups;cdp=await context.newCDPSession(page);row.snapshots=[await snapshot(cdp,0)];row.cycles=[];
        for(let i=1;i<=settings.cycles;i++){row.cycles.push({cycle:i,...await cycle()});if(i%settings.snapshotEvery===0)row.snapshots.push(await snapshot(cdp,i));}
      }
      await clean();row.clean=true;row.passed=true;inspectPerformanceRow(row,c);
    }catch(error){row.passed=false;row.error=error.message;}finally{try{await cdp?.detach();}catch(e){row.passed=false;row.error=e.message;}try{await context?.close();}catch(e){row.passed=false;row.error=e.message;}}
    if(row.browserErrors.length)row.passed=false;
    console.error(`${row.passed?'PASS':'FAIL'} ${c.id}${row.error?': '+row.error:''}`);if(!row.passed)break;
  }
  const after=inspectBrowserBuild(root);report.sameArtifacts=after.passed&&after.artifactDigest===report.artifactDigest;report.sameFixtures=digest()===report.fixtureDigest;
  report.passed=report.rows.length===performanceCases.length&&report.rows.every(r=>r.passed)&&report.sameArtifacts&&report.sameFixtures;if(report.passed)report.summary=inspectPerformanceReport(report);
}catch(e){report.passed=false;report.error=e.message;console.error(e.message);}
finally{try{await browser?.close();}catch(e){report.passed=false;report.cleanupError=e.message;}try{await server?.close();}catch(e){report.passed=false;report.cleanupError=e.message;}}
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
