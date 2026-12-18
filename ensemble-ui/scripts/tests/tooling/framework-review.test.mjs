import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { evaluateSource, root } from '../helpers/component-source.mjs';
import { inspectStage, inspectProcess, reconcilePackage, reviewStages } from '../../framework/review.mjs';
import { serverCases } from '../../framework/ssr-contracts.mjs';
const shared=evaluateSource(resolve(root,'packages/framework-forms/shared/field.ts'),id=>{throw Error(id);});
const angular=evaluateSource(resolve(root,'angular-build/forms/src/value-bridge.ts'),id=>{throw Error(id);});
const context={version:'0.0.88',tags:['eui-input','eui-checkbox'],policy:{}};
const base=()=>({schema:1,sourceVersion:context.version,passed:true});
const serverResults=()=>serverCases.map(name=>({name,passed:true,stderr:'',evidence:name==='individual-components'?{components:2,registrationCalls:4}:{}}));
const upgrade=()=>({...base(),tags:context.tags,results:['lazy','individual'].map(mode=>({mode,passed:true,browserErrors:[],checks:[{name:'server markup before definition'},{name:'upgrade existing hosts and rendered values',registered:2},{name:'interaction after upgrade and silent external write'},{name:'client-only complex properties after definition'}]}))});
const react=()=>({...base(),fields:11,browserErrors:[],checks:['mount','controlled text, focus and exactly-once events','selection object, popup and nested event filtering','all eleven domain event boundaries, external writes and reset','disabled fields and StrictMode teardown']});
const packed=()=>({...base(),checks:[{name:'tarball',files:697,bytes:3083366,exportTargets:106},{name:'independent installation',verifiedFiles:697},{name:'native NodeNext declarations'},{name:'native bundler declarations'},{name:'framework bundler consumer declarations'}],serverResults:serverResults()});
const audit=()=>({...base(),core:{components:2},exportTargets:{passed:true,count:106},buildOutputs:{complete:true},unavailable:[],comparisons:['angular','react','vue'].map(kind=>({kind,count:2,issues:[]})),declarations:Object.fromEntries(['src/components.d.ts','dist/types/components.d.ts'].map(p=>[p,{count:2,issues:[]} ])),angularRegistration:{count:2,issues:[]},forms:{angularTags:[...angular.formTags],reactEntry:{types:'x',import:'y'},vueEntry:{types:'x',import:'y'}}});
const ok=(stdout)=>({status:0,signal:null,stdout,stderr:''});
test('all eleven canonical domain values agree across the actual Angular and shared Forms sources',()=>{
    const values={'eui-input':'text','eui-textarea':'a\nb','eui-dropdown':{id:1},'eui-auto-complete':false,'eui-chips':[0,false], 'eui-datepicker':new Date(2024,1,29),'eui-checkbox':'partial','eui-radio-group':null,'eui-slider':.25,'eui-toggle':1,'eui-color-picker':'#AABBCC'};
    assert.deepEqual([...angular.formTags].sort(),Object.keys(values).sort());
    assert.deepEqual([...shared.fieldTags].sort(),Object.keys(values).sort());
    for(const [tag,value] of Object.entries(values)){
        assert.equal(shared.isFieldValue(tag,value),true,tag);
        assert.equal(shared.fieldValue(tag,value),value,tag);
        assert.deepEqual(angular.viewValue(tag,value),value,tag);
    }
    assert.notEqual(angular.viewValue('eui-chips',values['eui-chips']),values['eui-chips']);
    assert.notEqual(angular.viewValue('eui-datepicker',values['eui-datepicker']),values['eui-datepicker']);
    assert.equal(angular.viewValue('eui-color-picker','#abc'),'#AABBCC');
    assert.equal(shared.isFieldValue('eui-color-picker','#abc'),false);
});
test('framework audit requires complete compiled outputs, declarations and all three wrapper inventories',()=>{
    assert.equal(inspectStage('audit',audit(),context).exportTargets,106);
    for(const mutate of [r=>r.exportTargets.count=102,r=>r.comparisons.pop(),r=>r.unavailable.push('missing'),r=>r.declarations['src/components.d.ts'].issues.push('missing'),r=>r.forms.angularTags.pop()]){
        const report=audit();mutate(report);assert.throws(()=>inspectStage('audit',report,context));
    }
});
test('upgrade review rejects stale, incomplete and duplicate registration evidence',()=>{
    assert.equal(inspectStage('upgrade',upgrade(),context).checks,8);
    for(const mutate of [r=>r.sourceVersion='0.0.87',r=>r.results.pop(),r=>r.results[1].mode='lazy',r=>r.results[0].checks.pop(),r=>r.results[0].checks[1].registered=1,r=>r.results[0].browserErrors.push('error')]){
        const report=upgrade();mutate(report);assert.throws(()=>inspectStage('upgrade',report,context));
    }
});
test('React and Vue review rejects incomplete field checks or browser errors',()=>{
    assert.equal(inspectStage('react',react(),context).fields,11);
    const vue=react();vue.checks[4]='disabled fields and Vue scope teardown';assert.equal(inspectStage('vue',vue,context).checks,5);
    for(const mutate of [r=>r.fields=10,r=>r.checks.pop(),r=>r.browserErrors.push('403'),r=>r.passed=false]){const r=react();mutate(r);assert.throws(()=>inspectStage('react',r,context));}
});
test('SSR review requires all named cases, registration evidence and no module-format warning',()=>{
    const report={...base(),tags:context.tags,results:serverResults()};assert.equal(inspectStage('ssr',report,context).cases,12);
    for(const mutate of [r=>r.results.pop(),r=>r.results[1].passed=false,r=>r.results[1].stderr='MODULE_TYPELESS_PACKAGE_JSON',r=>r.results[4].evidence.registrationCalls=2]){
        const r={...base(),tags:context.tags,results:serverResults()};mutate(r);assert.throws(()=>inspectStage('ssr',r,context));
    }
});
test('packed consumer review requires complete file verification, all typing checks and server probes',()=>{
    assert.equal(inspectStage('consumer',packed(),context).package.files,697);
    for(const mutate of [r=>r.checks.pop(),r=>r.checks[1].verifiedFiles=696,r=>r.checks[0].exportTargets=102,r=>r.serverResults.pop()]){const r=packed();mutate(r);assert.throws(()=>inspectStage('consumer',r,context));}
});
test('process inspection rejects failure status, invalid JSON, and incomplete Angular totals',()=>{
    assert.equal(inspectProcess('react',ok(JSON.stringify(react())),context).passed,true);
    assert.equal(inspectProcess('react',{...ok(JSON.stringify(react())),status:1},context).passed,false);
    assert.equal(inspectProcess('react',ok('not json'),context).passed,false);
    assert.equal(inspectProcess('angular-wrappers',ok('TOTAL: 4 SUCCESS'),context).passed,true);
    assert.equal(inspectProcess('angular-wrappers',ok('TOTAL: 3 SUCCESS'),context).passed,false);
    assert.equal(inspectProcess('angular-wrappers',ok('TOTAL: 5 SUCCESS'),context).passed,false);
    assert.equal(inspectProcess('angular-forms',ok('TOTAL: 7 SUCCESS'),context).passed,true);
    assert.equal(inspectProcess('angular-forms',ok('TOTAL: 6 SUCCESS'),context).passed,false);
    assert.equal(inspectProcess('angular-wrappers',ok(''),context).passed,false);
    assert.equal(inspectProcess('text',{...ok(''),error:new Error('spawn failed')},context).passed,false);
});
test('package inventory reconciliation rejects missing and contradictory counts',()=>{
    const stages=[{command:'test:package:consumer',summary:{package:{files:697,bytes:3083366,exportTargets:106}}},{command:'audit:performance',summary:{package:{fileCount:697,tarballBytes:3083367}}}];
    assert.equal(reconcilePackage(stages).files,697);
    stages[1].summary.package.fileCount=696;assert.throws(()=>reconcilePackage(stages));assert.throws(()=>reconcilePackage([]));
});
test('review runs fourteen existing commands; build and synchronization remain explicit',()=>{
    const pkg=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));
    assert.equal(reviewStages.length,14);assert.equal(new Set(reviewStages.map(([name])=>name)).size,14);
    assert.ok(reviewStages.every(([name])=>pkg.scripts[name]&&!/^(build|sync|dev):/.test(name)));
    assert.ok(!pkg.scripts.build.includes('test:frameworks'));
});
test('native review requires all groups and twelve serialized entries in each mode',()=>{
    const names=['registration','primitive properties, slot and native attributes','controlled text, event propagation and methods','native form serialization and complex properties','popup methods, selection payload, reset and fieldset','datepicker, textarea, chips and calendar UI regressions'];
    const r={...base(),tags:context.tags,results:['lazy','individual'].map(mode=>({mode,passed:true,browserErrors:[],checks:names.map((name,i)=>({name,...(i===0?{registered:2}:i===3?{entries:12}:{})}))}))};
    assert.equal(inspectStage('native',r,context).checks,12);
    r.results[1].checks[3].entries=11;assert.throws(()=>inspectStage('native',r,context),/Native form entries/);
});
test('review applies unchanged performance policy plus the complete Phase 9 export count',()=>{
    const policy=JSON.parse(readFileSync(resolve(root,'scripts/performance/budgets.json'),'utf8'));
    const old=JSON.parse(readFileSync(resolve(root,'scripts/performance/baselines/local-v0.0.77-summary.json'),'utf8'));
    // Synthetic complete-shaped inventory using measured font and icon evidence;
    // this is a fixture, not a current release measurement.
    const files=[...old.iconChunkEvidence.map(({groups,...file})=>({...file,kind:'javascript'})),...old.fontFiles.filter(f=>policy.fontPaths.includes(f.path))];
    const total={files:files.length,...Object.fromEntries(['raw','gzip','brotli'].map(k=>[k,files.reduce((n,f)=>n+f[k],0)]))};
    const r={...base(),files,total,iconChunkEvidence:old.iconChunkEvidence,icons:old.icons,exportVerification:{passed:true,targets:106},missingExports:[],npmPack:{fileCount:files.length,unpackedBytes:total.raw,tarballBytes:old.npmPack.tarballBytes}};
    assert.equal(inspectStage('performance',r,{...context,policy}).budgets.passed,true);
    r.exportVerification.targets=102;assert.throws(()=>inspectStage('performance',r,{...context,policy}),/Performance export count/);
    r.exportVerification.targets=106;r.npmPack.tarballBytes=policy.package.tarballBytes+1;assert.throws(()=>inspectStage('performance',r,{...context,policy}),/Performance budgets/);
});
test('current framework review requires the installed metadata contract and exact expected counts',()=>{
    const metadata={components:2,properties:5,typeCatalogEntries:3,recipes:2};
    const ctx={...context,metadata};const r=packed();
    assert.throws(()=>inspectStage('consumer',r,ctx),/Packed consumer checks/);
    r.checks.push({name:'metadata consumer contract',...metadata});
    assert.equal(inspectStage('consumer',r,ctx).package.files,697);
    r.checks.at(-1).properties=4;assert.throws(()=>inspectStage('consumer',r,ctx),/Packed metadata properties/);
});
