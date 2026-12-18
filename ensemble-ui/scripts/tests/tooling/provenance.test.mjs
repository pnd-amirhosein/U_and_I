import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,symlinkSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {compareIcons,inspectInstalled,collectProvenance} from '../../validation/audit-provenance.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
function scratch(t){const dir=mkdtempSync(join(tmpdir(),'eui-provenance-'));t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100}));return dir;}
function put(root,path,text){const target=join(root,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,text);}
const icon='packages/icons/micro/academic-cap.svg', custom='packages/icons/micro/react.svg';
const assets={[icon]:{group:'heroicons-candidates'},[custom]:{group:'additional-icons'}};
function iconFixture(t){const dir=scratch(t),source=join(dir,'local'),upstream=join(dir,'upstream');put(source,icon,'<svg>\n</svg>\n');put(source,custom,'<svg/>');put(source,'licenses/Heroicons-MIT.txt','MIT fixture\n');put(upstream,'LICENSE','MIT fixture\r\n');return {source,upstream};}
test('icon comparisons cover the correct upstream size and style without treating matches as approval',t=>{
 const {source,upstream}=iconFixture(t);put(upstream,'src/16/solid/academic-cap.svg','<svg>\r\n</svg>\r\n');put(upstream,'optimized/16/solid/academic-cap.svg','<svg/>');
 const r=compareIcons(source,assets,upstream);assert.equal(r.licenseTextMatches,true);assert.equal(r.rows[0].status,'exact-text-match');assert.deepEqual(r.rows[0].matches,['src/16/solid/academic-cap.svg']);assert.equal(r.rows[0].compared.length,2);assert.equal(r.rows[1].status,'origin-required');assert.deepEqual(r.rows[1].compared,[]);assert.match(r.referenceIdentity,/not approval/);
});
test('unavailable, missing or different reference art and license stay explicit',t=>{
 const {source,upstream}=iconFixture(t);assert.equal(compareIcons(source,assets).rows[0].status,'reference-not-supplied');assert.equal(compareIcons(source,assets,upstream).rows[0].status,'reference-file-missing');put(upstream,'src/16/solid/academic-cap.svg','<svg>different</svg>');put(upstream,'LICENSE','different');const r=compareIcons(source,assets,upstream);assert.equal(r.licenseTextMatches,false);assert.equal(r.rows[0].status,'different-text');assert.throws(()=>compareIcons(source,{'packages/icons/micro/../bad.svg':{group:'heroicons-candidates'}},upstream),/Invalid icon ledger path/);
});
test('installed notice inventory distinguishes missing, mismatched and matching versions without asserting license coverage',t=>{
 const dir=scratch(t),lock={packages:{'':{},'node_modules/a':{version:'1',license:'MIT'},'node_modules/b':{version:'2'},'node_modules/c':{version:'3',optional:true},'node_modules/d':{version:'4'}}};
 put(dir,'node_modules/a/package.json','{"version":"1","license":"MIT"}');put(dir,'node_modules/a/LICENSE.txt','MIT fixture');put(dir,'node_modules/b/package.json','{"version":"9"}');put(dir,'node_modules/b/NOTICE','fixture');put(dir,'node_modules/d/package.json','{"version":"4"}');
 const rows=inspectInstalled(dir,lock);assert.deepEqual(rows.map(r=>r.status),['notice-candidates-found','version-mismatch','not-installed-or-linked','notice-not-found']);assert.equal(rows[0].notices[0].sha256.length,64);assert.equal(rows[0].notices[0].file,'LICENSE.txt');assert.equal(rows[2].optional,true);assert.equal(rows[2].installedVersion,null);assert.throws(()=>inspectInstalled(dir,{packages:{'node_modules/..':{version:'1'}}}),/Unsafe lock package path/);
});
test('dependency evidence does not follow linked packages outside the producer',t=>{
 const dir=scratch(t),other=scratch(t);put(other,'package.json','{"version":"1"}');put(other,'LICENSE','fixture');mkdirSync(join(dir,'node_modules'));symlinkSync(other,join(dir,'node_modules/a'),'junction');const r=inspectInstalled(dir,{packages:{'node_modules/a':{version:'1'}}});assert.equal(r[0].status,'not-installed-or-linked');assert.deepEqual(r[0].notices,[]);
});
test('actual source report reconciles every icon and four showcase trees without approving anything',()=>{
 const r=collectProvenance(root,{pack:false});assert.deepEqual(r.issues,[]);assert.equal(r.releaseReady,false);assert.equal(r.icons.rows.length,1260);assert.deepEqual(r.icons.counts,{'origin-required':32,'reference-not-supplied':1228});assert.equal(r.installedDependencies.rows.length,Object.keys(JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8')).packages).length-1);assert.equal(r.sourceInventory.showcases.length,4);assert.ok(r.sourceInventory.showcases.every(a=>a.available===false||a.files.some(f=>f.kind==='asset')));assert.ok(r.sourceInventory.files.every(f=>!f.path.includes('YekanBakhNoEn')&&!f.path.endsWith('yekan-bakh.dev.css')));assert.ok(!r.blockers.some(b=>b.id==='bundled-dependencies'));
});
