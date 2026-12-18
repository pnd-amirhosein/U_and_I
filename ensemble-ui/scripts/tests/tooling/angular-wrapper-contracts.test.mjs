import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { inspectFrameworkOutputs } from '../../_shared/framework-outputs.mjs';
import { inspectAngularRegistrationBindings } from '../../_shared/framework-audit.mjs';
const pkg = { exports: {
  '.': { types:'./dist/index.d.ts', import:'./dist/index.js' },
  './loader':'./loader/index.js', './styles.css':'./dist/style.css',
  './metadata/manifest.json':'./dist/manifest.json', './theme':'./dist/theme.js',
  './react':{types:'./dist-react/components.d.ts',import:'./dist-react/components.js'},
  './react/forms':{types:'./dist-react/forms/react/index.d.ts',import:'./dist-react/forms/react/index.js'},
  './vue':{types:'./dist-vue/components.d.ts',import:'./dist-vue/components.js'},
  './vue/forms':{types:'./dist-vue/forms/vue/index.d.ts',import:'./dist-vue/forms/vue/index.js'},
  './angular':{types:'./dist-angular/index.d.ts',import:'./dist-angular/angular.mjs',default:'./dist-angular/angular.mjs'},
  './angular/forms':{types:'./dist-angular/forms/index.d.ts',import:'./dist-angular/forms.mjs',default:'./dist-angular/forms.mjs'},
}};
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(),'eui-framework-outputs-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  for(const entry of Object.values(pkg.exports)) for(const path of typeof entry==='string'?[entry]:Object.values(entry)) {
    await mkdir(dirname(join(root,path)),{recursive:true}); await writeFile(join(root,path),'fixture');
  }
  return root;
}
test('complete distribution counts unique physical targets, not repeated export conditions',async t=>{
  const root=await fixture(t); const result=inspectFrameworkOutputs(root,pkg);
  assert.equal(result.complete,true); assert.deepEqual(result.recoveryCommands,[]);
  assert.equal(result.groups.angular.expectedFiles,4); assert.equal(result.groups.angular.presentFiles,4);
});
test('partial React development build identifies missing Vue and Angular stages without a destructive core rebuild',async t=>{
  const root=await fixture(t); await rm(join(root,'dist-vue'),{recursive:true}); await rm(join(root,'dist-angular'),{recursive:true});
  const result=inspectFrameworkOutputs(root,pkg); assert.equal(result.complete,false);
  assert.deepEqual(result.missingStages,['vue','angular']); assert.deepEqual(result.recoveryCommands,['npm run build:vue','npm run build:angular']);
  assert.equal(result.groups.angular.missing.length,6); assert.equal(result.groups.vue.missing.length,4);
});
test('missing core output requires full build and directories cannot masquerade as files',async t=>{
  const root=await fixture(t); await rm(join(root,'dist/index.js')); await mkdir(join(root,'dist/index.js'));
  const result=inspectFrameworkOutputs(root,pkg); assert.equal(result.groups.core.passed,false);
  assert.deepEqual(result.recoveryCommands,['npm run build']);
});
test('invalid targets and missing exports remain visible in stage diagnostics',async t=>{
  const root=await fixture(t); const broken=structuredClone(pkg); broken.exports['./vue'].types='./../outside'; delete broken.exports['./angular/forms'];
  const result=inspectFrameworkOutputs(root,broken);
  assert.equal(result.groups.vue.missing[0].reason,'invalid target'); assert.equal(result.groups.angular.missing[0].reason,'missing export');
});
const wrapper=(statement,alias='defineInput')=>`${statement}\n@ProxyCmp({defineCustomElementFn:${alias},inputs:['value']}) @Component({selector:'eui-input',inputs:['value']}) export class EuiInput {}`;
test('Angular registration audit resolves the actual aliased native import',()=>{
  assert.deepEqual(inspectAngularRegistrationBindings(wrapper("import {defineCustomElement as defineInput} from '@ilecy/ensemble-ui/components/eui-input.js';")),{count:1,issues:[]});
});
test('Angular registration audit rejects wrong component path, wrong export, type-only and missing binding',()=>{
  for(const source of [
    wrapper("import {defineCustomElement as defineInput} from '@ilecy/ensemble-ui/components/eui-button.js';"),
    wrapper("import {other as defineInput} from '@ilecy/ensemble-ui/components/eui-input.js';"),
    wrapper("import type {defineCustomElement as defineInput} from '@ilecy/ensemble-ui/components/eui-input.js';"),
    wrapper("import {type defineCustomElement as defineInput} from '@ilecy/ensemble-ui/components/eui-input.js';"),
    wrapper('', 'notImported'),
  ]) assert.equal(inspectAngularRegistrationBindings(source).issues.length,1);
});
