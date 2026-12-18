import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runConsumerBrowserProcess} from '../../qa/consumers/consumer-browser-process.mjs';
import {consumerDependencies,consumerScenes,profileIds,parseConsumerArgs} from '../../qa/consumers/consumer-plan.mjs';
import {inspectConsumerMatrix,inspectConsumerProfile} from '../../qa/consumers/consumer-report.mjs';
import {extractServerHtml} from '../../qa/consumers/consumer-browser.mjs';
import {checkReflow} from '../../qa/accessibility/a11y-fixture.mjs';
import {inspectReflow} from '../../qa/accessibility/a11y-report.mjs';
import {serverCases} from '../../framework/ssr-contracts.mjs';
import {inventory} from '../../_shared/api-contracts.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const read=p=>JSON.parse(readFileSync(new URL(`../../../${p}`,import.meta.url),'utf8'));
const lock=read('package-lock.json'),version=read('package.json').version,tags=Object.keys(inventory(root).components),metadata={components:39,properties:336,typeCatalogEntries:264,recipes:30},context={version,tags,metadata};
const hex='a'.repeat(64);
const fixture=profile=>{
  const dependencies=consumerDependencies(lock,profile);
  return {schema:1,sourceVersion:version,profile,passed:true,freshnessVerified:false,packageDigest:hex,dependencyLockDigest:hex,samePackage:true,resolvedDependencies:dependencies,resolvedTree:Object.entries(dependencies).map(([name,version])=>({path:`node_modules/${name}`,version})),checks:[{name:'tarball',exportTargets:106,files:500,bytes:1000},{name:'independent installation',verifiedFiles:500,dependencies},{name:'metadata consumer contract',...metadata},...['native NodeNext declarations','native bundler declarations','framework bundler consumer declarations'].map(name=>({name}))],serverResults:serverCases.map(name=>({name,passed:true,stderr:'',evidence:name==='individual-components'?{components:tags.length,registrationCalls:tags.length*2}:{}})),browserMatrix:{engine:'chromium',launchMode:'full-browser-headless',playwrightVersion:'1.58.2',browser:'fixture',rows:consumerScenes.map(s=>({id:s.id,passed:true,checks:[...s.checks],browserErrors:[],hydrationErrors:[],trustedInputs:1}))}};
};
test('locked and compatibility profile versions are exact and synchronized',()=>{const a=consumerDependencies(lock,'locked'),b=consumerDependencies(lock,'compatibility');assert.equal(a.react,lock.packages['node_modules/react'].version);assert.equal(b.react,'18.3.1');assert.equal(b['react-dom'],b.react);assert.equal(b.vue,'3.5.42');assert.ok(Object.entries(b).filter(([k])=>k.startsWith('@angular/')).every(([,v])=>v==='20.3.34'));assert.equal(a['vee-validate'],b['vee-validate']);assert.throws(()=>consumerDependencies(lock,'unknown'));assert.throws(()=>consumerDependencies({packages:{}},'locked'));});
test('argument parsing rejects unknown profiles, flags and duplicate flags',()=>{assert.deepEqual(parseConsumerArgs([]),{online:false,profiles:[...profileIds]});assert.deepEqual(parseConsumerArgs(['--profile=locked','--online']),{online:true,profiles:['locked']});for(const a of [['--bad'],['--profile='],['--profile=locked','--profile=compatibility'],['--online','--online']])assert.throws(()=>parseConsumerArgs(a));});
test('consumer coverage includes raw and wrapper Angular and real hydration in two frameworks',()=>{assert.deepEqual(consumerScenes.map(s=>s.id),['angular-raw','angular-wrapper','react-rhf-hydration','vue-vee-hydration']);assert.equal(consumerScenes.reduce((n,s)=>n+s.checks.length,0),30);assert.ok(consumerScenes.filter(s=>s.hydration).every(s=>s.checks[0]==='server-host-retained'));});
test('strict matrix reports exact profile and checkpoint totals',()=>{assert.deepEqual(inspectConsumerMatrix(profileIds.map(fixture),profileIds,lock,context),{profiles:2,fullMatrix:true,serverCases:24,packageChecks:12,browserCases:8,browserChecks:60,hydrationCases:4});assert.equal(inspectConsumerMatrix([fixture('locked')],['locked'],lock,context).fullMatrix,false);});
test('matrix rejects incomplete, duplicate and different-package profiles',()=>{for(const rows of [[fixture('locked')],[fixture('locked'),fixture('locked')],[fixture('locked'),{...fixture('compatibility'),packageDigest:'b'.repeat(64)}]])assert.throws(()=>inspectConsumerMatrix(rows,profileIds,lock,context));});
test('profile rejects missing evidence, skipped cases and browser failures',()=>{for(const change of [r=>r.passed=false,r=>r.serverResults.pop(),r=>r.browserMatrix.rows.pop(),r=>r.browserMatrix.rows[2].checks.shift(),r=>r.browserMatrix.rows[0].trustedInputs=0,r=>r.browserMatrix.rows[0].browserErrors.push('404'),r=>r.browserMatrix.rows[3].hydrationErrors.push('mismatch'),r=>r.samePackage=false,r=>r.cleanupError='failed']){const r=fixture('locked');change(r);assert.throws(()=>inspectConsumerProfile(r,'locked',lock,context));}});
test('profile rejects substituted framework versions and missing resolved lock evidence',()=>{for(const change of [r=>r.resolvedDependencies.react='18.0.0',r=>r.resolvedTree.pop(),r=>r.dependencyLockDigest='',r=>r.profile='compatibility']){const r=fixture('locked');change(r);assert.throws(()=>inspectConsumerProfile(r,'locked',lock,context));}});
test('SSR markup requires one sentinel and real custom element markup',()=>{const html='<form><eui-input></eui-input><button>Outside</button></form>',line='EUI_HYDRATION_HTML '+JSON.stringify(html);assert.equal(extractServerHtml(line),html);for(const text of ['',line+'\n'+line,'EUI_HYDRATION_HTML "<div>Outside</div>"'])assert.throws(()=>extractServerHtml(text));});
test('fixture uses real form libraries and hydration entrypoints with no forced pointer interaction',()=>{const src=p=>readFileSync(new URL(`../../../${p}`,import.meta.url),'utf8');assert.match(src('scripts/framework/consumer-browser/react-fixture.mjs'),/useController/);assert.match(src('scripts/framework/consumer-browser/vue-fixture.mjs'),/from 'vee-validate'/);const client=src('scripts/framework/consumer-browser/client.mjs');for(const text of ['hydrateRoot','createSSRApp','bootstrapApplication','EuiValueAccessor','CUSTOM_ELEMENTS_SCHEMA'])assert.ok(client.includes(text));const runner=src('scripts/qa/consumers/consumer-browser.mjs');assert.match(runner,/field.fill\('edited'\)/);assert.doesNotMatch(runner,/dispatchEvent|force:\s*true/);});
test('accepted boxless Slider measurement retains strict rendered geometry',()=>{const target={localName:'div',clientWidth:288,scrollWidth:288,getBoundingClientRect:()=>({left:16,right:304,width:288})};const host={localName:'eui-slider',querySelector:s=>{assert.equal(s,':scope > .sld[role="slider"]');return target;},getBoundingClientRect:()=>({left:0,right:0,width:0})};const button={...target,localName:'button'};const main={clientWidth:288,scrollWidth:288,children:[host,button]};const saved={document:globalThis.document,innerWidth:globalThis.innerWidth,getComputedStyle:globalThis.getComputedStyle};try{globalThis.document={querySelector:()=>main,documentElement:{scrollWidth:320}};globalThis.innerWidth=320;globalThis.getComputedStyle=()=>({display:'contents'});let g=checkReflow();assert.equal(g.controls[0].measuredTag,'div');inspectReflow(g,{width:320});target.scrollWidth=300;assert.throws(()=>inspectReflow(checkReflow(),{width:320}));host.querySelector=()=>null;assert.throws(()=>checkReflow(),/Missing rendered Slider/);}finally{for(const [k,v] of Object.entries(saved))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});

function workerFixture(source,fn){
  const dir=mkdtempSync(join(tmpdir(),'eui-consumer-process-test-'));
  const worker=join(dir,'worker.mjs');
  try{writeFileSync(worker,source);fn({root,consumer:dir,worker,report:{profile:'locked'}});}finally{rmSync(dir,{recursive:true,force:true});}
}
test('isolated browser worker exits before consumer cleanup and preserves evidence',()=>{
  workerFixture(`import {writeFileSync} from 'node:fs';import {join} from 'node:path';
    const [consumer,profile]=process.argv.slice(2);console.log(JSON.stringify({passed:true,browserMatrix:{rows:[],pid:process.pid,profile}}));
    setTimeout(()=>writeFileSync(join(consumer,'worker-finished'),'done'),80);`,args=>{
    runConsumerBrowserProcess(args);assert.notEqual(args.report.browserMatrix.pid,process.pid);assert.equal(args.report.browserMatrix.profile,'locked');assert.ok(existsSync(join(args.consumer,'worker-finished')));
  });
});
test('isolated browser worker preserves failed rows and rejects a nonzero exit',()=>{
  workerFixture(`console.log(JSON.stringify({passed:false,error:'fixture failure',browserMatrix:{rows:[{passed:false}]}}));process.exitCode=1;`,args=>{
    assert.throws(()=>runConsumerBrowserProcess(args),/fixture failure/);assert.deepEqual(args.report.browserMatrix.rows,[{passed:false}]);
  });
  workerFixture(`console.log(JSON.stringify({passed:true,browserMatrix:{rows:[]}}));process.exitCode=1;`,args=>assert.throws(()=>runConsumerBrowserProcess(args),/exit 1/));
});
test('isolated browser worker rejects missing or invalid success reports',()=>{
  for(const source of ['console.log("not JSON")','console.log(JSON.stringify({passed:true}))','console.log(JSON.stringify({passed:false,browserMatrix:{rows:[]}}))'])workerFixture(source,args=>assert.throws(()=>runConsumerBrowserProcess(args),/Consumer browser worker/));
});
test('packed consumer isolates Vite imports and outer matrix surfaces cleanup failures',()=>{
  const src=p=>readFileSync(new URL(`../../../${p}`,import.meta.url),'utf8');
  const parent=src('scripts/qa/consumers/test-package-consumer.mjs');assert.match(parent,/runConsumerBrowserProcess\(\{root,consumer,report\}\)/);assert.doesNotMatch(parent,/from ['"]\.\/qa\/consumer-browser\.mjs/);
  assert.match(src('scripts/qa/consumers/consumer-browser-worker.mjs'),/await runConsumerBrowser\(/);assert.match(src('scripts/qa/consumers/test-framework-consumer-matrix.mjs'),/row\.error\?\?row\.cleanupError/);
  assert.match(parent,/report\.cleanupError=error\.message;process\.exitCode=1/);
});
