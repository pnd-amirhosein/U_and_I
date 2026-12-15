import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inventory } from '../_shared/api-contracts.mjs';
import { verifyMetadata } from '../metadata/verify.mjs';

const ts = createRequire(import.meta.url)('typescript');
// SyntaxKind ordinals are compiler internals, not stable declaration identities.
// Use named kinds and avoid reverse-enum marker aliases (e.g. FirstStatement).
const syntaxKindNames = new Map();
for(const [name,value] of Object.entries(ts.SyntaxKind)){
  if(typeof value==='number'&&!/^(First|Last|Count$)/.test(name)&&!syntaxKindNames.has(value))syntaxKindNames.set(value,name);
}
function syntaxKindName(kind){
  const name=syntaxKindNames.get(kind);
  if(!name)throw Error(`Unknown declaration syntax kind: ${kind}`);
  return name;
}
const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (dir, path) => JSON.parse(readFileSync(join(dir,path),'utf8'));
const hash = text => createHash('sha256').update(text).digest('hex');
const sort = entries => Object.fromEntries([...entries].sort(([a],[b]) => a<b?-1:a>b?1:0));
const canonical = value => Array.isArray(value) ? value.map(canonical) : value !== null && typeof value === 'object' ? sort(Object.entries(value).map(([k,v])=>[k,canonical(v)])) : value;
const same = (a,b) => JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const without = (obj,...keys) => Object.fromEntries(Object.entries(obj).filter(([k])=>!keys.includes(k)));
// Conditional export order is significant to Node. Preserve it as ordered pairs,
// including nested fallback arrays. Top-level subpath ordering is not semantic.
function orderedConditions(value) {
  if(Array.isArray(value)) return ['array',value.map(orderedConditions)];
  if(value!==null && typeof value==='object')return ['conditions',Object.entries(value).map(([k,v])=>[k,orderedConditions(v)])];
  return value;
}
export function declarationDigest(path,text) {
  const source=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  if(source.parseDiagnostics.length)throw Error(`Cannot parse declaration: ${path}`);
  // Triple-slash directives affect resolution even though they are comments.
  const references={files:source.referencedFiles.map(r=>r.fileName),types:source.typeReferenceDirectives.map(r=>({name:r.fileName,mode:r.resolutionMode??null})),libs:source.libReferenceDirectives.map(r=>r.fileName),noDefaultLib:source.hasNoDefaultLib,amdDependencies:source.amdDependencies,moduleName:source.moduleName??null};
  // @deprecated and other JSDoc may affect editor contracts; compare tags independently.
  const tags=[];
  function visit(node){const rows=ts.getJSDocTags(node);if(rows.length)tags.push({kind:syntaxKindName(node.kind),name:node.name?.getText(source)??null,tags:rows.map(t=>t.tagName.text)});ts.forEachChild(node,visit);}
  visit(source);
  // AST leaves preserve literal spelling and syntax (including template types),
  // while ignoring layout, comments and line endings outside literals.
  const tokens=[];
  function leaves(node){
    if(ts.isJSDoc(node))return;
    // Angular's declaration emitter can reorder a union of string literals
    // (observed for EuiCheckbox across Windows and macOS). Only normalize
    // these unions in the generated Angular barrel; retain spelling, count,
    // all other type syntax and declaration ordering.
    if(path==='dist-angular/index.d.ts'&&ts.isUnionTypeNode(node)&&node.types.every(t=>ts.isLiteralTypeNode(t)&&ts.isStringLiteral(t.literal))){
      const members=node.types.map(t=>t.literal.getText(source)).sort();
      for(const [i,member] of members.entries()){if(i)tokens.push('|');tokens.push(member);}
      return;
    }
    const children=node.getChildren(source);
    if(children.length)children.forEach(leaves);
    else if(node.getWidth(source)>0)tokens.push(node.getText(source));
  }
  leaves(source);
  return hash(JSON.stringify({references,tags,tokens}));
}
function add(map,key,value){if(Object.hasOwn(map,key))throw Error(`Duplicate contract: ${key}`);map[key]=value;}
export function makeSnapshot(dir,{metadataVerified=false}={}) {
  const pkg=read(dir,'package.json'), manifest=read(dir,'dist/metadata/manifest.json'), lock=read(dir,'package-lock.json');
  if(!parseVersion(pkg.version)||manifest.packageVersion!==pkg.version||lock.version!==pkg.version||lock.packages?.['']?.version!==pkg.version||lock.name!==pkg.name||lock.packages?.['']?.name!==pkg.name)throw Error('Package, lockfile and metadata identities do not reconcile');
  if(!metadataVerified)verifyMetadata(dir,manifest);
  const api=inventory(dir), policy=read(dir,'scripts/validation/distribution-policy.json');
  const sections={packageFields:api.entryFields,exports:sort(Object.entries(pkg.exports).map(([k,v])=>[k,orderedConditions(v)])),peerRanges:pkg.peerDependencies??{},peerMetadata:pkg.peerDependenciesMeta??{},engines:pkg.engines??{},sourceComponents:{},sourceMembers:{},sourceSlots:{},sourceEvents:{},sharedTypes:api.sharedTypes,metadataSchema:{schemaVersion:manifest.schemaVersion,topLevelKeys:Object.keys(manifest).sort()},metadataComponents:{},properties:{},events:{},methods:{},slots:{},tokenDefinitions:{},typeCatalog:manifest.typeCatalog,iconNames:{},declarations:{}};
  for(const [tag,c] of Object.entries(api.components)){
    add(sections.sourceComponents,tag,true);
    for(const [k,v] of Object.entries(c.members))add(sections.sourceMembers,`${tag}/${k}`,v);
    for(const slot of c.slots)add(sections.sourceSlots,`${tag}/${slot}`,true);
    for(const event of c.customEvents)add(sections.sourceEvents,`${tag}/${event}`,true);
  }
  for(const [tag,c] of Object.entries(manifest.components)){
    add(sections.metadataComponents,tag,{keys:Object.keys(c).sort(),role:c.discovery.role,parentTag:c.discovery.parentTag??null});
    for(const p of c.props)add(sections.properties,`${tag}/${p.name}`,{...p,documentation:without(p.documentation,'description')});
    for(const e of c.events)add(sections.events,`${tag}/${e.name}`,without(e,'description'));
    for(const m of c.methods)add(sections.methods,`${tag}/${m.name}`,without(m,'description'));
    for(const s of c.slots)add(sections.slots,`${tag}/${s.name}`,without(s,'description'));
  }
  for(const [name,token] of Object.entries(manifest.tokenCatalog))add(sections.tokenDefinitions,name,without(token,'description'));
  for(const variant of ['micro','mini','outline','solid'])for(const name of readdirSync(join(dir,'packages/icons',variant)).filter(n=>n.endsWith('.svg')))add(sections.iconNames,`${variant}/${name.slice(0,-4)}`,true);
  for(const {path,count} of policy.files.filter(r=>r.path.endsWith('.d.ts'))){
    if(count!==1||!/^(dist(?:-angular|-react|-vue)?|loader)\/[\w./-]+\.d\.ts$/.test(path)||path.split('/').includes('..'))throw Error(`Invalid declaration path: ${path}`);
    add(sections.declarations,path,declarationDigest(path,readFileSync(join(dir,path),'utf8')));
  }
  return {schema:1,version:pkg.version,sections:canonical(sections)};
}
export function parseVersion(version){
  if(typeof version!=='string'||!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))return null;
  const numbers=version.split('.').map(Number);return numbers.every(Number.isSafeInteger)?numbers:null;
}
export function versionTransition(previous,next){
  const a=parseVersion(previous),b=parseVersion(next);if(!a||!b)return 'invalid';
  for(let i=0;i<3;i++)if(a[i]!==b[i]){
    if(b[i]<a[i]||b.slice(i+1).some(n=>n!==0)&&i<2)return 'invalid';
    return ['major','minor','patch'][i];
  }
  return 'same';
}
export function compareSnapshots(previous,current){
  if(previous?.schema!==1||current?.schema!==1||!previous.sections||!current.sections||!parseVersion(previous.version)||!parseVersion(current.version))throw Error('Invalid contract snapshot');
  const changes=[];
  for(const section of new Set([...Object.keys(previous.sections),...Object.keys(current.sections)])){
    const a=previous.sections[section],b=current.sections[section];
    if(!a||!b||Array.isArray(a)||Array.isArray(b)||typeof a!=='object'||typeof b!=='object')throw Error(`Missing or invalid contract section: ${section}`);
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
      const kind=!Object.hasOwn(b,key)?'removed':!Object.hasOwn(a,key)?'added':!same(a[key],b[key])?'changed':null;
      if(kind)changes.push({section,key,kind,review:kind==='added'?'assess-addition':'potentially-breaking'});
    }
  }
  const transition=versionTransition(previous.version,current.version);
  const issues=transition==='invalid'?['Invalid version progression']:[];
  if(changes.length)issues.push(`${changes.length} public contract changes require explicit review`);
  return {schema:1,baselineVersion:previous.version,sourceVersion:current.version,transition,passed:!issues.length,releaseReady:false,freshnessVerified:false,issues,counts:Object.fromEntries(Object.entries(current.sections).map(([k,v])=>[k,Object.keys(v).length])),changes,baselineSha256:hash(JSON.stringify(canonical(previous))),candidateSha256:hash(JSON.stringify(canonical(current))),method:'Conservative contract equality review; no automatic assignability, behavioral compatibility, freshness or publication certification.'};
}
export function inspectContracts(dir,options={}){
  const previous=read(dir,'scripts/validation/compatibility-baseline.json');
  return compareSnapshots(previous,makeSnapshot(dir,options));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const args=process.argv.slice(2);
    if(args.length>1||args.length===1&&args[0]!=='--snapshot')throw Error('Usage: npm run audit:contracts -- [--snapshot]');
    const result=args.length?makeSnapshot(root):inspectContracts(root);
    console.log(JSON.stringify(result,null,2));if(!args.length&&!result.passed)process.exitCode=1;
  }catch(error){console.log(JSON.stringify({schema:1,passed:false,releaseReady:false,error:error.message},null,2));process.exitCode=1;}
}
