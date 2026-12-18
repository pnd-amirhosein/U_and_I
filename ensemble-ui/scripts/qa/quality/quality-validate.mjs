import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {platform,arch,release} from 'node:os';
import {registeredFiles,inspectInventory} from '../core/inventory.mjs';
import {sourceComponents} from '../../metadata/audit.mjs';
import {readCatalog} from '../../metadata/catalog.mjs';
import {readRecipes} from '../../metadata/example-reference.mjs';
import {makeCompiledPlan} from '../integration/compiled-plan.mjs';
import {inspectStage,inspectProcess} from '../../framework/review.mjs';
import {inspectMatrix,decodeReport} from '../browser/browser-matrix-report.mjs';
import {inspectConsumerMatrix} from '../consumers/consumer-report.mjs';
import {profileIds} from '../consumers/consumer-plan.mjs';
import {engines} from '../browser-adapter.mjs';
import {inspectA11yReport,inspectManualReview} from '../accessibility/a11y-report.mjs';
import {inspectVisualManifest,readApprovedBaseline} from '../visual-report.mjs';
import {inspectPerformanceReport,comparePerformanceReports} from '../performance-report.mjs';
import {checkBudgets} from '../../performance/check-budgets.mjs';
import {strictNode,successfulJson} from './quality-report.mjs';
import {digest} from './quality-provenance.mjs';
const read=p=>decodeReport(readFileSync(p));
export function context(root,build,pack){
    const pkg=read(join(root,'package.json')),lock=read(join(root,'package-lock.json'));
    const manifest=read(join(root,'dist/metadata/manifest.json'));
    const source=sourceComponents(root),tags=source.map(c=>c.tag).sort(),catalog=readCatalog(root,tags);
    const metadata={components:Object.keys(manifest.components).length,properties:Object.values(manifest.components).reduce((n,c)=>n+c.props.length,0),typeCatalogEntries:Object.keys(manifest.typeCatalog).length,recipes:Object.keys(manifest.interactive).length};
    return {root,version:pkg.version,pkg,lock,tags,metadata,build,pack,compiledPlan:makeCompiledPlan(source,catalog,readRecipes(root,catalog,source)),policy:read(join(root,'scripts/performance/budgets.json')),platform:{os:platform(),arch:arch(),release:release()}};
}
export function verifyStage(stage,stdout,c,dir,refs){
    const kind=stage.kind;
    if(kind==='text'||kind==='install')return null;
    if(kind.startsWith('angular-')){const r=inspectProcess(kind,{stdout,status:0,signal:null},c);assert.equal(r.passed,true,r.error);return r.summary;}
    const r=JSON.parse(stdout);const sameBuild=()=>assert.equal(r.artifactDigest,c.build.artifactDigest,'Core artifact mismatch');
    if(kind==='inventory'){assert.deepEqual(r,inspectInventory(c.root),'QA inventory mismatch');assert.equal(r.passed,true);return r.totals;}
    if(kind==='node')return strictNode(r,c.version,Object.fromEntries(['tooling','unit'].map(s=>[s,registeredFiles(c.pkg,s)])));
    if(kind==='build'){assert.deepEqual(r,c.build,'Build guard mismatch');assert.equal(r.passed,true);return {artifactDigest:r.artifactDigest,artifactFiles:r.artifactFiles};}
    if(['audit','upgrade','react','vue','performance'].includes(kind))return inspectStage(kind,r,c);
    if(kind==='budgets'){const expected=checkBudgets(read(join(dir,'package-performance.stdout.log')),c.policy,c.version);assert.deepEqual(r,expected);assert.equal(r.passed,true);return {checks:r.checks.length};}
    if(kind==='manual'){const expected=inspectManualReview(read(join(dir,'manual-review.json')),c.version);assert.deepEqual(r,expected);assert.equal(r.passed,true);return r;}
    if(kind==='performance-compare'){const expected=comparePerformanceReports(read(join(dir,'performance-reference.json')),read(join(dir,'browser-performance.stdout.log')));assert.deepEqual(r,expected);assert.equal(r.passed,true,'Performance regression');return r;}
    successfulJson(r,c.version);
    if(kind==='matrix'){sameBuild();const s=inspectMatrix(r,c,c.build,[...engines],c.platform);assert.deepEqual(r.summary,s);return s;}
    if(kind==='consumer-matrix'){
        assert.equal(r.fullMatrix,true);assert.equal(r.sameArtifacts,true);assert.deepEqual(r.build,c.build);assert.equal(r.offline,!refs.online);
        const s=inspectConsumerMatrix(r.profiles,[...profileIds],c.lock,c);assert.deepEqual(r.summary,s);assert.ok(r.profiles.every(p=>p.packageDigest===c.pack.digest),'Packed consumer did not test the current published bytes');return s;
    }
    if(kind==='a11y'){sameBuild();const s=inspectA11yReport(r,c.version,c.build.artifactDigest);assert.deepEqual(r.summary,s);return s;}
    if(kind==='browser-performance'){sameBuild();const s=inspectPerformanceReport(r);assert.deepEqual(r.summary,s);return s;}
    if(kind==='visual'){
        sameBuild();const output=join(dir,'visual');assert.deepEqual(r,read(join(output,'manifest.json')),'Visual manifest and stdout differ');
        const baseline=readApprovedBaseline(refs.visualPath,{environment:r.environment,fixtureDigest:r.fixtureDigest});assert.equal(baseline.digest,refs.visual);assert.equal(r.baselineDigest,baseline.digest);
        const s=inspectVisualManifest(r,output,{action:'compare',artifactDigest:c.build.artifactDigest});assert.deepEqual(r.summary,s);
        assert.ok(r.rows.every((row,i)=>row.expectedSha256===baseline.report.rows[i].sha256),'Comparison reference screenshot mismatch');return s;
    }
    throw Error(`Unrecognized stage: ${kind}`);
}
export function validateReferences(refs,dir,version){
    const b=readApprovedBaseline(refs.visualPath);assert.equal(b.digest,refs.visual,'Approved visual baseline changed');
    const p=readFileSync(join(dir,'performance-reference.json')),m=readFileSync(join(dir,'manual-review.json'));
    assert.equal(digest(p),refs.performance);assert.equal(digest(m),refs.manual);
    inspectPerformanceReport(decodeReport(p));assert.equal(inspectManualReview(decodeReport(m),version).passed,true,'Manual accessibility review incomplete or failed');
}
