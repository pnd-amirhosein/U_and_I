import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {adaptPage,engines,parseEngine,predicateExpression,playwrightVersion,launchMode} from '../../qa/browser-adapter.mjs';
import {inspectBrowserBuild} from '../../qa/browser-build.mjs';
import {inspectMatrix,parseMatrixArgs,decodeReport} from '../../qa/browser/browser-matrix-report.mjs';
import {e2ePlan} from '../../qa/e2e/e2e-plan.mjs';
import {makeCompiledPlan} from '../../qa/integration/compiled-plan.mjs';
import {sourceComponents} from '../../metadata/audit.mjs';
import {readCatalog} from '../../metadata/catalog.mjs';
import {readRecipes} from '../../metadata/example-reference.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
const source=sourceComponents(root),tags=source.map(c=>c.tag).sort(),catalog=readCatalog(root,tags),compiledPlan=makeCompiledPlan(source,catalog,readRecipes(root,catalog,source));
const context={version,tags,compiledPlan};
const old="const x=['class','styleValue','nativeAttrs'];",styleOnly="const x=['class','style','styleValue','nativeAttrs'];",corrected="const x=['class','style','styleValue','nativeAttrs','ref','key'];";
const helper='packages/core/utils/helpers/nativeAttributes.ts',families=['dist/esm','dist/components','dist/ensemble-ui','dist/packages'];
function buildFixture(t){
  const dir=mkdtempSync(join(tmpdir(),'eui-browser-build-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const write=(name,body)=>{const file=join(dir,name);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,body);};
  write('package.json',JSON.stringify({version}));write(helper,corrected);write('dist/metadata/manifest.json',JSON.stringify({packageVersion:version,components:{'eui-badge':{}}}));
  write('loader/index.js','export {};');write('dist/ensemble-ui/ensemble-ui.css','body{}');write('dist/components/eui-badge.js','export {};');for(const f of families)write(`${f}/helper.js`,corrected);
  return {dir,write};
}
test('browser build guard rejects the exact stale helper incident in every output family',t=>{
  const {dir,write}=buildFixture(t);assert.equal(inspectBrowserBuild(dir).passed,true);
  for(const f of families)for(const stale of [old,styleOnly]){write(`${f}/helper.js`,stale);const r=inspectBrowserBuild(dir);assert.equal(r.passed,false);assert.equal(r.families.find(x=>x.dir===f).passed,false);write(`${f}/helper.js`,corrected);}
});
test('browser build guard rejects missing or unrecognizable signatures and mixed leftovers',t=>{
  const {dir,write}=buildFixture(t);write('dist/esm/old.js',styleOnly);assert.equal(inspectBrowserBuild(dir).passed,false);rmSync(join(dir,'dist/esm/old.js'));write('dist/esm/helper.js','export {};');assert.equal(inspectBrowserBuild(dir).passed,false);write('dist/esm/helper.js',corrected);rmSync(join(dir,'loader/index.js'));assert.equal(inspectBrowserBuild(dir).passed,false);
});
test('browser build guard records stable bytes, detects changes and rejects metadata version mismatch',t=>{
  const {dir,write}=buildFixture(t),a=inspectBrowserBuild(dir);assert.equal(a.passed,true);assert.equal(a.freshnessVerified,false);assert.equal(inspectBrowserBuild(dir).artifactDigest,a.artifactDigest);write('dist/ensemble-ui/ensemble-ui.css','body{color:red}');assert.notEqual(inspectBrowserBuild(dir).artifactDigest,a.artifactDigest);write('dist/metadata/manifest.json',JSON.stringify({packageVersion:'0.0.101',components:{}}));assert.match(inspectBrowserBuild(dir).error,/Metadata version mismatch/);
});
test('adapter selects only explicitly named engines and keeps default Puppeteer path',()=>{
  assert.equal(parseEngine([]),null);for(const engine of engines)assert.equal(parseEngine([`--qa-engine=${engine}`]),engine);for(const args of [['--qa-engine=safari'],['firefox'],['--qa-engine=chromium','--qa-engine=firefox']])assert.throws(()=>parseEngine(args));
  assert.deepEqual(parseMatrixArgs([]).engines,[...engines]);assert.deepEqual(parseMatrixArgs(['--engine=firefox']).engines,['firefox']);assert.throws(()=>parseMatrixArgs(['--engine=safari']));assert.throws(()=>parseMatrixArgs(['--review','a','a','b']));
});
test('Playwright adapter preserves fixture predicate arguments and real action APIs',async()=>{
  const log=[];const handle={dispose:async()=>log.push('dispose')};const page={setDefaultTimeout:v=>log.push(v),setDefaultNavigationTimeout:v=>log.push(v),on:(n,f)=>{if(n==='requestfailed')f({url:()=>'/bad',failure:()=>({errorText:'network'})});},setViewportSize:v=>log.push(v),emulateMedia:v=>log.push(v),waitForFunction:async(expr,arg,options)=>{assert.equal(arg,undefined);assert.equal(options.timeout,10000);assert.equal(runInNewContext(expr),true);return handle;},waitForSelector:async(s,o)=>{assert.equal(o.state,'visible');return handle;},click:s=>log.push(s),hover:s=>log.push(s),focus:s=>log.push(s),keyboard:{type:()=>{}},mouse:{move:()=>{}}};
  const adapted=adaptPage(page);await adapted.waitForFunction((a,b)=>a===b[0],{timeout:10000,polling:'raf'},'A',['A']);await adapted.waitForSelector('button',{visible:true,timeout:10000});adapted.on('requestfailed',r=>assert.equal(r.failure().errorText,'network'));await adapted.click('button');await adapted.hover('span');assert.equal(adapted.keyboard,page.keyboard);assert.equal(adapted.mouse,page.mouse);assert.ok(log.includes('button')&&log.includes('span')&&log.includes('dispose'));assert.equal(runInNewContext(predicateExpression(a=>a==='x"y',['x"y'])),true);
});
const nativeChecks=['registration','primitive properties, slot and native attributes','controlled text, event propagation and methods','native form serialization and complex properties','popup methods, selection payload, reset and fieldset','datepicker, textarea, chips and calendar UI regressions'];
const modes=['lazy','individual'];const build={artifactDigest:'a'.repeat(64),source:{sha256:'b'.repeat(64)}},platform={os:'win32',arch:'x64',release:'fixture'};
function reportFixture(selected=[...engines]){
  return {schema:1,sourceVersion:version,playwrightVersion,artifactDigest:build.artifactDigest,helperDigest:build.source.sha256,platform:{...platform},requestedEngines:selected,fullMatrix:selected.length===3,passed:true,results:selected.map(engine=>{
    const browser=`${engine}/fixture`,base={schema:1,sourceVersion:version,browser,tags,passed:true};
    const native={...base,results:modes.map(mode=>({mode,passed:true,browserErrors:[],checks:nativeChecks.map((name,i)=>({name,...(i===0?{registered:tags.length}:i===3?{entries:12}:{})}))}))};
    const compiled={...base,results:modes.map(mode=>({mode,registered:tags.length,passed:true,browserErrors:[],rows:compiledPlan.map(r=>({tag:r.tag,passed:true,properties:r.props,methods:r.methods,slots:r.slots,eventProbes:r.eventProbes,methodProbes:r.methodProbes,propertyUpdate:true,hostStyleProbe:true,removed:true,remounted:true,popupCleanup:r.popupTarget?true:null,...(r.tag==='eui-side-nav'?{styleProbe:true}:{})}))}))};
    const e2e={...base,results:modes.map(mode=>({mode,passed:true,scenarios:e2ePlan.map(s=>({id:s.id,registered:tags.length,passed:true,checks:s.checks,trusted:{...s.minimum},browserErrors:[]}))}))};
    return {engine,launchMode:launchMode(engine),browser,passed:true,gates:[{kind:'native',exitCode:0,report:native},{kind:'compiled',exitCode:0,report:compiled},{kind:'e2e',exitCode:0,report:e2e}]};
  })};
}
const validate=r=>inspectMatrix(r,context,build,[...engines],platform);
test('matrix reconciles complete native, compiled and E2E evidence across all three engines',()=>{
  assert.deepEqual(validate(reportFixture()),{engines:3,registrationModes:6,nativeGroups:36,compiledRows:234,hostStyleProbes:234,e2eScenarios:48,e2eCheckpoints:240});
  const one=reportFixture(['firefox']);assert.equal(inspectMatrix(one,context,build,['firefox'],platform).compiledRows,78);assert.throws(()=>validate(one),/Requested engines/);
});
test('matrix rejects engine substitution, missing engines, incomplete gates and failed subprocesses',()=>{
  for(const mutate of [r=>r.results.pop(),r=>r.results[1].engine='chromium',r=>r.results[1].browser='chromium/fixture',r=>r.results[0].launchMode='headless',r=>r.results[0].gates.pop(),r=>r.results[0].gates[0].exitCode=1,r=>r.results[0].gates[0].report.browser='chromium/other',r=>r.results[0].gates[0].report.results[0].checks.pop(),r=>r.results[0].gates[1].report.results[0].rows[0].hostStyleProbe=false,r=>r.results[0].gates[2].report.results[0].scenarios[0].trusted.click=0]){const r=reportFixture();mutate(r);assert.throws(()=>validate(r));}
});
test('matrix rejects different artifact digests, source version, tool version or platform',()=>{
  for(const mutate of [r=>r.artifactDigest='wrong',r=>r.helperDigest='wrong',r=>r.sourceVersion='0.0.101',r=>r.playwrightVersion='other',r=>r.platform.os='linux',r=>r.fullMatrix=false]){const r=reportFixture();mutate(r);assert.throws(()=>validate(r));}
});
test('report review accepts Windows PowerShell UTF-16LE and UTF-8 output, rejects malformed JSON',()=>{
  const json=JSON.stringify({passed:true});for(const bytes of [Buffer.from(json),Buffer.from('\uFEFF'+json),Buffer.from('\uFEFF'+json,'utf16le')])assert.deepEqual(decodeReport(bytes),{passed:true});assert.throws(()=>decodeReport(Buffer.from('not JSON')));
});
