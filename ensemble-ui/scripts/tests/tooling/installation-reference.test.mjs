import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { root } from '../helpers/component-source.mjs';
import { sourceComponents, auditDocumentation } from '../../metadata/audit.mjs';
import { inspectInstallation, renderInstallationGuide, renderInstallationTables, installationContractPath } from '../../metadata/installation-reference.mjs';

const read=path=>readFileSync(join(root,path),'utf8').replaceAll('\r\n','\n');
const pkg=JSON.parse(read('package.json')), contract=JSON.parse(read(installationContractPath)), guide=read('installation.md'), source=sourceComponents(root);
const inspect=(text=guide,p=pkg,c=contract)=>inspectInstallation(root,source,text,p,c);
const changed=(value,fn)=>{const copy=structuredClone(value);fn(copy);return copy;};
const has=(result,pattern)=>{assert.equal(result.passed,false);assert.ok(result.differences.some(d=>pattern.test(d)),JSON.stringify(result));};

test('installation guide is deterministic and covers the real package contract',()=>{
  const r=inspect();assert.equal(r.passed,true,JSON.stringify(r.differences));assert.equal(r.peerRanges,6);assert.equal(r.entries,15);assert.equal(r.migrationRows,16);assert.equal(r.links,22);
  assert.equal(renderInstallationGuide(guide,renderInstallationTables(pkg,contract)),guide);
});
test('changed peer or Node range invalidates the generated compatibility table',()=>{
  has(inspect(guide,changed(pkg,p=>p.peerDependencies.react='^20')), /tables differ/);
  has(inspect(guide,changed(pkg,p=>p.engines.node='>=24')), /tables differ/);
  has(inspect(guide,changed(pkg,p=>p.peerDependenciesMeta.react.optional=false)), /not optional/);
  has(inspect(guide,changed(pkg,p=>p.peerDependencies.foo='*')), /Peer inventory/);
});
test('missing or duplicate generated section markers are rejected',()=>{
  has(inspect(guide.replace('<!-- eui:migration:start -->','')), /markers/);
  has(inspect(guide+'\n<!-- eui:compatibility:end -->'), /markers/);
});
test('migration members and tags must exist in the source inventory',()=>{
  for(const [mutate,match] of [
    [c=>c.migrations[0].to=['fakeProp'], /Unknown migration member/],
    [c=>c.migrations[7].from=['unknownEvent'], /Unknown migration member/],
    [c=>c.migrations[0].tags=['eui-fake'], /Unknown migration tag/],
    [c=>c.migrations.push(c.migrations[0]), /Duplicate migration/],
  ]) has(inspect(guide,pkg,changed(contract,mutate)),match);
});
test('unknown or missing npm commands are flagged',()=>{
  has(inspect(guide+'\n`npm run made-up`'), /Unknown npm script/);
  has(inspect(guide.replaceAll('npm run sync:vue','sync:vue')), /Missing documented command/);
});
test('invalid package paths and wildcard component aliases are flagged',()=>{
  has(inspect(guide+'\n`@ilecy/ensemble-ui/not-real`'), /Unknown package entry/);
  has(inspect(guide+'\n`@ilecy/ensemble-ui/components/eui-fiction.js`'), /Unknown package entry/);
  has(inspect(guide,changed(pkg,p=>delete p.exports['./angular/forms'])), /Unknown package entry/);
});
test('broken, unshipped and missing reference links are flagged',()=>{
  has(inspect(guide+'\n[broken](docs/NOT-REAL.md)'), /Missing or invalid guide link/);
  has(inspect(guide,changed(pkg,p=>p.files=p.files.filter(f=>f!=='docs/NATIVE-FORMS.md'))), /Guide link not included/);
  has(inspect(guide.replaceAll('(docs/SSR-AND-HYDRATION.md)','(docs/NATIVE-INTEGRATION.md)')), /Missing guide reference/);
});
test('distribution and prepack policy changes require a guide review',()=>{
  has(inspect(guide,changed(pkg,p=>{delete p.publishConfig;})), /Invalid producer publication identity/);
  has(inspect(guide,changed(pkg,p=>p.scripts.prepack='npm run build:core')), /Prepack build policy/);
});
test('native installation snippets typecheck against the existing published declarations',()=>{
  const ts=createRequire(import.meta.url)('typescript');
  const snippets=[...guide.matchAll(/```ts\n([\s\S]*?)\n```/g)].map(m=>m[1]).filter(s=>s.includes('defineCustomElement'));
  assert.equal(snippets.length,2);
  const files=new Map(snippets.map((s,i)=>[join(root,`__install_check__/${i}.ts`).replaceAll('\\','/'),s]));
  const options={strict:true,noEmit:true,skipLibCheck:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,types:[],baseUrl:root,paths:{'@ilecy/ensemble-ui/loader':['loader/index.d.ts'],'@ilecy/ensemble-ui/components/eui-button.js':['dist/components/eui-button.d.ts']}};
  const host=ts.createCompilerHost(options), readFile=host.readFile, fileExists=host.fileExists;
  host.readFile=f=>files.get(f.replaceAll('\\','/'))??readFile(f);host.fileExists=f=>files.has(f.replaceAll('\\','/'))||fileExists(f);
  const diagnostics=ts.getPreEmitDiagnostics(ts.createProgram([...files.keys()],options,host));
  assert.deepEqual(diagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[]);
});
test('advisory metadata audit exposes the installation gate without claiming freshness',()=>{
  const report=auditDocumentation(root);assert.equal(report.installationReference.passed,true);assert.equal(report.freshnessVerified,false);
});
