import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {visualCases,visualProfiles,visualScenes,visualSettings,visualTolerance} from '../../qa/visual-plan.mjs';
import {comparePixels} from '../../qa/visual-pixels.mjs';
import {parseVisualArgs,createEvidenceDirectory,approveVisual,readApprovedBaseline,inspectVisualManifest,inspectMetrics,readPng,sha256,screenshotName,writeVisualGallery} from '../../qa/visual-report.mjs';
import {visualAssetPath,serveVisual} from '../../qa/visual-server.mjs';
import {launchMode,playwrightVersion} from '../../qa/browser-adapter.mjs';
import {sourceComponents} from '../../metadata/audit.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
const digest='a'.repeat(64),zero=p=>({width:p.width,height:p.height,pixels:p.width*p.height,changed:0,changedFraction:0,meanDelta:0,maxDelta:0,passed:true});
// Manifest tests use a synthetic header, not a browser screenshot. Decoder
// testing is performed independently with RGBA arrays; real PNG decode is in browser.
function png(p){const b=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(p.width,16);b.writeUInt32BE(p.height,20);return b;}
function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'eui-visual-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const project=join(dir,'project'),candidate=join(dir,'candidate'),baseline=join(dir,'baseline');mkdirSync(project);mkdirSync(candidate);
  const environment={engine:'chromium',browser:'fixture',launchMode:launchMode('chromium'),playwrightVersion,settings:visualSettings,platform:{os:'win32',arch:'x64',release:'fixture'},fonts:{hubot:digest,profile:'hubot-only'}};
  const report={schema:1,action:'capture',passed:true,sourceVersion:version,freshnessVerified:false,artifactDigest:digest,fixtureDigest:digest,environment,tolerance:visualTolerance,rows:visualCases.map(c=>{const bytes=png(c.profile),file=screenshotName(c.id);writeFileSync(join(candidate,file),bytes);return {id:c.id,passed:true,registered:39,checks:c.scene.checks,fonts:['Hubot Sans'],browserErrors:[],stability:zero(c.profile),file,sha256:sha256(bytes)};})};
  const write=()=>writeFileSync(join(candidate,'manifest.json'),JSON.stringify(report));write();return {dir,project,candidate,baseline,environment,report,write};
}
test('visual plan uses unique source tags and both registration modes with reviewed theme and responsive profiles',()=>{
  const tags=sourceComponents(root).map(t=>t.tag);assert.equal(visualProfiles.length,4);assert.equal(visualScenes.length,10);assert.equal(visualCases.length,80);assert.equal(new Set(visualCases.map(c=>c.id)).size,80);assert.ok(visualCases.every(c=>c.scene.tags.every(t=>tags.includes(t))));assert.ok(visualCases.some(c=>c.scene.id==='side-nav-midpoint'));assert.deepEqual([...new Set(visualCases.map(c=>c.mode))],['lazy','individual']);
});
test('pixel comparison is based on actual decoded channel deltas, with both limits enforced',()=>{
  const a=new Uint8ClampedArray(40000),b=a.slice();assert.equal(comparePixels(a,b,100,100).metrics.passed,true);
  b[0]=255;const one=comparePixels(a,b,100,100);assert.equal(one.metrics.changed,1);assert.equal(one.metrics.passed,true);assert.equal(one.diff[0],255);
  b[4]=255;assert.equal(comparePixels(a,b,100,100).metrics.passed,false);
  b.fill(2);const small=comparePixels(a,b,100,100).metrics;assert.equal(small.changed,0);assert.equal(small.passed,false);assert.equal(small.meanDelta,2);
  assert.throws(()=>comparePixels(a,b,10,10),/dimensions/);
});
test('strict metric review rejects inconsistent dimensions, fractions, and falsified passed flags',()=>{
  const p=visualProfiles[0],m=zero(p);inspectMetrics(m,p);
  for(const changed of [{width:1},{changed:1},{meanDelta:.1},{maxDelta:300},{passed:false},{pixels:1}])assert.throws(()=>inspectMetrics({...m,...changed},p));
});
test('visual manifest requires exact case order, actual image hashes, font, state and stability evidence',t=>{
  const f=fixture(t),review=r=>inspectVisualManifest(r,f.candidate);assert.equal(review(f.report).cases,80);
  for(const mutate of [r=>r.rows.pop(),r=>r.rows.reverse(),r=>r.rows[0].checks.pop(),r=>r.rows[0].fonts.pop(),r=>r.rows[0].browserErrors.push('404'),r=>r.rows[0].registered=38,r=>r.rows[0].stability.passed=false,r=>r.rows[0].file='../escape.png',r=>r.rows[0].sha256='b'.repeat(64),r=>r.cleanupError='failed',r=>r.passed=false]){const r=structuredClone(f.report);mutate(r);assert.throws(()=>review(r));}
});
test('explicit approval copies verified capture and refuses overwrite or unapproved reference',t=>{
  const f=fixture(t);assert.throws(()=>readApprovedBaseline(f.candidate));const approved=approveVisual(f.candidate,f.baseline,f.project);assert.equal(approved.passed,true);assert.equal(approved.summary.cases,80);assert.equal(readApprovedBaseline(f.baseline).digest,approved.approval.manifestSha256);
  assert.throws(()=>approveVisual(f.candidate,f.baseline,f.project),/EEXIST/);
  const row=f.report.rows[0];writeFileSync(join(f.baseline,row.file),Buffer.concat([readFileSync(join(f.baseline,row.file)),Buffer.from('changed')]));assert.throws(()=>readApprovedBaseline(f.baseline),/Screenshot bytes changed/);
});
test('failed capture, changed fixture, incompatible environment and edited approval are blocked',t=>{
  const f=fixture(t);f.report.passed=false;f.write();assert.throws(()=>approveVisual(f.candidate,f.baseline,f.project),/Incomplete/);assert.equal(existsSync(f.baseline),false);
  f.report.passed=true;f.write();approveVisual(f.candidate,f.baseline,f.project);
  assert.throws(()=>readApprovedBaseline(f.baseline,{fixtureDigest:'b'.repeat(64)}),/fixture changed/);assert.throws(()=>readApprovedBaseline(f.baseline,{environment:{...f.environment,browser:'other'}}),/environment mismatch/);
  writeFileSync(join(f.baseline,'manifest.json'),JSON.stringify({...f.report,sourceVersion:'0.0.1'}));assert.throws(()=>readApprovedBaseline(f.baseline),/manifest changed/);
});
test('comparison evidence requires each baseline hash and metrics; prior release baseline is allowed',t=>{
  const f=fixture(t),r=structuredClone(f.report);r.action='compare';r.sourceVersion='0.0.999';r.baselineDigest=digest;r.baselineArtifactDigest=digest;r.baselineSourceVersion=f.report.sourceVersion;r.sameArtifacts=true;for(const row of r.rows){row.expectedSha256=digest;row.comparison={...row.stability};}assert.equal(inspectVisualManifest(r,f.candidate).compared,80);delete r.rows[0].comparison;assert.throws(()=>inspectVisualManifest(r,f.candidate));
});
test('argument and output rules cannot silently replace a reference or write into the build',t=>{
  const f=fixture(t);assert.equal(parseVisualArgs(['capture','chromium',f.baseline]).engine,'chromium');assert.equal(parseVisualArgs(['approve',f.candidate,f.baseline]).action,'approve');assert.equal(parseVisualArgs(['compare','webkit',f.candidate,f.baseline]).action,'compare');assert.throws(()=>parseVisualArgs(['capture','safari',f.baseline]));assert.throws(()=>createEvidenceDirectory(join(f.project,'dist'),f.project),/outside/);assert.throws(()=>createEvidenceDirectory(join(f.candidate,'nested'),f.project,f.candidate),/inside/);assert.throws(()=>createEvidenceDirectory(f.candidate,f.project),/EEXIST/);
});
test('PNG evidence rejects wrong dimensions, invalid signatures and changed screenshot bytes',t=>{
  const f=fixture(t),row=f.report.rows[0],file=join(f.candidate,row.file);assert.throws(()=>readPng(file,1,1),/width/);writeFileSync(file,Buffer.alloc(33));assert.throws(()=>readPng(file,1000,840),/Invalid PNG/);
});
test('visual gallery escapes diagnostic text and never overwrites an existing review',t=>{
  const f=fixture(t);f.report.rows[0].error='<script>alert(1)</script>';writeVisualGallery(f.candidate,f.report);const html=readFileSync(join(f.candidate,'index.html'),'utf8');assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.throws(()=>writeVisualGallery(f.candidate,f.report),/EEXIST/);
});
test('visual server serves encoded canonical fonts and rejects unrelated paths and traversal',async t=>{
  const f=fixture(t);const name='HubotSans[slnt,wdth,wght].woff2',file=join(f.project,'dist/ensemble-ui/fonts',name);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,'fixture-font');
  const server=await serveVisual(f.project);t.after(()=>server.close());
  assert.equal(visualAssetPath('/fonts/'+name),'dist/ensemble-ui/fonts/'+name);assert.equal(visualAssetPath('/fonts/unknown.woff2'),null);assert.equal(visualAssetPath('/dist/../package.json'),null);assert.equal(visualAssetPath('/scripts/test-visual-browser.mjs'),null);
  const res=await fetch(server.url+'fonts/'+encodeURIComponent(name));assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'font/woff2');assert.equal(await res.text(),'fixture-font');assert.equal((await fetch(server.url+'fonts/unknown.woff2')).status,404);assert.equal((await fetch(server.url+'package.json')).status,404);assert.equal((await fetch(server.url,{method:'POST'})).status,405);
});
test('accepted cross-browser fixture corrections are retained without forcing user clicks',()=>{
  const adapter=readFileSync(join(root,'scripts/qa/browser-adapter.mjs'),'utf8');assert.ok(adapter.includes("{channel:'chromium'}"));assert.equal(launchMode('chromium'),'full-browser-headless');assert.equal(launchMode('firefox'),'headless');
  const fixture=readFileSync(join(root,'scripts/qa/e2e/e2e-fixture.mjs'),'utf8');assert.ok(fixture.includes("position:'fixed',right:'24px',bottom:'24px'"));assert.doesNotMatch(fixture,/force:\s*true/);
  for(const name of ['qa/integration/test-native-contracts-browser.mjs','qa/integration/test-compiled-components-browser.mjs','qa/e2e/test-e2e-browser.mjs']){const s=readFileSync(join(root,'scripts',name),'utf8');assert.ok(s.includes("'/fonts/HubotSans[slnt,wdth,wght].woff2'"));assert.ok(s.includes("'/dist/ensemble-ui'+requestedPath"));}
});

test('historical dual-font visual evidence stays readable but cannot compare as Hubot-only',t=>{
  const f=fixture(t),current=structuredClone(f.environment);
  f.report.environment.fonts={hubot:digest,yekan:digest};for(const row of f.report.rows)row.fonts=['Hubot Sans','Yekan Bakh'];f.write();
  assert.equal(inspectVisualManifest(f.report,f.candidate).cases,80);
  approveVisual(f.candidate,f.baseline,f.project);assert.throws(()=>readApprovedBaseline(f.baseline,{environment:current}),/environment mismatch/);
  assert.equal(visualAssetPath('/fonts/YekanBakhNoEn-VF.woff2'),null);assert.equal(visualAssetPath('/dist/collection/fonts/YekanBakhNoEn-VF.woff2'),null);
});
