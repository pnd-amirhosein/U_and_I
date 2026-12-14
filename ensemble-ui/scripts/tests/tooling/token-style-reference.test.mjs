import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { root } from '../helpers/component-source.mjs';
import { sourceComponents } from '../../metadata/audit.mjs';
import { readTokenCatalog, inspectComponentTokens, compareTokenReference, tokenSourcePath } from '../../metadata/token-reference.mjs';
import { tokenMetadataDefinitions } from '../../validation/audit-tokens.mjs';

const source = sourceComponents(root);
const catalog = readTokenCatalog(root);
const manifest = JSON.parse(readFileSync(join(root, 'dist/metadata/manifest.json'), 'utf8'));
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'eui-token-reference-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const put = (file, text) => { const path = join(dir, file); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };
  const css = ':root { --color-demo-100: red; --color-demo-200: blue; --radius-lg: 8px; }';
  put(tokenSourcePath, css);
  put('packages/core/tokens/semantic.json', JSON.stringify({'--eui-demo-role': { light: '--color-demo-100', dark: '--color-demo-200' }}));
  put('packages/core/tokens/component.json', JSON.stringify({'--eui-demo-color': { component: 'demo', fallback: '--eui-demo-role' }}));
  const c = { tag: 'eui-demo', sourceFile: 'src/components/demo/demo.tsx' };
  put(c.sourceFile, `@Component({ tag: 'eui-demo', styleUrl: './demo.scss' }) class Demo {}`);
  put('src/components/demo/demo.scss', '.demo { --local: 1px; color: var(--eui-demo-color, var(--eui-demo-role, var(--color-demo-100))); width: var(--local); height: var(--local, 2px); outline-color: var(--icon-color, inherit); }');
  return { dir, put, css, c };
}

