// A source-only readiness inventory. Never installs, publishes, refreshes baselines or grants clearance.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {platform,arch,release,cpus} from 'node:os';
import {inspectLicenses} from '../../validation/audit-licenses.mjs';
import {inspectDependencies} from '../../validation/audit-dependencies.mjs';
import {originalFingerprint} from './release-workspace.mjs';
import {releaseEnvironment} from './release-environment.mjs';
import {digest} from '../quality/quality-provenance.mjs';
import {qualityPlan} from '../quality/quality-plan.mjs';
import {readApprovedBaseline,visualFixtureDigest} from '../visual-report.mjs';
import {inspectPerformanceReport,performanceFixtureDigest} from '../performance-report.mjs';
import {inspectManualReview} from '../accessibility/a11y-report.mjs';
import {decodeReport} from '../browser/browser-matrix-report.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const safeUrl=value=>{const u=new URL(value);assert.ok(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash,'Expected credential-free HTTPS URL');return u;};
export function parseCandidateArgs(args){
    const o={cacheIndex:false};const seen=new Set();
    for(let i=0;i<args.length;i++){
        const a=args[i];assert.ok(!seen.has(a),`Duplicate option: ${a}`);seen.add(a);
        if(a==='--cache-index'){o.cacheIndex=true;continue;}
        const key={'--visual-baseline':'visualBaseline','--performance-reference':'performanceReference','--manual-review':'manualReview'}[a];
        assert.ok(key,`Unknown candidate option: ${a}`);const v=args[++i];assert.ok(v&&!v.startsWith('--'),`Missing ${a}`);o[key]=resolve(v);
    }return o;
}
// Mirrors npm/pacote's default npmjs registry-host substitution for an unscoped
// registry configuration. This is a URL diagnostic, not npm's complete resolver.
export function effectiveTarball(locked,registry,replaceHost){
    const url=safeUrl(locked),reg=safeUrl(registry);
    const match=replaceHost==='npmjs'||!replaceHost?'registry.npmjs.org':replaceHost;
    return match!=='never'&&(match==='always'||match===url.host)?new URL(url.pathname,reg).href:url.href;
}
export function lockOrigins(projects){
    return projects.map(p=>{const origins={};let invalid=0;for(const e of p.entries){try{const k=safeUrl(e.resolved).origin;origins[k]=(origins[k]??0)+1;}catch{invalid++;}}
        return {project:p.project,entries:p.entries.length,origins,invalid};});
}
export function cacheCoverage(entries,{registry,replaceHost,keys}){
    const rows=[];for(const e of entries){try{const url=effectiveTarball(e.resolved,registry,replaceHost);const indexed=keys.has(`make-fetch-happen:request-cache:${url}`)||keys.has(`pacote:tarball:${url}`);rows.push({path:e.path,name:e.name,version:e.version,expectedUrl:url,indexed,optional:e.optional===true});}catch{rows.push({path:e.path,name:e.name,version:e.version,expectedUrl:null,indexed:false,optional:e.optional===true});}}
    return {checkedEntries:rows.length,indexedEntries:rows.filter(r=>r.indexed).length,unindexedEntries:rows.filter(r=>!r.indexed).length,unindexedNonOptional:rows.filter(r=>!r.indexed&&!r.optional).length,angularPlatformBrowser:rows.filter(r=>r.name==='@angular/platform-browser'),unindexedExamples:rows.filter(r=>!r.indexed).slice(0,12),cacheCompletenessVerified:false,method:'Exact URL-key hints only. npm may use content-addressed SRI, scoped registries, metadata, alternate keys or platform-specific optional packages; index presence does not verify bytes or installation.'};
}
function npmText(npm,cwd,args){
    assert.ok(npm&&/[/\\]npm-cli\.js$/i.test(npm),'Run through npm');
    const r=spawnSync(process.execPath,[npm,...args],{cwd,encoding:'utf8',timeout:60000,maxBuffer:64*1024*1024,windowsHide:true,shell:false});
    assert.ok(!r.error&&!r.signal&&r.status===0,`Local npm ${args[0]} unavailable`);return r.stdout.trim();
}
export function inspectProducerCache(root,entries,npm,scan){
    const registry=npmText(npm,root,['config','get','registry']),replaceHost=npmText(npm,root,['config','get','replace-registry-host']);
    const origin=safeUrl(registry).origin;
    const report={status:'not-scanned',registryOrigin:origin,replaceRegistryHost:replaceHost,cacheCompletenessVerified:false,method:'Producer default registry only; scoped or project-specific settings may differ.'};
    if(scan){const output=npmText(npm,root,['cache','ls','--offline']);Object.assign(report,{status:'indexed',...cacheCoverage(entries,{registry,replaceHost,keys:new Set(output.split(/\r?\n/))})});}
    return report;
}
export function hostReferenceIssues(visual,performance,host){
    const issues=[];
    if(visual){if(visual.engine!=='chromium')issues.push('Full visual comparison requires a Chromium baseline');for(const k of ['os','arch','release'])if(visual.platform?.[k]!==host[k])issues.push(`Visual reference ${k} differs`);}
    if(performance){for(const [k,v] of Object.entries({platform:host.os,arch:host.arch,release:host.release,node:host.node,cpu:host.cpu}))if(performance[k]!==v)issues.push(`Performance reference ${k} differs`);}
    if(visual&&performance&&visual.browser!==performance.browser)issues.push('Visual and performance reference browser versions differ');
    return issues;
}
export function inspectReferences(o,version,host={os:platform(),arch:arch(),release:release(),node:process.version,cpu:cpus()[0]?.model}){
    const result={visual:{status:'missing'},performance:{status:'missing'},manual:{status:'missing'},issues:[]};let v,p;
    if(o.visualBaseline)try{const b=readApprovedBaseline(o.visualBaseline);v=b.report.environment;assert.equal(v.fonts?.profile,'hubot-only','Historical dual-font visual baseline; review a new Hubot-only capture');assert.equal(b.report.fixtureDigest,visualFixtureDigest(fileURLToPath(new URL('../../../',import.meta.url))),'Visual fixture changed; review a new reference');result.visual={status:'validated',sourceVersion:b.report.sourceVersion,sha256:b.digest,cases:b.report.rows.length};}catch(error){result.visual={status:'invalid',reason:error.message};}
    if(o.performanceReference)try{const b=readFileSync(o.performanceReference),r=decodeReport(b);const counts=inspectPerformanceReport(r);p=r.environment;assert.equal(r.fixtureDigest,performanceFixtureDigest(fileURLToPath(new URL('../../../',import.meta.url))),'Performance fixture changed; retain historical report and review a new measurement');result.performance={status:'validated',sourceVersion:r.sourceVersion,sha256:digest(b),...counts};}catch(error){result.performance={status:'invalid',reason:error.message};}
    if(o.manualReview)try{const b=readFileSync(o.manualReview),r=inspectManualReview(decodeReport(b),version);result.manual={status:r.passed&&r.complete?'validated':'incomplete',sha256:digest(b),...r};}catch(error){result.manual={status:'invalid',reason:error.message};}
    result.issues=hostReferenceIssues(v,p,host);return result;
}
export function readinessDecision(licenses,security,references,browsers){
    const blockers=[];
    if(!licenses.integrityPassed)blockers.push('Asset or notice integrity failed');
    if(!licenses.releaseReady||licenses.blockers.length)blockers.push('Licensing rights unresolved');
    if(!security.inventoryPassed)blockers.push('Dependency inventory integrity failed');
    if(security.findings.length)blockers.push('Static security reviews unresolved');
    // This command is offline and cannot accept earlier online evidence as current.
    blockers.push('Live security evidence and clean isolated candidate execution required');
    for(const k of ['visual','performance','manual'])if(references[k].status!=='validated')blockers.push(`${k} reference ${references[k].status}`);
    blockers.push(...references.issues);
    if(browsers.status!=='validated')blockers.push('Full browser executable preflight incomplete');
    blockers.push('Distribution authorization not granted');
    return {blockers,releaseReady:false,publicationAuthorized:false,candidateVerified:false};
}
export function inspectCandidate(repo,o={},npm=process.env.npm_execpath){
    const producer=join(repo,'ensemble-ui'),before=originalFingerprint(repo),licenses=inspectLicenses(producer),security=inspectDependencies(repo);
    assert.equal(licenses.sourceVersion,security.sourceVersion,'Source audit versions differ');
    const refs=inspectReferences(o,licenses.sourceVersion);let cache,browsers;
    try{cache=inspectProducerCache(producer,security.projects[0].entries,npm,!!o.cacheIndex);}catch(error){cache={status:'unavailable',reason:error.message,cacheCompletenessVerified:false};}
    try{const b=releaseEnvironment('full',npm);browsers={status:'validated',engines:b.browsers.playwright.engines.map(e=>({engine:e.engine,sha256:e.sha256})),browserLaunchVerified:false};}catch(error){browsers={status:'unavailable',reason:error.message,browserLaunchVerified:false};}
    assert.deepEqual(originalFingerprint(repo),before,'Source changed during candidate inventory');
    return {schema:1,sourceVersion:licenses.sourceVersion,passed:licenses.integrityPassed&&security.inventoryPassed,source:{files:before.files,digest:before.digest},...readinessDecision(licenses,security,refs,browsers),freshnessVerified:false,licenses:{integrityPassed:licenses.integrityPassed,blockers:licenses.blockers,issues:licenses.issues},security:{inventoryPassed:security.inventoryPassed,findings:security.findings,onlineRequested:false,lockOrigins:lockOrigins(security.projects)},cache,references:refs,browsers,fullStages:qualityPlan({scope:'full',install:true,online:true}).map(s=>s.id),method:'Read-only preparation inventory; no clean install, compilation, browser launch, live security audit, release artifact or publication.'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
    try{const r=inspectCandidate(resolve(root,'..'),parseCandidateArgs(process.argv.slice(2)));console.log(JSON.stringify(r,null,2));if(!r.passed)process.exitCode=1;}
    catch(e){console.error(e.message);process.exitCode=1;}
}
