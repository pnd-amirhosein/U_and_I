import { inspectE2eReport } from '../qa/e2e/e2e-report.mjs';
import { inspectCompiledReport } from '../qa/integration/compiled-report.mjs';
// Phase 9 acceptance composition. Existing diagnostics remain individually usable.
import assert from 'node:assert/strict';
import { serverCases } from './ssr-contracts.mjs';
import { checkBudgets } from '../performance/check-budgets.mjs';

export const reviewStages = [
    ['pack:check', 'text'], ['audit:frameworks', 'audit'],
    ['test:browser:a11y', 'text'], ['test:browser:native', 'native'],
    ['test:browser:compiled', 'compiled'], ['test:browser:e2e', 'e2e'], ['test:browser:upgrade', 'upgrade'], ['test:angular:wrappers', 'angular-wrappers'],
    ['test:angular:forms', 'angular-forms'], ['test:react:forms', 'react'],
    ['test:vue:forms', 'vue'], ['test:ssr', 'ssr'],
    ['test:package:consumer', 'consumer'], ['audit:performance', 'performance'],
];
const expectedExports = 106;
const fieldTags = ['eui-input','eui-textarea','eui-dropdown','eui-auto-complete','eui-chips','eui-datepicker','eui-checkbox','eui-radio-group','eui-slider','eui-toggle','eui-color-picker'];
const nativeChecks = ['registration','primitive properties, slot and native attributes','controlled text, event propagation and methods','native form serialization and complex properties','popup methods, selection payload, reset and fieldset','datepicker, textarea, chips and calendar UI regressions'];
const upgradeChecks = ['server markup before definition','upgrade existing hosts and rendered values','interaction after upgrade and silent external write','client-only complex properties after definition'];
const formChecks = ['mount','controlled text, focus and exactly-once events','selection object, popup and nested event filtering','all eleven domain event boundaries, external writes and reset'];
const consumerChecks = ['tarball','independent installation','native NodeNext declarations','native bundler declarations','framework bundler consumer declarations'];
function same(actual, expected, label) {
    assert.ok(Array.isArray(actual), `${label}: missing inventory`);
    assert.deepEqual([...actual].sort(), [...expected].sort(), label);
}
function noIssues(item, count, label) {
    assert.equal(item?.count, count, `${label}: count`);
    assert.deepEqual(item?.issues, [], `${label}: issues`);
}
function servers(results, tags) {
    same(results?.map(r=>r.name),serverCases,'SSR cases');
    for (const result of results) {
        assert.equal(result.passed,true,`SSR ${result.name}`);
        assert.equal(typeof result.stderr,'string',`SSR ${result.name}: missing stderr`);
        assert.ok(!result.stderr.includes('MODULE_TYPELESS_PACKAGE_JSON'),`SSR ${result.name}: module-format warning`);
    }
    const evidence = results.find(r=>r.name==='individual-components').evidence;
    assert.equal(evidence?.components,tags.length,'SSR component count');
    assert.equal(evidence?.registrationCalls,tags.length*2,'SSR registration calls');
}
export function inspectStage(kind, report, {version,tags,policy,metadata,compiledPlan}) {
    assert.equal(report?.schema,1,`${kind}: schema`);
    assert.equal(report.sourceVersion,version,`${kind}: version`);
    if(kind==='audit') {
        assert.equal(report.core?.components,tags.length,'Source component count');
        assert.equal(report.exportTargets?.passed,true,'Export availability');
        assert.equal(report.exportTargets.count,expectedExports,'Export count');
        assert.equal(report.buildOutputs?.complete,true,'Build outputs');
        assert.deepEqual(report.unavailable,[],'Unavailable audit inputs');
        same(report.comparisons?.map(r=>r.kind),['angular','react','vue'],'Wrapper inventories');
        for(const entry of report.comparisons) noIssues(entry,tags.length,entry.kind);
        for(const path of ['src/components.d.ts','dist/types/components.d.ts']) noIssues(report.declarations?.[path],tags.length,path);
        noIssues(report.angularRegistration,tags.length,'Angular registration imports');
        same(report.forms?.angularTags,fieldTags,'Angular form tags');
        assert.ok(report.forms.reactEntry?.types&&report.forms.reactEntry?.import&&report.forms.vueEntry?.types&&report.forms.vueEntry?.import,'Missing Forms export');
        return {components:tags.length,wrappers:tags.length*3,exportTargets:expectedExports,fields:fieldTags.length};
    }
    if(kind==='performance') {
        const budgets=checkBudgets(report,policy,version);
        assert.ok(budgets.passed,`Performance budgets: ${budgets.failures.join('; ')}`);
        assert.equal(report.exportVerification.targets,expectedExports,'Performance export count');
        return {budgets,package:report.npmPack};
    }
    assert.equal(report.passed,true,`${kind}: diagnostic did not pass`);
    if(kind==='e2e')return inspectE2eReport(report,version,tags);
    if(kind==='compiled'){assert.ok(compiledPlan,'Missing compiled plan');return inspectCompiledReport(report,version,compiledPlan);}
    if(kind==='native'||kind==='upgrade') {
        same(report.tags,tags,`${kind}: component tags`);
        same(report.results?.map(r=>r.mode),['lazy','individual'],`${kind}: registration modes`);
        const expected=kind==='native'?nativeChecks:upgradeChecks;
        for(const result of report.results) {
            assert.equal(result.passed,true,`${kind}: ${result.mode}`);
            assert.deepEqual(result.browserErrors,[],`${kind}: browser errors`);
            same(result.checks?.map(c=>c.name),expected,`${kind}: completed checks`);
            assert.equal(result.checks.find(c=>c.name===expected[kind==='native'?0:1]).registered,tags.length,'Registered component count');
            if(kind==='native')assert.equal(result.checks.find(c=>c.name===nativeChecks[3]).entries,12,'Native form entries');
        }
        return {modes:2,checks:expected.length*2,components:tags.length};
    }
    if(kind==='react'||kind==='vue') {
        same(report.checks,[...formChecks,kind==='react'?'disabled fields and StrictMode teardown':'disabled fields and Vue scope teardown'],`${kind}: completed checks`);
        assert.equal(report.fields,fieldTags.length,`${kind}: field count`);
        assert.deepEqual(report.browserErrors,[],`${kind}: browser errors`);
        return {checks:report.checks.length,fields:report.fields};
    }
    if(kind==='ssr') {
        same(report.tags,tags,'SSR tags');servers(report.results,tags);
        return {cases:serverCases.length};
    }
    if(kind==='consumer') {
        const expected=metadata?[...consumerChecks,'metadata consumer contract']:consumerChecks;
        same(report.checks?.map(c=>c.name),expected,'Packed consumer checks');
        if(metadata){
            const actual=report.checks.find(c=>c.name==='metadata consumer contract');
            for(const [key,value] of Object.entries(metadata))assert.equal(actual[key],value,`Packed metadata ${key}`);
        }
        const pack=report.checks.find(c=>c.name==='tarball');
        assert.equal(pack.exportTargets,expectedExports,'Packed export count');
        assert.ok(Number.isSafeInteger(pack.files)&&pack.files>0&&Number.isSafeInteger(pack.bytes)&&pack.bytes>0,'Invalid tarball inventory');
        assert.equal(report.checks.find(c=>c.name==='independent installation').verifiedFiles,pack.files,'Packed file verification');
        servers(report.serverResults,tags);
        return {package:pack,serverCases:serverCases.length};
    }
    throw Error(`Unknown review stage: ${kind}`);
}
export function inspectProcess(kind, result, context) {
    const stage = {passed:false,exitCode:result.status??null,signal:result.signal??null};
    const stdout=result.stdout??'', stderr=result.stderr??'';
    if(stderr)stage.stderr=stderr.slice(-24000);
    if(kind==='text'||kind.startsWith('angular-'))stage.stdout=stdout.slice(-24000);
    else {
        try{stage.report=JSON.parse(stdout);}catch{stage.stdout=stdout.slice(-24000);}
    }
    try {
        if(result.error)throw result.error;
        assert.equal(result.status,0,'Diagnostic exit status');
        assert.ok(!result.signal,'Diagnostic terminated by signal');
        if(kind.startsWith('angular-')) {
            // Karma prints its total to stdout; reject an empty or truncated run.
            const expected=kind==='angular-wrappers'?4:7;
            const clean=stdout.replace(/\x1b\[[0-9;]*m/g,'');
            assert.match(clean,new RegExp(`TOTAL:\\s*${expected} SUCCESS\\b`),'Expected complete Karma success summary');
            stage.summary={cases:expected};
        }else if(kind!=='text')stage.summary=inspectStage(kind,stage.report,context);
        stage.passed=true;
    }catch(error){stage.error=error.message;}
    return stage;
}
export function reconcilePackage(stages) {
    const packed=stages.find(s=>s.command==='test:package:consumer')?.summary?.package;
    const inventory=stages.find(s=>s.command==='audit:performance')?.summary?.package;
    assert.ok(packed&&inventory,'Missing package evidence');
    assert.equal(packed.files,inventory.fileCount,'Tarball and performance inventory file counts differ');
    return {files:packed.files,tarballBytes:packed.bytes,dryRunTarballBytes:inventory.tarballBytes,exportTargets:packed.exportTargets};
}
