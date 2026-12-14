import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditDocumentation, inspectDocumentationSource, generatorMatches, compareArtifact, inspectReadme, exampleTags, routePaths } from '../../metadata/audit.mjs';
const root = fileURLToPath(new URL('../../../',import.meta.url));
const sample = `/** Public component. */
@Component({tag:'eui-demo'})
class Demo {
  /** Documented value. */
  @Prop() value: string = 'seed';
  /** @deprecated Use value. */
  @Prop() legacy?: string;
  @Event() changed: EventEmitter<string>;
  /** Public action. */
  @Method() async run(): Promise<void> {}
  render() { return <slot name="body"/>; }
}`;
const [source] = inspectDocumentationSource('demo.tsx', sample);
test('documentation AST distinguishes prose, tags-only comments, initializer text and optional properties',()=>{
  assert.equal(source.documented,true);
  assert.deepEqual(source.members.Prop.map(({documentation,...prop})=>prop),[{name:'legacy',documented:false,type:'string',defaultExpression:null,optional:true},{name:'value',documented:true,type:'string',defaultExpression:"'seed'",optional:false}]);
  assert.equal(source.members.Event[0].documented,false);
  assert.equal(source.members.Method[0].documented,true);
  assert.deepEqual(source.slots,['body']);
});
test('discovery audit distinguishes the current shallow glob from recursive discovery',()=>{
  assert.equal(generatorMatches('src/components/calendars/eui-calendar.tsx','src/components/*/*.tsx'),true);
  assert.equal(generatorMatches('src/components/calendars/body/header.tsx','src/components/*/*.tsx'),false);
  assert.equal(generatorMatches('src/components/calendars/body/header.tsx','src/components/**/*.tsx'),true);
  assert.throws(()=>generatorMatches('src/components/button/button.tsx','other/*'));
});
test('manifest comparison identifies missing tags, extra tags, property drift and source-expression drift separately',()=>{
  const r=compareArtifact([source],[{tag:'eui-demo',props:[{name:'value',defaultValue:"'old'",optional:true},{name:'extra',optional:false}]},{tag:'eui-old',props:[]}],'manifest');
  assert.deepEqual(r.extra,['eui-old']);
  assert.deepEqual(r.components[0].members.props,{missing:['legacy'],extra:['extra'],defaultExpressionDifferences:['value'],optionalDifferences:['value']});
  assert.deepEqual(compareArtifact([source],[],'manifest').missing,['eui-demo']);
  assert.equal(r.freshnessVerified,false);
});
test('matching absent initializers are not mislabeled as default drift',()=>{
  const r=compareArtifact([source],[{tag:'eui-demo',props:[{name:'legacy',optional:true},{name:'value',defaultValue:"'seed'",optional:false}]}],'manifest');
  assert.deepEqual(r.components[0].members.props.defaultExpressionDifferences,[]);
  assert.deepEqual(r.components[0].members.props.optionalDifferences,[]);
});
test('Stencil event and method names and slots are compared independently from description coverage',()=>{
  const r=compareArtifact([source],[{tag:'eui-demo',props:[],events:[{event:'changed',docs:''}],methods:[{name:'run',docs:'Run'}],slots:[{name:'body',docs:''}],usage:{example:'code'}}],'stencil');
  assert.deepEqual(r.components[0].members.events,{missing:[],extra:[],undocumented:['changed']});
  assert.deepEqual(r.components[0].members.methods.undocumented,[]);
  assert.deepEqual(r.components[0].slots,{missing:[],extra:[],undocumented:['body']});
  assert.equal(r.components[0].usageExamples,1);
});
test('duplicate artifact tags and member names cannot silently mask missing coverage',()=>{
  assert.throws(()=>compareArtifact([source],[{tag:'eui-demo',props:[]},{tag:'eui-demo',props:[]}],'manifest'),/duplicate/);
  assert.throws(()=>compareArtifact([source],[{tag:'eui-demo',props:[{name:'value'},{name:'value'}]}],'manifest'),/duplicate/);
});
test('directory README audit distinguishes shared files, incorrect headings and authored text',()=>{
  assert.deepEqual(inspectReadme('# eui-demo\n\n<!-- Auto Generated Below -->\n## Properties',['eui-demo','eui-peer']),{heading:'eui-demo',headingMatches:true,manualText:false,shared:true,tags:['eui-demo','eui-peer']});
  assert.equal(inspectReadme('# wrong\nExample\n<!-- Auto Generated Below -->',['eui-demo']).headingMatches,false);
  assert.equal(inspectReadme('# eui-demo\nExample\n<!-- Auto Generated Below -->',['eui-demo']).manualText,true);
});
test('showcase occurrence inventory accepts native and wrapper openings but not imports or commented markup',()=>{
  assert.deepEqual(exampleTags('import { EuiDemo } from "x"; <!-- <eui-peer/> --> {/* <EuiPeer/> */} <EuiDemo value="x"/><eui-demo/> <EuiDemonstration/>',['eui-demo','eui-peer']),['eui-demo']);
  assert.deepEqual(routePaths('<Route path="/demo" element={<Demo/>}/>', 'react'),['/demo']);
  assert.deepEqual(routePaths(`{ path: 'demo', component: Demo }`, 'angular'),['/demo']);
  assert.deepEqual(routePaths(`const pages = { '/demo': Demo }`, 'vue'),['/demo']);
});
test('audit is read-only and missing artifacts are reported as unavailable rather than complete',()=>{
  const dir=mkdtempSync(join(tmpdir(),'eui-metadata-audit-'));
  try {
    for(const [path,text] of [['package.json','{"version":"0.0.0"}'],['scripts/metadata/config.ts',`export const PATHS={componentsGlob:'src/components/*/*.tsx'}`],['src/components/demo/demo.tsx',sample]]) {
      mkdirSync(join(dir,path,'..'),{recursive:true});writeFileSync(join(dir,path),text);
    }
    const result=auditDocumentation(dir);
    assert.equal(result.source.components,1);
    assert.equal(result.artifacts.manifest.available,false);
    assert.equal(result.artifacts.stencil.available,false);
    assert.equal(result.showcases.every(app=>!app.available),true);
    assert.equal(readFileSync(join(dir,'src/components/demo/demo.tsx'),'utf8'),sample);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
test('actual source inventory reconciles every public contract and generator discovery classification',()=>{
  const result=auditDocumentation(root);
  assert.equal(result.source.components,result.components.length);
  assert.equal(result.generator.included.length+result.generator.omitted.length,result.source.components);
  assert.equal(result.source.members.Prop.total,result.components.reduce((n,c)=>n+c.members.Prop.length,0));
  assert.equal(result.readmes.reduce((n,c)=>n+c.tags.length,0),result.source.components);
  assert.equal(result.freshnessVerified,false);
});
