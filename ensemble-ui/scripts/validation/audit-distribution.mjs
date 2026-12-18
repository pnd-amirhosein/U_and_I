import { validPublicationIdentity } from '../_shared/publication-policy.mjs';
import { readFileSync, lstatSync, realpathSync } from 'node:fs';
import { join, relative, isAbsolute, sep, posix } from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspectFontBytes } from '../_shared/font-exclusion.mjs';
const ts = createRequire(import.meta.url)('typescript');
const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (dir, path) => JSON.parse(readFileSync(join(dir,path),'utf8'));
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const prepack = 'npm run build && npm run pack:check';
export const publishGuard = 'npm run verify:licenses && npm run verify:security';
// Only reviewed compiler-generated chunk names may vary. Static names stay exact.
export function normalizedPath(path) {
  return path.replace(/^(dist\/(?:cjs|esm)\/[\w.]+)-[\w-]{8}\.js$/, '$1-<hash>.js')
    .replace(/^(dist\/(?:ensemble-ui|components)\/p)-[\w-]{8}(\.entry)?\.js$/, '$1-<hash>$2.js');
}
export function inspectPack(root, pack, policy = read(root,'scripts/validation/distribution-policy.json')) {
  const pkg=read(root,'package.json'), issues=[], records=[], actual=new Map(), seen=new Set();
  if(policy.schema!==1 || !Array.isArray(policy.files) || !Array.isArray(policy.manifestFiles)) throw Error('Invalid distribution policy');
  if(pkg.name!==policy.packageName || !validPublicationIdentity(pkg) || pkg.scripts?.prepack!==prepack || pkg.scripts?.prepublishOnly!==publishGuard || pkg.scripts?.['pack:check']!=='node scripts/build/verify-package.mjs --pack') issues.push('Private distribution policy or lifecycle changed');
  if(!same(pkg.files,policy.manifestFiles)) issues.push('Manifest publication whitelist changed');
  if(pkg.bundleDependencies || pkg.bundledDependencies || pkg.workspaces) issues.push('Unexpected bundled dependencies or workspaces');
  if(!pack || pack.name!==pkg.name || pack.version!==pkg.version || !Array.isArray(pack.files) || !Number.isSafeInteger(pack.size) || pack.size<=0 || !Number.isSafeInteger(pack.unpackedSize) || pack.unpackedSize<=0) throw Error('Invalid npm pack identity or inventory');
  const canonicalRoot=realpathSync(root);
  for(const entry of pack.files) {
    const path=entry.path;
    if(typeof path!=='string' || path.includes('\\') || path.includes(':') || isAbsolute(path) || path.split('/').some(s=>!s||s==='.'||s==='..') || seen.has(path)) {issues.push(`Invalid or duplicate packed path: ${path}`);continue;}
    seen.add(path);
    const key=normalizedPath(path);actual.set(key,(actual.get(key)??0)+1);
    try {
      const target=join(root,path), local=relative(canonicalRoot,realpathSync(target));
      if(isAbsolute(local)||local==='..'||local.startsWith('..'+sep)||!lstatSync(target).isFile()||lstatSync(target).isSymbolicLink()||local.split(sep).join('/')!==path) throw Error('not a regular in-package file');
      const bytes=readFileSync(target);
      if(bytes.length!==entry.size) issues.push(`Packed size differs from local file: ${path}`);
      issues.push(...inspectFontBytes(path,bytes,{packed:true}));
      records.push({path,bytes:bytes.length,sha256:hash(bytes)});
    } catch(error) {issues.push(`Invalid packed file: ${path}: ${error.message}`);}
  }
  const expected=new Map();
  for(const row of policy.files) {
    if(typeof row.path!=='string'||!Number.isSafeInteger(row.count)||row.count<1||expected.has(row.path)) throw Error('Invalid reviewed path record');
    expected.set(row.path,row.count);
  }
  for(const [path,count] of actual) if(!expected.has(path)) issues.push(`Unreviewed packed path: ${path}`); else if(expected.get(path)!==count) issues.push(`Packed count changed: ${path} (${count}/${expected.get(path)})`);
  for(const path of expected.keys()) if(!actual.has(path)) issues.push(`Missing reviewed path: ${path}`);
  if(pack.entryCount!==records.length || pack.unpackedSize!==records.reduce((n,r)=>n+r.bytes,0)) issues.push('Pack counts or byte totals do not reconcile');
  // Check ordinary inline Markdown path links only (not headings, external URLs,
  // reference-style links, or full Markdown syntax). Repository-only paths should
  // be written as code and identified explicitly, not broken tarball links.
  for(const {path} of records.filter(row=>/\.md$/i.test(row.path))) {
    const text=readFileSync(join(root,path),'utf8');
    for(const match of text.matchAll(/\]\(([^)]+)\)/g)) {
      const target=match[1].split('#')[0];
      if(!target||/^[a-z][a-z0-9+.-]*:|^\/\//i.test(target))continue;
      if(!seen.has(posix.normalize(posix.join(posix.dirname(path),target)))) issues.push(`Missing packed Markdown link: ${path} -> ${target}`);
    }
  }
  const budgets=read(root,'scripts/performance/budgets.json').package;
  if(pack.size>budgets.tarballBytes || pack.unpackedSize>budgets.raw) issues.push('Package exceeds compressed or raw budget');
  records.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  return {schema:1,sourceVersion:pkg.version,passed:!issues.length,releaseReady:false,freshnessVerified:false,issues,entryCount:records.length,compressedBytes:pack.size,unpackedBytes:pack.unpackedSize,contentSha256:hash(JSON.stringify(records)),files:records,distribution:{mode:'local-development-only',registry:null,access:null,authorization:false}};
}
export function inspectBundleSignals(root, records) {
  const imports=new Map(), selfImports=new Map(), markers=new Map(), sourceMaps=[];
  const markerPatterns={'floating-ui':/https?:\/\/floating-ui\.com\/docs\//i,'stencil-runtime':/@stencil\/core|Stencil Client Runtime/i,'moment-family':/momentjs\.com|moment-jalaali|jalali-moment|jalaali-js/i,'tslib':/Copyright \(c\) Microsoft Corporation|\btslib\b/i};
  const add=(map,key,path)=>{if(!map.has(key))map.set(key,new Set());map.get(key).add(path);};
  for(const {path} of records) {
    if(/\.(?:mjs|cjs|js|d\.ts)$/.test(path)) {
      const text=readFileSync(join(root,path),'utf8');
      const source=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,false,path.endsWith('.d.ts')?ts.ScriptKind.TS:ts.ScriptKind.JS);
      const record=node=>{
        if(!node||!ts.isStringLiteralLike(node))return;
        const name=node.text;
        if(name==='@ilecy/ensemble-ui'||name.startsWith('@ilecy/ensemble-ui/'))add(selfImports,name,path);
        else if(!name.startsWith('.')&&!name.startsWith('/')&&!name.startsWith('node:'))add(imports,name,path);
      };
      function visit(node){
        if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node))record(node.moduleSpecifier);
        else if(ts.isImportTypeNode(node)&&ts.isLiteralTypeNode(node.argument))record(node.argument.literal);
        else if(ts.isImportEqualsDeclaration(node)&&ts.isExternalModuleReference(node.moduleReference))record(node.moduleReference.expression);
        else if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(node.expression)&&node.expression.text==='require')))record(node.arguments[0]);
        ts.forEachChild(node,visit);
      }
      visit(source);
      if(!path.endsWith('.d.ts')) for(const [name,pattern] of Object.entries(markerPatterns)) if(pattern.test(text)) add(markers,name,path);
    } else if(path.endsWith('.map')) {
      const map=read(root,path);
      if(!Array.isArray(map.sources)||map.sources.some(s=>typeof s!=='string')) throw Error(`Invalid source map: ${path}`);
      sourceMaps.push({path,sources:map.sources,thirdPartyPaths:map.sources.filter(s=>/(?:^|[\\/])node_modules[\\/]/.test(s)),embeddedSources:Array.isArray(map.sourcesContent)?map.sourcesContent.filter(s=>typeof s==='string').length:0});
    }
  }
  const rows=map=>[...map].sort(([a],[b])=>a.localeCompare(b)).map(([name,paths])=>({name,files:[...paths].sort()}));
  return {scope:'Lexical import and marker clues plus source-map paths; not an exhaustive SBOM, exact bundled versions, installed license texts, or redistribution approval.',externalSpecifiers:rows(imports),selfSpecifiers:rows(selfImports),textMarkers:rows(markers),sourceMaps,reviewStatus:'blocked'};
}
export function dryRunPack(root,npm=process.env.npm_execpath) {
  if(!npm) throw Error('Run via npm run audit:distribution or npm run pack:check');
  const result=spawnSync(process.execPath,[npm,'pack','--dry-run','--ignore-scripts','--offline','--json'],{cwd:root,encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024,windowsHide:true});
  if(result.error||result.status!==0) throw Error(`npm pack dry run failed: ${result.error?.message??result.stderr}`);
  const parsed=JSON.parse(result.stdout);
  if(!Array.isArray(parsed)||parsed.length!==1) throw Error('Expected exactly one npm pack inventory');
  return parsed[0];
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {const report=inspectPack(root,dryRunPack(root));report.bundleSignals=inspectBundleSignals(root,report.files);console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;}
  catch(error){console.log(JSON.stringify({schema:1,passed:false,releaseReady:false,error:error.message},null,2));process.exitCode=1;}
}
