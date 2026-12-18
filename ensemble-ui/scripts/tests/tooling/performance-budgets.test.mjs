import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkBudgets, parseBudgetReport } from '../../performance/check-budgets.mjs';
import { kindOf } from '../../performance/inventory.mjs';
import { resourceScenarios } from '../../performance/resource-fixture.mjs';
const policy=JSON.parse(readFileSync(new URL('../../performance/budgets.json',import.meta.url),'utf8'));
const baseline=JSON.parse(readFileSync(new URL('../../performance/baselines/local-v0.0.77-summary.json',import.meta.url),'utf8'));
// Small coherent report based on measured chunk and font evidence, with a
// synthetic package inventory. The full local report is verified separately.
function fixture(){
    const files=[...baseline.iconChunkEvidence.map(({groups,...f})=>({...f,kind:kindOf(f.path)})),...baseline.fontFiles.filter(f=>policy.fontPaths.includes(f.path))];
    const r={schema:1,sourceVersion:'0.0.79',files,iconChunkEvidence:structuredClone(baseline.iconChunkEvidence),icons:structuredClone(baseline.icons),exportVerification:{passed:true,targets:102},missingExports:[],npmPack:{tarballBytes:baseline.npmPack.tarballBytes}};
    return reconcile(r);
}
function reconcile(r){
    r.total={files:r.files.length,...Object.fromEntries(['raw','gzip','brotli'].map(k=>[k,r.files.reduce((n,f)=>n+f[k],0)]))};
    r.npmPack.fileCount=r.total.files;r.npmPack.unpackedBytes=r.total.raw;return r;
}
const verify=r=>checkBudgets(r,policy,'0.0.79');
const failed=(r,name)=>assert.ok(verify(r).failures.some(f=>f.includes(name)),name);
test('budget accepts separated measured icon chunks and canonical font inventory, not freshness claims',()=>{
    const r=fixture();r.freshnessVerified=true;
    const result=verify(r);assert.equal(result.passed,true);assert.equal(result.freshnessVerified,false);assert.equal(result.checks.length,98);
    for(const k of ['raw','gzip','brotli'])assert.ok(baseline.total[k]<=policy.package[k]);
    assert.ok(baseline.npmPack.tarballBytes<=policy.package.tarballBytes);
});
test('package byte limits fail on growth, with exact boundary accepted',()=>{
    const r=fixture();r.npmPack.tarballBytes=policy.package.tarballBytes;assert.ok(verify(r).passed);
    r.npmPack.tarballBytes++;failed(r,'npm tarball bytes');
    r.files.push({path:'dist/extra.js',kind:'javascript',raw:15000000,gzip:3700000,brotli:3500000});reconcile(r);
    for(const k of ['raw','gzip','brotli'])failed(r,`package ${k} bytes`);
});
test('missing exports, stale version and inconsistent totals fail',()=>{
    const r=fixture();r.sourceVersion='0.0.77';r.exportVerification={passed:false,targets:101};r.missingExports=[{key:'test'}];r.total.raw++;
    for(const name of ['source version','export verification','export targets','inventory raw reconciliation'])failed(r,name);
    r.npmPack.fileCount--;r.npmPack.unpackedBytes++;failed(r,'inventory file count');failed(r,'unpacked byte count');
});
test('canonical fonts are required, duplicates and over-budget bytes fail',()=>{
    const r=fixture();const font=r.files.find(f=>f.kind==='font');r.files.push({...font,path:'dist/collection/fonts/duplicate.woff2'});reconcile(r);
    failed(r,'published font paths');failed(r,'published font bytes');
    r.files=r.files.filter(f=>f!==font);reconcile(r);failed(r,'published font paths');
});
test('monolithic icon chunks, missing output families and missing source icons fail',()=>{
    const r=fixture();r.icons.architecture='monolithic';r.icons.svgCount=policy.icons.minimumEntries-1;r.icons.registryEntries=100;r.icons.eagerSource.raw=64001;
    const chunk=r.iconChunkEvidence.find(c=>c.path.startsWith('dist/esm/')&&c.groups[0]==='essential');chunk.groups.push('micro');
    r.iconChunkEvidence=r.iconChunkEvidence.filter(c=>!(c.path.startsWith('dist/cjs/')&&c.groups[0]==='solid'));
    for(const name of ['split icon architecture','icon count','registry completeness','eager icon source','separated icon groups','dist/cjs/ solid chunk','dist/esm/ micro chunk'])failed(r,name);
});
test('essential raw/gzip and deferred raw limits detect individual oversized chunks',()=>{
    const r=fixture();for(const [group,raw,gzip] of [['essential',110001,24001],['solid',420001,100000]]){
        const c=r.iconChunkEvidence.find(c=>c.path.startsWith('dist/esm/')&&c.groups[0]===group);const f=r.files.find(f=>f.path===c.path);Object.assign(c,{raw,gzip});Object.assign(f,{raw,gzip});
    }reconcile(r);for(const name of ['essential raw','essential gzip','deferred raw'])failed(r,name);
});
test('malformed report, duplicate files, inconsistent marker evidence and invalid byte counts are rejected',()=>{
    assert.throws(()=>verify(baseline),/complete schema-1/);
    for(const mutate of [r=>r.files.push(r.files[0]),r=>r.files[0].raw=-1,r=>r.iconChunkEvidence[0].raw++,r=>r.iconChunkEvidence.push(r.iconChunkEvidence[0]),r=>delete r.iconChunkEvidence]){
        const r=fixture();mutate(r);assert.throws(()=>verify(r));
    }
});
test('budget report parser handles UTF-8 and PowerShell UTF-16LE BOM',()=>{
    const json=JSON.stringify(fixture());for(const bytes of [Buffer.from(json),Buffer.from('\uFEFF'+json),Buffer.from('\uFEFF'+json,'utf16le')])assert.equal(verify(parseBudgetReport(bytes)).passed,true);
    assert.throws(()=>parseBudgetReport(Buffer.from('not JSON')));
});
test('all six resource fixture selectors match the actual component class producers',()=>{
    assert.equal(resourceScenarios.length,6);assert.equal(new Set(resourceScenarios.map(s=>s.popup)).size,6);
    const sources={dropdown:'dropdown',autocomplete:'autocomplete','chips-suggestions':'chips','chips-menu':'chips',datepicker:'datepicker','color-picker':'color-picker'};
    for(const s of resourceScenarios){
        const folder=sources[s.name];assert.ok(folder,s.name);
        const source=readFileSync(new URL(`../../../src/components/${folder}/${folder}.tsx`,import.meta.url),'utf8');
        assert.ok(new RegExp(`tag:\\s*['"]${s.tag}['"]`).test(source),`${s.name} tag`);
        // Extract exact tokens from the className assignment, classList.add or JSX class literal.
        const classes=[...source.matchAll(/(?:\.className\s*=|class=)\s*(['"])(.*?)\1|\.classList\.add\(([^)]*)\)/g)].flatMap(m=>m[2]?.split(/\s+/)??[...m[3].matchAll(/['"]([^'"]+)['"]/g)].map(x=>x[1]));
        assert.ok(classes.includes(s.popup.slice(1)),`${s.name}: ${s.popup} absent from class producers`);
    }
});
