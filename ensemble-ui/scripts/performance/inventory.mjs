import { readFileSync, readdirSync, lstatSync, realpathSync, existsSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep, extname } from 'node:path';
import { sizeOf } from './metrics.mjs';

export function groupOf(path) {
  const parts=path.split('/');
  return parts[0]==='dist' && parts.length>2 ? parts.slice(0,2).join('/') : parts.length>1 ? parts[0] : 'package-root';
}
export function kindOf(path) {
  if (/\.map$/.test(path)) return 'source-map';
  if (/\.d\.[cm]?ts$/.test(path)) return 'declaration';
  if (/\.[cm]?js$/.test(path)) return 'javascript';
  if (/\.css$/.test(path)) return 'css';
  if (/\.(woff2?|ttf|otf)$/.test(path)) return 'font';
  return 'other';
}
function inside(root,path) {
  const rel=relative(root,path);
  return rel!=='' && !isAbsolute(rel) && rel!=='..' && !rel.startsWith('..'+sep);
}
export function inventory(root, paths) {
  root=realpathSync(root);
  if (!Array.isArray(paths)||!paths.length) throw new Error('Empty package inventory');
  const seen=new Set();
  const files=paths.map(path=>{
    if (typeof path!=='string'||path.includes('\\')||path.split('/').some(p=>!p||p==='.'||p==='..')||isAbsolute(path)||seen.has(path)) throw new Error(`Invalid or duplicate inventory path: ${path}`);
    seen.add(path);
    const file=resolve(root,path);
    if (!inside(root,file)||!inside(root,realpathSync(file))||!lstatSync(file).isFile()) throw new Error(`Invalid package file: ${path}`);
    return { path, group:groupOf(path), kind:kindOf(path), ...sizeOf(readFileSync(file)) };
  }).sort((a,b)=>a.path.localeCompare(b.path,'en'));
  const total={files:0,raw:0,gzip:0,brotli:0};
  const groups=Object.create(null), kinds=Object.create(null), hashes=new Map();
  const add=(obj,f)=>{obj.files++; for (const k of ['raw','gzip','brotli']) obj[k]+=f[k];};
  for (const f of files) {
    add(total,f);
    add(groups[f.group]??={files:0,raw:0,gzip:0,brotli:0},f);
    add(kinds[f.kind]??={files:0,raw:0,gzip:0,brotli:0},f);
    if (f.raw) {const same=hashes.get(f.sha256)??[];same.push(f);hashes.set(f.sha256,same);}
  }
  const duplicates=[...hashes.values()].filter(a=>a.length>1).map(a=>({bytesEach:a[0].raw,repeatedBytes:a[0].raw*(a.length-1),paths:a.map(f=>f.path)})).sort((a,b)=>b.repeatedBytes-a.repeatedBytes);
  return {total,groups,kinds,duplicates,duplicateRawBytes:duplicates.reduce((n,d)=>n+d.repeatedBytes,0),files};
}
export function iconInventory(root) {
  const dir=resolve(root,'packages/icons');
  const types={};
  for (const type of ['micro','mini','outline','solid']) {
    const files=readdirSync(resolve(dir,type),{withFileTypes:true}).filter(e=>e.isFile()&&extname(e.name)==='.svg');
    types[type]={count:files.length,raw:files.reduce((n,f)=>n+lstatSync(resolve(dir,type,f.name)).size,0)};
  }
  const index=readFileSync(resolve(dir,'index.ts'));
  const generated=resolve(dir,'generated');
  const split=existsSync(resolve(generated,'essential.ts'));
  const modules=split?['essential','micro','mini','outline','solid','manifest'].map(name=>{
    const bytes=readFileSync(resolve(generated,`${name}.ts`));
    return {name,entries:[...bytes.toString().matchAll(/^\s*'(?:micro|mini|outline|solid)\/[^']+':/gm)].length,...sizeOf(bytes)};
  }):[];
  const registry=split?Buffer.concat([index,...modules.filter(m=>m.name!=='manifest').map(m=>readFileSync(resolve(generated,`${m.name}.ts`)))]):index;
  const eager=split?['essential','manifest'].map(name=>readFileSync(resolve(generated,`${name}.ts`))).concat(readFileSync(resolve(dir,'lookup.ts'))):[];
  return {types,svgCount:Object.values(types).reduce((n,t)=>n+t.count,0),registryEntries:[...registry.toString().matchAll(/^\s*'(?:micro|mini|outline|solid)\/[^']+':/gm)].length,registry:sizeOf(registry),
    ...(split?{architecture:'essential-plus-type-modules',modules,eagerSource:sizeOf(Buffer.concat(eager)),registryMethod:'Concatenated source modules and compatibility aggregate; not a compiled bundle.'}:{architecture:'monolithic'})};
}

// Two independent key markers reduce false positives from code mentioning a name.
export function iconChunkGroups(source) {
  const groups=[];
  if(source.includes('mini/third-spinner')&&source.includes('micro/check-circle'))groups.push('essential');
  for(const type of ['micro','mini','outline','solid'])if(source.includes(`${type}/academic-cap`)&&source.includes(`${type}/archive-box`))groups.push(type);
  return groups;
}
