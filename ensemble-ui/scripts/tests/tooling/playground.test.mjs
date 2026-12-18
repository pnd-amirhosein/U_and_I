import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { root } from '../helpers/component-source.mjs';
import { sourceComponents, auditDocumentation } from '../../metadata/audit.mjs';
import { buildPlayground, comparePlayground } from '../../playground/catalog.mjs';
import { allowedFile, createPlaygroundServer } from '../../playground/server.mjs';
import { scalarDefault, parseEdit, expressionFor, editExpression, toEditable, fromShape, cloneValue, textNodes, atPath, validateSlotText, validTokenValue, controlDescriptors } from '../../playground/policy.mjs';
import { renderRecipe } from '../../metadata/example-renderer.mjs';
const ts=createRequire(import.meta.url)('typescript');
const manifest=JSON.parse(readFileSync(join(root,'dist/metadata/manifest.json'),'utf8'));
const source=sourceComponents(root),built=buildPlayground(root,source,manifest);
const {recipes,controls,factories}=await import(`data:text/javascript;base64,${Buffer.from(built.module).toString('base64')}`);
const d=(tag,name)=>controls[tag].find(x=>x.name===name);
test('all primary recipes are backed by metadata controls and no supporting preview',()=>{
  assert.equal(built.primary,30);assert.equal(built.supporting,9);assert.equal(built.controls,128);assert.equal(Object.keys(factories).length,30);
  for(const tag of Object.keys(recipes)){assert.ok(controls[tag].length);assert.equal(manifest.components[tag].discovery.role,'primary');assert.ok(controls[tag].every(x=>manifest.components[tag].props.some(p=>p.name===x.name)));}
  assert.throws(()=>controlDescriptors('eui-year',manifest.components['eui-year']),/Missing playground policy/);
});
test('catalog and metadata reject stale examples and missing editable properties',()=>{
  const m=structuredClone(manifest);m.components['eui-button'].examples[0].code+=' stale';assert.equal(comparePlayground(root,source,m).passed,false);
  const n=structuredClone(manifest);n.components['eui-button'].props=n.components['eui-button'].props.filter(p=>p.name!=='size');assert.equal(comparePlayground(root,source,n).passed,false);
  assert.equal(auditDocumentation(root).playgroundReference.passed,true);
});
test('compiled factories preserve fresh Dates, nested data and async callbacks',async()=>{
  const a=factories['eui-calendar'](),b=factories['eui-calendar']();assert.ok(a.props.selectedDate instanceof Date);assert.ok(a.props.calendarEvents[0].startDate instanceof Date);assert.notEqual(a.props.calendarEvents,b.props.calendarEvents);
  const f=factories['eui-auto-complete']().props.fetchSuggestions;assert.deepEqual(await f('ber'),[{name:'Berlin'}]);
  const c=cloneValue(a);c.props.calendarEvents[0].startDate.setFullYear(2030);assert.notEqual(+c.props.calendarEvents[0].startDate,+a.props.calendarEvents[0].startDate);assert.equal(cloneValue(f),f);
});
test('literal scalar controls derive defaults and reject invalid choices',()=>{
  assert.equal(scalarDefault(d('eui-button','disabled')),false);assert.equal(scalarDefault(d('eui-button','mode')),'normal');assert.equal(scalarDefault({defaultExpression:'new Date()'}),undefined);
  assert.equal(parseEdit('eui-button',d('eui-button','variant'),'danger'),'danger');assert.throws(()=>parseEdit('eui-button',d('eui-button','variant'),'invalid'),/Unknown option/);
  assert.throws(()=>parseEdit('eui-button',d('eui-button','disabled'),'false'),/boolean/);
});
test('numeric values preserve ratio, index, range and page boundaries',()=>{
  assert.equal(parseEdit('eui-slider',d('eui-slider','defaultValue'),'0.75'),.75);
  for(const raw of ['','Infinity','NaN','75'])assert.throws(()=>parseEdit('eui-slider',d('eui-slider','defaultValue'),raw),/number|ratio/);
  assert.throws(()=>parseEdit('eui-paginator',d('eui-paginator','defaultValue'),'0',null,{totalPages:12}),/one-based/);
  assert.throws(()=>parseEdit('eui-stepper',d('eui-stepper','defaultValue'),'3',null,{steps:['one','two']}),/zero-based/);
  assert.throws(()=>parseEdit('eui-knob',d('eui-knob','max'),'0',null,{min:0,max:100}),/Minimum/);
});
test('date editing uses local date objects, rejects rollover and handles clearing',()=>{
  const control=d('eui-datepicker','defaultSelection'),date=parseEdit('eui-datepicker',control,'2028-02-29');assert.equal(date.getDate(),29);assert.equal(date.getMonth(),1);assert.equal(parseEdit('eui-datepicker',control,''),null);
  assert.throws(()=>parseEdit('eui-datepicker',control,'2027-02-29'),/Invalid date/);
  assert.match(editExpression('eui-calendar','calendarViewMode','week'),/as Components.EuiCalendar/);
});
test('JSON edits are shape-bound, bounded and reconstruct calendar dates',()=>{
  const sample=factories['eui-calendar']().props.calendarEvents;const decoded=fromShape(toEditable(sample),sample);assert.equal(+decoded[0].startDate,+sample[0].startDate);
  const ctrl=d('eui-breadcrumb','data'),seed=factories['eui-breadcrumb']().props.data;assert.deepEqual(parseEdit('eui-breadcrumb',ctrl,'[{"id":3,"title":"Project"}]',seed),[{id:3,title:'Project'}]);
  for(const invalid of ['alert(1)','[{"id":3,"title":"P","__proto__":{}}]','[{"id":"3","title":"P"}]'])assert.throws(()=>parseEdit('eui-breadcrumb',ctrl,invalid,seed));
  assert.throws(()=>fromShape(Array(21).fill(seed[0]),seed),/20/);
});
test('edits update all four snippets without executing user code',()=>{
  const r=structuredClone(recipes['eui-button']);r.node.props.variant=expressionFor('danger');r.node.text=validateSlotText('Save <now> & close');
  for(const f of ['native','react','angular','vue']){const code=renderRecipe(r,f);assert.match(code,/"danger"/);assert.match(code,/Save/);const script=f==='vue'?code.slice(code.indexOf('>')+1,code.indexOf('</script>')):code;assert.equal(ts.createSourceFile(f==='react'?'example.tsx':'example.ts',script,ts.ScriptTarget.Latest,true).parseDiagnostics.length,0);}
  assert.match(expressionFor('</script>'),/\\u003c/);assert.throws(()=>validateSlotText('{{danger}}'),/template/);assert.throws(()=>validateSlotText('`'),/template/);
});
test('nested text targets preserve named slot and composition identity',()=>{
  const r=structuredClone(recipes['eui-dialogue']);const slots=textNodes(r.node);assert.deepEqual(slots.map(x=>x.slot),['body','footer']);assert.deepEqual(textNodes(recipes['eui-side-nav'].node).map(x=>x.slot),['top']);atPath(r.node,slots[1].path).text='Updated';assert.match(renderRecipe(r,'vue'),/slot="footer">Updated/);
});
test('theme edits only allow simple color and length values',()=>{
  for(const value of ['#fff','#12345678','12px','1.2rem','0'])assert.equal(validTokenValue(value),true);
  for(const value of ['#12345','url(https://example.com)','red; color:blue','1px !important',''])assert.equal(validTokenValue(value),false);
});
test('server serves only local allowlisted browser assets, no private project files',async t=>{
  assert.equal(allowedFile('/package.json'),null);assert.equal(allowedFile('/dist/metadata/manifest.json'),null);assert.equal(allowedFile('/dist/esm/../package.json'),null);assert.equal(allowedFile('/playground/app.mjs'),'scripts/playground/app.mjs');
  const server=createPlaygroundServer(root);await new Promise(ok=>server.listen(0,'127.0.0.1',ok));t.after(()=>new Promise(ok=>server.close(ok)));const url=`http://127.0.0.1:${server.address().port}`;
  for(const path of ['/','/playground/app.mjs','/playground/recipes.mjs','/playground/policy.mjs','/playground/example-renderer.mjs','/metadata.json','/loader/index.mjs','/dist/esm/loader.js','/dist/theme/themeRuntime.js','/playground/card.svg','/dist/ensemble-ui/ensemble-ui.css']){const r=await fetch(url+path);assert.equal(r.status,200,path);assert.equal(r.headers.get('cache-control'),'no-store');await r.arrayBuffer();}
  for(const path of ['/package.json','/scripts/metadata/examples.json','/dist/metadata/manifest.json','/missing'])assert.equal((await fetch(url+path)).status,404);
  assert.equal((await fetch(url+'/',{method:'POST'})).status,403);
});
test('native snippets with all editable properties remain semantically typed',()=>{
  const files=new Map();const normalize=p=>p.replaceAll('\\','/');
  for(const [tag,original] of Object.entries(recipes)){
    const r=structuredClone(original),seed=factories[tag]().props;
    for(const control of controls[tag]){
      let value=Object.hasOwn(seed,control.name)?seed[control.name]:scalarDefault(control);
      if(value===undefined)value=control.kind==='boolean'?false:control.kind==='select'?control.choices[0]:'';
      r.node.props??={};r.node.props[control.name]=editExpression(tag,control.name,value);
    }
    files.set(normalize(join(root,`__playground_check__/${tag}.ts`)),renderRecipe(r,'native'));
  }
  const options={strict:true,noEmit:true,skipLibCheck:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,baseUrl:root,paths:{'@ilecy/ensemble-ui/components':['dist/types/components.d.ts'],'@ilecy/ensemble-ui/loader':['loader/index.d.ts']},types:[]};
  const host=ts.createCompilerHost(options),read=host.readFile,exists=host.fileExists;
  host.readFile=f=>files.get(normalize(f))??read(f);host.fileExists=f=>files.has(normalize(f))||exists(f);
  const diagnostics=ts.getPreEmitDiagnostics(ts.createProgram([...files.keys()],options,host));
  assert.equal(diagnostics.length,0,ts.formatDiagnostics(diagnostics,{getCanonicalFileName:f=>f,getCurrentDirectory:()=>root,getNewLine:()=> '\n'}));
});
