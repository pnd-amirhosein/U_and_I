import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { compareSnapshots, declarationDigest, inspectContracts, makeSnapshot, parseVersion, versionTransition } from '../../validation/audit-contracts.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const baseline=JSON.parse(readFileSync(join(root,'scripts/validation/compatibility-baseline.json'),'utf8'));
const next=()=>({...structuredClone(baseline),version:'0.0.113'});
const change=(f)=>{const c=next();f(c.sections);return compareSnapshots(baseline,c);};
const first=o=>Object.keys(o)[0];
test('current complete producer retains reviewed pre-stable contracts',()=>{const r=inspectContracts(root);assert.deepEqual(r.changes,[]);assert.deepEqual(r.issues,[]);assert.equal(r.passed,true);assert.equal(r.releaseReady,false);assert.equal(r.freshnessVerified,false);assert.equal(r.counts.declarations,Object.keys(baseline.sections.declarations).length);});
test('version-only change retains the reviewed contract and does not authorize release',()=>{const r=compareSnapshots(baseline,next());assert.equal(r.transition,'patch');assert.equal(r.passed,true);assert.deepEqual(r.changes,[]);assert.notEqual(r.baselineSha256,r.candidateSha256);});
test('removing a registration or decorated member fails review',()=>{const r=change(s=>{delete s.sourceComponents[first(s.sourceComponents)];delete s.sourceMembers[first(s.sourceMembers)];});assert.equal(r.passed,false);assert.equal(r.changes.filter(x=>x.kind==='removed').length,2);});
test('new properties and new registrations require review even if additive',()=>{const r=change(s=>{s.sourceComponents['eui-new']=true;s.properties['eui-new/required']={optional:false};});assert.equal(r.passed,false);assert.ok(r.changes.every(x=>x.review==='assess-addition'));});
test('property default, requiredness and reflection changes are detected',()=>{const r=change(s=>{const p=s.properties[first(s.properties)];p.optional=!p.optional;p.defaultValue='new';p.config.reflect=true;});assert.deepEqual(r.changes.map(x=>[x.section,x.kind]),[['properties','changed']]);});
test('event flags, method signatures and default slot removals require review',()=>{const r=change(s=>{const e=s.events[first(s.events)];e.cancelable=!e.cancelable;s.methods[first(s.methods)].signature='other(): void';delete s.slots[first(s.slots)];});assert.deepEqual(new Set(r.changes.map(x=>x.section)),new Set(['events','methods','slots']));});
test('token values, icon names and shared type changes cannot silently pass',()=>{const r=change(s=>{s.tokenDefinitions[first(s.tokenDefinitions)].value='different';delete s.iconNames[first(s.iconNames)];s.sharedTypes[first(s.sharedTypes)]='different';});assert.equal(r.changes.length,3);assert.equal(r.passed,false);});
test('export conditions remain order-sensitive and peer/engine changes are reviewed',()=>{const r=change(s=>{const v=s.exports['.'];v[1].reverse();s.peerRanges.react='^19';s.engines.node='>=24';});assert.deepEqual(new Set(r.changes.map(x=>x.section)),new Set(['exports','peerRanges','engines']));});
test('schema fields, metadata types and deprecation changes require review',()=>{const r=change(s=>{s.metadataSchema.schemaVersion++;delete s.typeCatalog[first(s.typeCatalog)];s.properties[first(s.properties)].documentation.deprecated=true;});assert.equal(r.changes.length,3);assert.equal(r.passed,false);});
test('declaration digest ignores formatting, ordinary comments and line endings',()=>{const a='export interface A {\n x: string;\n}',b='// notes\r\nexport interface A{ x : string; }';assert.equal(declarationDigest('a.d.ts',a),declarationDigest('a.d.ts',b));});
test('declaration digest preserves syntax, literal values, deprecated tags and reference directives',()=>{const d=s=>declarationDigest('a.d.ts',s),a='export type A = "one";';assert.notEqual(d(a),d('export type A = "two";'));assert.notEqual(d(a),d('/** @deprecated Use B. */\n'+a));assert.notEqual(d(a),d('/// <reference types="node" />\n'+a));assert.throws(()=>d('export type ='),/Cannot parse/);});
// Golden fingerprints must stay identical across compiler SyntaxKind renumbering.
// The variable declaration also exercises the FirstStatement enum alias.
test('JSDoc declaration fingerprints use stable named kinds across compiler versions',()=>{
  const d=s=>declarationDigest('a.d.ts',s);
  const fn='/** @deprecated */\nexport declare function old(): void;';
  const variable='/** @deprecated */\nexport declare const old: string;';
  assert.equal(d(fn),'fb4e833aecbe07574abf045e90992d0b6ef7418aed449387b7a041a9966123a6');
  assert.equal(d(variable),'f5b5c47dcf525524382f4b7274bbd86d2f9be5205d967af3ebf825bea331f531');
  assert.notEqual(d(fn),d(fn.replace('@deprecated','@example')));
  assert.notEqual(d(variable),d(variable.replace('string','number')));
});
test('removed or changed packaged declarations fail review independently of metadata',()=>{const r=change(s=>{const [a,b]=Object.keys(s.declarations);delete s.declarations[a];s.declarations[b]='0'.repeat(64);});assert.equal(r.changes.length,2);assert.equal(r.passed,false);});
test('normal SemVer progression and zero resets are validated without treating a major bump as approval',()=>{assert.equal(versionTransition('1.2.3','1.2.4'),'patch');assert.equal(versionTransition('1.2.3','1.3.0'),'minor');assert.equal(versionTransition('1.2.3','2.0.0'),'major');assert.equal(versionTransition('1.2.3','2.1.0'),'invalid');assert.equal(versionTransition('1.2.3','1.2.2'),'invalid');assert.equal(parseVersion('01.2.3'),null);const c=next();c.version='1.0.0';delete c.sections.sourceComponents[first(c.sections.sourceComponents)];assert.equal(compareSnapshots(baseline,c).passed,false);});
test('malformed baseline and missing sections fail closed',()=>{assert.throws(()=>compareSnapshots({...baseline,schema:2},next()),/Invalid/);const c=next();delete c.sections.declarations;assert.throws(()=>compareSnapshots(baseline,c),/Missing or invalid/);});
test('stale lockfile or metadata identity fails before contract inspection',t=>{const dir=mkdtempSync(join(tmpdir(),'eui-contracts-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));mkdirSync(join(dir,'dist/metadata'),{recursive:true});const write=(p,v)=>writeFileSync(join(dir,p),JSON.stringify(v));write('package.json',{name:'ensemble-ui',version:'0.0.113'});write('package-lock.json',{name:'ensemble-ui',version:'0.0.112',packages:{'':{name:'ensemble-ui',version:'0.0.112'}}});write('dist/metadata/manifest.json',{packageVersion:'0.0.113'});assert.throws(()=>makeSnapshot(dir),/identities/);});
