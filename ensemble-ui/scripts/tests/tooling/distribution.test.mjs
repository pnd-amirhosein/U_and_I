import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { inspectFontBytes, inspectCompiledFonts, hubotFile } from '../../_shared/font-exclusion.mjs';
import { normalizedPath, inspectPack, inspectBundleSignals, prepack, publishGuard } from '../../validation/audit-distribution.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'eui-distribution-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const put=(p,v)=>{mkdirSync(dirname(join(dir,p)),{recursive:true});writeFileSync(join(dir,p),v);};
  const pkg={name:'@ilecy/ensemble-ui',version:'0.0.112',private:true,files:['dist/'],scripts:{prepack,prepublishOnly:publishGuard,'pack:check':'node scripts/build/verify-package.mjs --pack'}};
  const paths=['package.json','dist/esm/index.js','dist/esm/index-ABcd1234.js'];
  put('package.json',JSON.stringify(pkg));put(paths[1],'import x from "external";');put(paths[2],'// https://floating-ui.com/docs/test\nexport {};');
  put('scripts/performance/budgets.json',JSON.stringify({package:{tarballBytes:10000,raw:10000}}));
  const policy={schema:1,packageName:pkg.name,manifestFiles:pkg.files,files:paths.map(path=>({path:normalizedPath(path),count:1}))};
  const pack=(names=paths)=>{const files=names.map(path=>({path,size:readFileSync(join(dir,path)).length}));return {name:pkg.name,version:pkg.version,size:200,unpackedSize:files.reduce((n,f)=>n+f.size,0),entryCount:files.length,files};};
  return {dir,put,pkg,paths,policy,pack,inspect:(p=pack())=>inspectPack(dir,p,policy)};
}
test('reviewed package passes without asserting fresh build or distribution authorization',t=>{const f=fixture(t),r=f.inspect();assert.equal(r.passed,true);assert.equal(r.releaseReady,false);assert.equal(r.freshnessVerified,false);assert.match(r.contentSha256,/^[a-f0-9]{64}$/);assert.equal(r.entryCount,3);});
test('only reviewed compiler chunk hash slots may change',t=>{const f=fixture(t);const p='dist/esm/index-Zyx_12-3.js';f.put(p,'changed chunk');assert.equal(f.inspect(f.pack([...f.paths.slice(0,2),p])).passed,true);assert.equal(normalizedPath('dist/theme/index-ABcd1234.js'),'dist/theme/index-ABcd1234.js');});
test('unexpected files and extra chunks fail review even under allowed output directories',t=>{const f=fixture(t);f.put('dist/secret.json','{}');f.put('dist/esm/index-Zyx_12-3.js','extra');const r=f.inspect(f.pack([...f.paths,'dist/secret.json','dist/esm/index-Zyx_12-3.js']));assert.ok(r.issues.some(x=>x.includes('Unreviewed packed path: dist/secret.json')));assert.ok(r.issues.some(x=>x.includes('Packed count changed')));});
test('missing reviewed entry fails even when byte totals are consistent',t=>{const f=fixture(t);assert.ok(f.inspect(f.pack(f.paths.slice(0,2))).issues.some(x=>x.startsWith('Missing reviewed path:')));});
test('unsafe and duplicate paths cannot be accepted',t=>{const f=fixture(t),p=f.pack();p.files.push({path:'../private.txt',size:1},p.files[0],{path:'dist\\x.js',size:1});assert.equal(f.inspect(p).issues.filter(x=>x.startsWith('Invalid or duplicate')).length,3);});
test('rejects stale pack identity and inconsistent sizes',t=>{const f=fixture(t),p=f.pack();p.version='0.0.111';assert.throws(()=>f.inspect(p),/identity/);p.version=f.pkg.version;p.files[0].size++;p.entryCount++;assert.ok(f.inspect(p).issues.some(x=>x.includes('size differs')));assert.ok(f.inspect(p).issues.some(x=>x.includes('do not reconcile')));});
test('private protection, registry configuration, lifecycle and manifest whitelist are reviewed',t=>{const f=fixture(t);f.put('package.json',JSON.stringify({...f.pkg,private:false,publishConfig:{access:'public'},files:['*'],scripts:{}}));const r=f.inspect();assert.ok(r.issues.includes('Private distribution policy or lifecycle changed'));assert.ok(r.issues.includes('Manifest publication whitelist changed'));});
test('unapproved bundled dependency or workspace configuration fails',t=>{const f=fixture(t);f.put('package.json',JSON.stringify({...f.pkg,bundledDependencies:['x']}));assert.ok(f.inspect().issues.includes('Unexpected bundled dependencies or workspaces'));});
test('raw and compressed size limits remain enforced',t=>{const f=fixture(t),p=f.pack();p.size=10001;assert.ok(f.inspect(p).issues.includes('Package exceeds compressed or raw budget'));});
test('fingerprint records exact bytes and stable inventory ordering',t=>{const f=fixture(t),a=f.inspect();assert.equal(f.inspect(f.pack([...f.paths].reverse())).contentSha256,a.contentSha256);f.put(f.paths[2],'different');assert.notEqual(f.inspect().contentSha256,a.contentSha256);});
test('bundle clues distinguish external specifiers, text markers and source maps without granting rights',t=>{const f=fixture(t);f.put('dist/a.js.map',JSON.stringify({sources:['../src/a.ts','../node_modules/foo/a.ts'],sourcesContent:['x',null]}));const r=inspectBundleSignals(f.dir,[...f.inspect().files,{path:'dist/a.js.map'}]);assert.ok(r.externalSpecifiers.some(x=>x.name==='external'));assert.ok(r.textMarkers.some(x=>x.name==='floating-ui'));assert.deepEqual(r.sourceMaps[0].thirdPartyPaths,['../node_modules/foo/a.ts']);assert.equal(r.sourceMaps[0].embeddedSources,1);assert.equal(r.reviewStatus,'blocked');});
test('actual producer preserves exports and public publication guards',()=>{const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8')),p=JSON.parse(readFileSync(join(root,'scripts/validation/distribution-policy.json'),'utf8'));assert.deepEqual(pkg.files,p.manifestFiles);assert.equal(pkg.private,false);assert.deepEqual(pkg.publishConfig,{registry:"https://registry.npmjs.org/",access:"public"});assert.equal(pkg.scripts.prepack,prepack);assert.equal(pkg.scripts.prepublishOnly,publishGuard);assert.ok(pkg.files.includes('!dist/stencil.config.js'));assert.ok(pkg.files.includes('!dist-angular/README.md'));});

test('packed Markdown links cannot point at repository-only files',t=>{const f=fixture(t),path='dist/guide.md';f.put(path,'[missing](../docs/internal.md)\n[external](https://example.invalid)\n[heading](#heading)');f.policy.files.push({path,count:1});const pack=f.pack([...f.paths,path]);assert.deepEqual(f.inspect(pack).issues,['Missing packed Markdown link: dist/guide.md -> ../docs/internal.md']);f.put(path,'[entry](esm/index.js)\nRepository-only `docs/internal.md`');assert.equal(f.inspect(f.pack([...f.paths,path])).passed,true);});


test('font exclusion rejects renamed binaries and embedded data even under reviewed paths',t=>{
  const f=fixture(t),path=f.paths[1];
  for(const payload of [Buffer.concat([Buffer.from('wOF2'),Buffer.alloc(64)]),Buffer.from('const font="data:font/woff2;base64,AAAA";'),Buffer.from('const font="'+Buffer.concat([Buffer.from('wOF2'),Buffer.alloc(64)]).toString('base64')+'";'),Buffer.from('@font-face{font-family:"Yekan Bakh";src:url("private.woff2")}')]){
    f.put(path,payload);assert.ok(f.inspect().issues.some(x=>/font/i.test(x)),payload.toString('utf8').slice(0,30));
  }
  assert.deepEqual(inspectFontBytes('docs/TYPOGRAPHY.md',Buffer.from('@font-face{font-family:"Yekan Bakh";src:url("YekanBakhNoEn-VF.woff2")}')),[]);
  assert.deepEqual(inspectFontBytes('dist/esm/index.js',Buffer.from(`const stack='"Hubot Sans", "Yekan Bakh", sans-serif';`)),[]);
});
test('compiled output guard checks excluded files even if npm would omit them',t=>{
  const f=fixture(t),path='dist/collection/fonts/YekanBakhNoEn-VF.woff2';f.put(path,'fixture');
  assert.ok(inspectCompiledFonts(f.dir).some(x=>x.includes(path)));
  assert.ok(inspectFontBytes(`dist/ensemble-ui/fonts/${hubotFile}`,Buffer.from('wrong')).some(x=>x.includes('bytes differ')));
});
test('actual typography ownership and default fallback stack remain explicit',()=>{
  const css=readFileSync(join(root,'packages/core/theme/fonts.scss'),'utf8');
  assert.equal((css.match(/@font-face/g)??[]).length,1);assert.match(css,/font-family:\s*"Hubot Sans"/);assert.doesNotMatch(css,/YekanBakhNoEn-VF\.woff2/);
  assert.match(readFileSync(join(root,'packages/core/theme/tokens.scss'),'utf8'),/"Hubot Sans",\s*"Yekan Bakh"/);
  assert.match(readFileSync(join(root,'stencil.config.ts'),'utf8'),/src: '\.\/fonts\/HubotSans\*\.woff2'/);
  assert.deepEqual(inspectCompiledFonts(root),[]);
});
