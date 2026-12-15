import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,constants,lstatSync,realpathSync} from 'node:fs';
import {join,resolve,dirname,sep} from 'node:path';
import {engines,launchMode,playwrightVersion} from './browser-adapter.mjs';
import {visualCases,visualSettings,visualTolerance} from './visual-plan.mjs';
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const json=value=>JSON.stringify(value,null,2)+'\n';
export function parseVisualArgs(args){
  const usage='Usage: test:browser:visual -- capture <engine> <new-candidate-dir> | approve <candidate-dir> <new-baseline-dir> | compare <engine> <baseline-dir> <new-result-dir>';
  if(args[0]==='capture'&&args.length===3&&engines.includes(args[1]))return {action:'capture',engine:args[1],output:resolve(args[2])};
  if(args[0]==='compare'&&args.length===4&&engines.includes(args[1]))return {action:'compare',engine:args[1],baseline:resolve(args[2]),output:resolve(args[3])};
  if(args[0]==='approve'&&args.length===3)return {action:'approve',candidate:resolve(args[1]),output:resolve(args[2])};
  throw Error(usage);
}
// Do not permit a new result inside a previous candidate/baseline or the project
// build trees. All generated evidence is kept outside the project root.
export function createEvidenceDirectory(output,project,protectedDir){
  output=resolve(output);project=realpathSync(project);
  const target=join(realpathSync(dirname(output)),output.split(/[\\/]/).at(-1));
  const normalize=p=>process.platform==='win32'?p.toLowerCase():p;
  const within=(a,b)=>normalize(a)===normalize(b)||normalize(a).startsWith(normalize(b+sep));
  assert.ok(!within(target,project),'Visual evidence must be outside ensemble-ui');
  if(protectedDir)assert.ok(!within(target,realpathSync(protectedDir)),'Cannot write inside existing evidence');
  mkdirSync(target); // EEXIST is intentional. Never overwrite a baseline or report.
  return target;
}
export const screenshotName=id=>`${id}.png`;
export const manifestName='manifest.json';
export function readPng(file,width,height){
  assert.ok(lstatSync(file).isFile(),'Screenshot must be a regular file');const bytes=readFileSync(file);
  assert.ok(bytes.length>=33&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.readUInt32BE(8)===13&&bytes.toString('ascii',12,16)==='IHDR','Invalid PNG header');
  assert.equal(bytes.readUInt32BE(16),width,'PNG width');assert.equal(bytes.readUInt32BE(20),height,'PNG height');return bytes;
}
export function inspectMetrics(m,profile){
  assert.equal(m?.width,profile.width,'Comparison width');assert.equal(m.height,profile.height,'Comparison height');const pixels=profile.width*profile.height;
  assert.equal(m.pixels,pixels,'Comparison pixel count');assert.ok(Number.isInteger(m.changed)&&m.changed>=0&&m.changed<=pixels,'Changed pixel count');assert.equal(m.changedFraction,m.changed/pixels,'Changed pixel fraction');
  assert.ok(Number.isFinite(m.meanDelta)&&m.meanDelta>=0&&m.meanDelta<=255&&Number.isInteger(m.maxDelta)&&m.maxDelta>=0&&m.maxDelta<=255&&m.meanDelta<=m.maxDelta,'Pixel deltas');
  assert.equal(m.passed,m.changedFraction<=visualTolerance.maxChangedFraction&&m.meanDelta<=visualTolerance.maxMeanDelta,'Inconsistent comparison status');assert.equal(m.passed,true,'Visual comparison exceeds tolerance');
}
export function inspectVisualManifest(report,dir,{action=report?.action,environment,fixtureDigest,artifactDigest}={}){
  assert.equal(report?.schema,1,'Visual schema');assert.equal(report.action,action,'Visual action');assert.ok(['capture','compare'].includes(action),'Visual action');assert.equal(report.passed,true,'Incomplete or failed visual run');assert.equal(report.error,undefined,'Visual run error');assert.equal(report.cleanupError,undefined,'Visual cleanup error');
  assert.ok(typeof report.sourceVersion==='string'&&/^\d+\.\d+\.\d+$/.test(report.sourceVersion),'Source version');assert.equal(report.freshnessVerified,false,'Freshness scope');assert.ok(hex(report.artifactDigest)&&hex(report.fixtureDigest),'Visual digests');
  if(fixtureDigest)assert.equal(report.fixtureDigest,fixtureDigest,'Visual fixture changed; explicitly review a new baseline');if(artifactDigest)assert.equal(report.artifactDigest,artifactDigest,'Artifact mismatch');
  const env=report.environment;
  assert.ok(engines.includes(env?.engine)&&typeof env.browser==='string'&&env.browser.length>0,'Browser environment');assert.equal(env.launchMode,launchMode(env.engine),'Launch mode');assert.equal(env.playwrightVersion,playwrightVersion,'Playwright version');assert.deepEqual(env.settings,visualSettings,'Visual settings');assert.deepEqual(report.tolerance,visualTolerance,'Tolerance policy');
  assert.ok(['os','arch','release'].every(k=>typeof env.platform?.[k]==='string'&&env.platform[k]),'Host platform');const hubotOnly=env.fonts?.profile==='hubot-only';assert.ok(hex(env.fonts?.hubot)&&(hubotOnly?!Object.hasOwn(env.fonts,'yekan'):hex(env.fonts?.yekan)),'Font digests');
  if(environment)assert.deepEqual(env,environment,'Visual environment mismatch; use engine/OS/font-specific baselines');
  assert.ok(Array.isArray(report.rows)&&report.rows.length===visualCases.length,'Visual case count');
  for(const [i,c] of visualCases.entries()){
    const r=report.rows[i];assert.equal(r?.id,c.id,'Visual case order/identity');assert.equal(r.passed,true,`${c.id}: failed`);assert.equal(r.registered,39,'Registration count');assert.deepEqual(r.checks,c.scene.checks,'Visual geometry/state checks');assert.deepEqual(r.fonts,hubotOnly?['Hubot Sans']:['Hubot Sans','Yekan Bakh'],'Font readiness');assert.deepEqual(r.browserErrors,[],'Browser errors');assert.equal(r.error,undefined,'Case error');
    inspectMetrics(r.stability,c.profile);
    assert.equal(r.file,screenshotName(c.id),'Screenshot name');assert.ok(hex(r.sha256),'Screenshot digest');assert.equal(sha256(readPng(join(dir,r.file),c.profile.width,c.profile.height)),r.sha256,'Screenshot bytes changed');
    if(action==='compare'){assert.ok(hex(r.expectedSha256),'Expected screenshot digest');inspectMetrics(r.comparison,c.profile);}
  }
  if(action==='compare'){assert.ok(hex(report.baselineDigest)&&hex(report.baselineArtifactDigest),'Approved baseline identity');assert.ok(typeof report.baselineSourceVersion==='string'&&/^\d+\.\d+\.\d+$/.test(report.baselineSourceVersion),'Baseline version');assert.equal(report.sameArtifacts,report.artifactDigest===report.baselineArtifactDigest,'Same-artifact evidence');}
  const summary={cases:visualCases.length,profiles:new Set(visualCases.map(c=>c.profile.id)).size,modes:2,scenes:new Set(visualCases.map(c=>c.scene.id)).size,checks:visualCases.reduce((n,c)=>n+c.scene.checks.length,0),stable:visualCases.length,compared:action==='compare'?visualCases.length:0};
  return summary;
}
export function readApprovedBaseline(dir,options={}){
  const bytes=readFileSync(join(dir,manifestName));const approval=JSON.parse(readFileSync(join(dir,'approval.json'),'utf8'));
  assert.equal(approval.schema,1,'Approval schema');assert.equal(approval.manifestSha256,sha256(bytes),'Approved manifest changed');
  const report=JSON.parse(bytes);inspectVisualManifest(report,dir,{...options,action:'capture'});
  return {report,digest:approval.manifestSha256};
}
export function approveVisual(candidate,output,project){
  const bytes=readFileSync(join(candidate,manifestName));const report=JSON.parse(bytes);
  const summary=inspectVisualManifest(report,candidate,{action:'capture'});
  const target=createEvidenceDirectory(output,project,candidate);
  for(const r of report.rows)copyFileSync(join(candidate,r.file),join(target,r.file),constants.COPYFILE_EXCL);
  // Recheck copies before the final approval marker is created.
  inspectVisualManifest(report,target,{action:'capture'});
  writeFileSync(join(target,manifestName),bytes,{flag:'wx'});
  const approval={schema:1,manifestSha256:sha256(bytes),approvedAt:new Date().toISOString(),method:'Explicit maintainer approval after local visual review; does not itself assess aesthetic correctness.'};
  writeFileSync(join(target,'approval.json'),json(approval),{flag:'wx'});
  return {schema:1,action:'approve',passed:true,output:target,approval,summary};
}
const escapeHtml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function writeVisualGallery(dir,report){
  const rows=report.rows.map(r=>`<section><h2>${escapeHtml(r.id)} · ${r.passed?'PASS':'FAIL'}</h2><p>${escapeHtml(r.error??'')}</p><div>${r.file?`<figure><figcaption>Current</figcaption><a href="${escapeHtml(r.file)}"><img loading="lazy" src="${escapeHtml(r.file)}"></a></figure>`:''}${r.diffFile?`<figure><figcaption>Difference</figcaption><a href="${escapeHtml(r.diffFile)}"><img loading="lazy" src="${escapeHtml(r.diffFile)}"></a></figure>`:''}${r.expectedFile?`<figure><figcaption>Expected</figcaption><a href="${escapeHtml(r.expectedFile)}"><img loading="lazy" src="${escapeHtml(r.expectedFile)}"></a></figure>`:''}</div></section>`).join('\n');
  writeFileSync(join(dir,'index.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><title>EUI visual review</title><style>body{font:16px system-ui;margin:24px;color:#18202a;background:#edf1f5}section{background:white;padding:16px;margin-block:16px;border:1px solid #cbd5e1;border-radius:8px}section>div{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;max-width:100%}img{display:block;max-width:min(100%,520px);border:1px solid #cbd5e1}h2{font-size:16px}p{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>EUI visual ${escapeHtml(report.action)} · ${escapeHtml(report.sourceVersion)}</h1><p>${report.passed?'Complete checks passed; review images before approving.':'Failed/incomplete run. Do not approve.'}</p>${rows}</html>`,{flag:'wx'});
}

const fixturePaths=['scripts/test-visual-browser.mjs','scripts/qa/visual-fixture.mjs','scripts/qa/visual-plan.mjs','scripts/qa/visual-pixels.mjs','scripts/qa/visual-report.mjs','scripts/qa/visual-server.mjs','scripts/qa/browser-adapter.mjs','scripts/qa/deadline.mjs','scripts/framework/native-fixture.mjs'];
export const visualFixtureDigest=root=>sha256(JSON.stringify(fixturePaths.map(path=>[path,sha256(readFileSync(join(root,path)))])));
