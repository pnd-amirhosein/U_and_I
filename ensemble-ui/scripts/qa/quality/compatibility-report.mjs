import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {digest} from './quality-provenance.mjs';
import {validateQualityReport} from './quality-report.mjs';
import {engines,playwrightVersion} from '../browser-adapter.mjs';
import {profileIds} from '../consumers/consumer-plan.mjs';
import {inspectManualReview} from '../accessibility/a11y-report.mjs';
import {decodeReport} from '../browser/browser-matrix-report.mjs';

// Called only after the actual quality reviewer has revalidated current source,
// package bytes, every stage and the approved references. Do not infer broad
// support from declared peers or from historic, individually passing reports.
export function requireFullReview(q,review,version){
    assert.equal(q.sourceVersion,version,'Quality evidence is from another release');
    assert.equal(q.scope,'full','Full quality evidence required; core review is not compatibility acceptance');
    assert.equal(q.passed,true,'Quality run failed');
    assert.equal(q.fullMatrix,true);assert.equal(q.freshnessVerified,true);
    assert.equal(review?.action,'review');assert.equal(review.passed,true,'Quality evidence review failed');
    assert.equal(review.sourceVersion,version);assert.equal(review.scope,'full');
    assert.equal(review.stages,q.stages.length);assert.equal(review.cleanFullGate,q.cleanFullGate);
}
export function buildCompatibilityReport(q,review,dir,pkg){
    requireFullReview(q,review,pkg.version);validateQualityReport(q,dir);
    const stage=id=>{const s=q.stages.find(s=>s.id===id);assert.ok(s?.passed,`Missing passed stage: ${id}`);return s;};
    const read=id=>{const s=stage(id),b=readFileSync(join(dir,id+'.stdout.log'));assert.equal(digest(b),s.stdoutSha256,`${id} log changed`);return decodeReport(b);};
    const summary=id=>{const s=stage(id);assert.ok(s.summary&&typeof s.summary==='object',`Missing summary: ${id}`);return s.summary;};
    const behavior=read('behavior'),consumer=read('framework-matrix'),a11y=read('a11y'),visual=read('visual'),perf=read('browser-performance'),comparison=read('performance-compare');
    const manual=decodeReport(readFileSync(join(dir,'manual-review.json'))),manualResult=inspectManualReview(manual,pkg.version);
    assert.equal(digest(readFileSync(join(dir,'manual-review.json'))),q.references.manual,'Manual evidence changed');
    assert.equal(manualResult.passed,true);assert.deepEqual(manualResult,summary('manual-a11y'));
    for(const r of [behavior,consumer,a11y,visual,perf]){assert.equal(r.sourceVersion,pkg.version);assert.equal(r.passed,true);}
    for(const r of [behavior,a11y,visual,perf])assert.equal(r.artifactDigest,q.provenance.browserArtifactDigest,'Different compiled core');
    assert.equal(consumer.build.artifactDigest,q.provenance.browserArtifactDigest);assert.equal(consumer.fullMatrix,true);
    assert.equal(behavior.fullMatrix,true);assert.equal(behavior.playwrightVersion,playwrightVersion);assert.deepEqual(behavior.platform,q.platform);
    assert.deepEqual(behavior.results.map(r=>r.engine).sort(),[...engines].sort());
    const browsers=behavior.results.map(r=>({engine:r.engine,version:r.browser.slice(r.engine.length+1),launchMode:r.launchMode,registrationModes:['lazy','individual'],checks:Object.fromEntries(r.gates.map(g=>[g.kind,true]))}));
    const chromium=browsers.find(b=>b.engine==='chromium').version;
    assert.deepEqual(consumer.profiles.map(p=>p.profile),[...profileIds]);
    const profiles=consumer.profiles.map(p=>{assert.equal(p.packageDigest,q.provenance.package.digest,'Different published package');assert.equal(p.browserMatrix.browser,chromium,'Consumer Chromium version differs');return {id:p.profile,versions:p.resolvedDependencies,dependencyLockDigest:p.dependencyLockDigest,packageDigest:p.packageDigest,workflows:p.browserMatrix.rows.map(r=>({id:r.id,checks:r.checks.length,passed:r.passed}))};});
    for(const env of [{browser:a11y.browser,platform:a11y.platform},visual.environment]){assert.equal(env.browser,chromium,'Chromium version differs');assert.deepEqual(env.platform,q.platform,'Host platform differs');}
    assert.equal(perf.environment.browser,chromium,'Performance Chromium differs');assert.deepEqual({os:perf.environment.platform,arch:perf.environment.arch,release:perf.environment.release},q.platform,'Performance platform differs');
    assert.equal(perf.environment.node,q.node);assert.equal(comparison.passed,true);assert.equal(visual.baselineDigest,q.references.visual);
    const outstanding=[];if(!q.cleanFullGate)outstanding.push('Clean dependency installation and full validation must be demonstrated in one run before strict Phase 11 closure.');
    const manualGaps=manual.items.filter(i=>i.status==='not-run').map(i=>({id:i.id,status:i.status,reason:i.evidence}));
    return {schema:1,sourceVersion:pkg.version,passed:true,phase11Ready:q.cleanFullGate,productionReady:false,fullMatrix:true,cleanFullGate:q.cleanFullGate,freshnessVerified:q.freshnessVerified,method:'Read-only compatibility summary of a revalidated full quality run. Exact tested versions and representative contracts, not exhaustive peer, device, accessibility or production certification.',evidence:{directory:dir,sourceDigest:q.provenance.source.digest,packageDigest:q.provenance.package.digest,packageFiles:q.provenance.package.files,browserArtifactDigest:q.provenance.browserArtifactDigest,qualityStages:q.stages.length,node:q.node,npm:q.npm,platform:q.platform,playwrightVersion,cleanInstall:q.cleanInstall},declaredPeers:pkg.peerDependencies,browsers,profiles,coverage:{node:summary('node'),behavior:summary('behavior'),nativeUpgrade:summary('native-upgrade'),angularWrappers:summary('angular-wrappers'),angularForms:summary('angular-forms'),reactForms:summary('react-forms'),vueForms:summary('vue-forms'),packedConsumers:summary('framework-matrix'),accessibility:summary('a11y'),visual:summary('visual'),performance:summary('browser-performance'),packageBudgets:summary('package-budgets')},references:{visual:{version:visual.baselineSourceVersion,digest:q.references.visual},performance:{version:comparison.referenceVersion,digest:q.references.performance,regressions:comparison.regressions}},manualAccessibility:{complete:manualResult.complete,summary:manualResult.summary,items:manual.items.map(i=>({id:i.id,status:i.status})),gaps:manualGaps},outstanding,limitations:[
      'Tested browser engines are Playwright builds on the recorded host, not branded Safari, mobile devices or all OS/browser combinations.',
      'Declared peer ranges are not exhaustive tested support. Packed hydration covers representative React and Vue Input workflows; Angular JIT Forms is tested, Angular SSR/hydration is not.',
      'Visual and accessibility cases are representative Chromium profiles; human observations are not independently certified and do not establish WCAG conformance.',
      'Performance comparison is same-environment only; process counters do not establish leak freedom.',
      'Local unsigned evidence is not supply-chain attestation; hosted CI and production authorization are outside this compatibility report.',
      'Phase 12 production, licensing, security, distribution and release work remains outstanding.'
    ]};
}