test('canonical token catalog matches all supported runtime theme names and primitive values', () => {
  const names = JSON.parse(readFileSync(join(root, 'packages/core/theme/tokenNames.ts'), 'utf8').match(/themeTokenNames = (\[[\s\S]*?\]) as const/)[1]);
  assert.deepEqual(Object.keys(catalog).sort(), names.sort());
  const layers = Object.values(catalog).reduce((a,t) => (a[t.layer] = (a[t.layer] ?? 0) + 1, a), {});
  assert.deepEqual(layers, { primitive:94, semantic:52, component:117, external:1 });
  assert.ok(Object.values(catalog).every(t => t.description.trim()));
  assert.equal(catalog['--color-primary-300'].value, '#0066FF');
  assert.equal(catalog['--icon-color'].layer, 'external');
  assert.equal(catalog['--snv-rail-width'], undefined);
});
test('scheme fallback edges and direct primitive hooks preserve canonical registry identity', () => {
  assert.deepEqual(catalog['--eui-button-primary-color'], { layer:'component', description:'Button: primary color styling hook.', ownerDirectory:'src/components/button', fallback:'--eui-action-primary', lightPrimitive:'--color-primary-300', darkPrimitive:'--color-primary-300' });
  assert.equal(catalog['--eui-surface'].lightPrimitive, '--color-neutral-50');
  assert.equal(catalog['--eui-surface'].darkPrimitive, '--color-neutral-900');
  assert.equal(catalog['--eui-input-radius'].lightPrimitive, '--radius-lg');
  assert.equal(catalog['--eui-input-radius'].darkPrimitive, '--radius-lg');
  assert.equal(catalog['--eui-progressbar-fill'].ownerDirectory, 'src/components/progress-bar');
  assert.ok(Object.values(catalog).filter(t=>t.layer==='semantic'||t.layer==='component').every(t=>catalog[t.lightPrimitive].layer==='primitive'&&catalog[t.darkPrimitive].layer==='primitive'));
});
test('catalog refuses invalid fallback targets, collisions and missing registries', t => {
  const f=fixture(t);
  assert.equal(readTokenCatalog(f.dir)['--eui-demo-color'].darkPrimitive,'--color-demo-200');
  f.put('packages/core/tokens/semantic.json','{"--eui-demo-role":{"light":"--color-demo-100","dark":"--missing"}}');
  assert.throws(()=>readTokenCatalog(f.dir),/Unknown primitive fallback/);
  f.put('packages/core/tokens/semantic.json','{"--color-demo-100":{"light":"--color-demo-100","dark":"--color-demo-200"}}');
  assert.throws(()=>readTokenCatalog(f.dir),/Duplicate token definition/);
  f.put('packages/core/tokens/semantic.json','{}');
  assert.throws(()=>readTokenCatalog(f.dir),/Unknown component fallback/);
  rmSync(join(f.dir,'packages/core/tokens/component.json'));
  assert.throws(()=>readTokenCatalog(f.dir),/ENOENT/);
});
test('style inventory distinguishes local declarations, optional external hooks and mixed fallback references', t => {
  const f=fixture(t), result=inspectComponentTokens(f.dir,f.c,tokenMetadataDefinitions(f.dir,f.css));
  assert.deepEqual(result.styleContract,{styles:['src/components/demo/demo.scss'],unregistered:[
    {name:'--icon-color',kind:'external',allOccurrencesHaveFallback:true},
    {name:'--local',kind:'local',allOccurrencesHaveFallback:false}
  ]});
  assert.equal(result.required,1); assert.equal(result.fallback,1);
  assert.deepEqual(result.tokens.find(x=>x.name==='--eui-demo-color'),{name:'--eui-demo-color',value:'var(--eui-demo-role, var(--color-demo-100))'});
});
test('source parity detects stale values, missing catalog entries, duplicate usages and missing style records', t => {
  const f=fixture(t), result=inspectComponentTokens(f.dir,f.c,tokenMetadataDefinitions(f.dir,f.css));
  const m={tokenCatalog:readTokenCatalog(f.dir),components:{[f.c.tag]:{tokens:result.tokens,styleContract:result.styleContract}}};
  const compare=x=>compareTokenReference(f.dir,[f.c],x);
  assert.equal(compare(m).passed,true);
  for(const change of [x=>delete x.tokenCatalog['--color-demo-100'],x=>x.tokenCatalog['--extra']={},x=>x.tokenCatalog['--eui-demo-color'].darkPrimitive='--color-demo-100',x=>x.components[f.c.tag].tokens.push(result.tokens[0]),x=>delete x.components[f.c.tag].styleContract,x=>x.components[f.c.tag].tokens[0].value='stale']) {
    const stale=structuredClone(m); change(stale); assert.equal(compare(stale).passed,false);
  }
  f.put('src/components/demo/demo.scss','.demo { color: var(--unregistered, red); }');
  const updated=inspectComponentTokens(f.dir,f.c,tokenMetadataDefinitions(f.dir,f.css));
  m.components[f.c.tag]={tokens:updated.tokens,styleContract:updated.styleContract};
  const report=compare(m);assert.equal(report.passed,false);assert.equal(report.unregistered[0].kind,'unknown');
});
test('declared stylesheet association follows shared relative paths and rejects dynamic expressions',t=>{
  const f=fixture(t);
  f.put('src/components/shared.scss','.demo { color:var(--color-demo-100); }');
  f.put(f.c.sourceFile,`@Component({ tag:'eui-demo', styleUrls:{ ios:'../shared.scss', md:['./demo.scss','../shared.scss'] } }) class Demo {}`);
  const r=inspectComponentTokens(f.dir,f.c,tokenMetadataDefinitions(f.dir,f.css));
  assert.deepEqual(r.styleContract.styles,['src/components/demo/demo.scss','src/components/shared.scss']);
  f.put(f.c.sourceFile,`@Component({ tag:'eui-demo', styleUrl: dynamic }) class Demo {}`);
  assert.throws(()=>inspectComponentTokens(f.dir,f.c,new Map()),/Unsupported styleUrl expression/);
});
test('published style inventory retains all 39 components and classifies existing Side Nav measurements',()=>{
  const report=compareTokenReference(root,source,manifest);
  assert.equal(report.passed,true);
  assert.equal(report.usages,1080);
  assert.equal(report.components,39);
  assert.equal(report.documented,264);
  assert.equal(report.unregistered.filter(r=>r.kind==='local').length,4);
  assert.deepEqual(report.unregistered.filter(r=>r.kind==='external'),[{tag:'eui-icon',name:'--icon-color',kind:'external',allOccurrencesHaveFallback:true}]);
  assert.ok(report.unregistered.filter(r=>r.kind==='local').every(r=>r.tag==='eui-side-nav'&&!r.allOccurrencesHaveFallback));
  assert.ok(Object.values(manifest.components).every(c=>c.styleContract.styles.length));
});
