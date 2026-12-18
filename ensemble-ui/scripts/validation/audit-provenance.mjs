// Evidence collection only. Never installs, downloads, rewrites or grants rights.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectLicenses } from './audit-licenses.mjs';
import { dryRunPack, inspectPack, inspectBundleSignals } from './audit-distribution.mjs';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const lf = bytes => bytes.toString('utf8').replace(/\r\n/g, '\n');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const variants = {micro:'16/solid', mini:'20/solid', outline:'24/outline', solid:'24/solid'};
const appNames = ['ensemble-angular','ensemble-angular-web','ensemble-react','ensemble-vue'];
const noticePattern = /^(?:licen[cs]e|copying|notice|copyright|third[-_ ]?party[-_ ]?notices?)(?:[._ -].*)?$/i;
const assetPattern = /\.(?:svg|png|jpe?g|ico|webp|gif|avif|woff2?|ttf|otf|pdf)$/i;
const codePattern = /\.(?:[cm]?[jt]sx?|scss|css|html|json|md)$/i;
function contained(base, target) {
  const rel=relative(base,target);return !isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep);
}
function regular(base, path) {
  try {const stat=lstatSync(path);return stat.isFile()&&!stat.isSymbolicLink()&&contained(realpathSync(base),realpathSync(path));}catch(error){if(error.code==='ENOENT'||error.code==='ENOTDIR')return false;throw error;}
}
function walk(base, path, issues) {
  const rows=[];
  for(const entry of readdirSync(path,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)) {
    const child=join(path,entry.name);
    if(entry.name==='eui-dev-fonts'||entry.name==='yekan-bakh.dev.css'||entry.name==='YekanBakhNoEn-VF.woff2')continue;
    if(entry.isSymbolicLink()){issues.push(`Unreviewed source link: ${relative(base,child).split(sep).join('/')}`);continue;}
    if(entry.isDirectory())rows.push(...walk(base,child,issues));
    else if(entry.isFile()&&(assetPattern.test(entry.name)||codePattern.test(entry.name))) {
      const bytes=readFileSync(child);rows.push({path:relative(base,child).split(sep).join('/'),kind:assetPattern.test(entry.name)?'asset':'source',sha256:digest(bytes),bytes:bytes.length});
    }
  }return rows;
}
export function compareIcons(root, assets, upstream) {
  const reference=upstream?realpathSync(upstream):null;
  const notice=reference&&regular(reference,join(reference,'LICENSE'))?digest(lf(readFileSync(join(reference,'LICENSE')))):null;
  const expectedNotice=digest(lf(readFileSync(join(root,'licenses/Heroicons-MIT.txt'))));
  const rows=[];
  for(const [path,asset] of Object.entries(assets).sort(([a],[b])=>a<b?-1:a>b?1:0)) {
    if(asset.group!=='heroicons-candidates'&&asset.group!=='additional-icons')continue;
    const parts=path.split('/'),variant=variants[parts[2]],name=parts[3];
    if(parts.length!==4||parts[0]!=='packages'||parts[1]!=='icons'||!variant||!/^[-a-z0-9]+\.svg$/.test(name))throw Error(`Invalid icon ledger path: ${path}`);
    const source=lf(readFileSync(join(root,path)));const matches=[], compared=[];
    // Compare both original and optimized tagged-tree representations. A mismatch
    // is not a legal conclusion or proof that the art is unrelated.
    if(reference&&asset.group==='heroicons-candidates')for(const folder of ['src','optimized']) {
      const candidate=`${folder}/${variant}/${name}`,target=join(reference,candidate);
      if(!regular(reference,target))continue;
      const text=lf(readFileSync(target));compared.push({path:candidate,sha256:digest(text)});if(text===source)matches.push(candidate);
    }
    rows.push({path,group:asset.group,sha256:digest(source),status:asset.group==='additional-icons'?'origin-required':!reference?'reference-not-supplied':matches.length?'exact-text-match':compared.length?'different-text':'reference-file-missing',compared,matches});
  }
  return {referenceSupplied:!!reference,referenceLicenseSha256:notice,localNoticeSha256:expectedNotice,licenseTextMatches:notice===expectedNotice,referenceIdentity:'Caller-supplied tree; verify tag/commit independently. Text match is evidence, not approval.',rows};
}
export function inspectInstalled(root, lock) {
  const rows=[];
  for(const [path,entry] of Object.entries(lock.packages??{}).sort(([a],[b])=>a<b?-1:a>b?1:0)) {
    if(!path)continue;
    if(!/^node_modules\/(?:@[^/]+\/)?[^/]+(?:\/node_modules\/(?:@[^/]+\/)?[^/]+)*$/.test(path)||path.includes('\\')||path.includes(':')||path.split('/').some(p=>p==='.'||p==='..'))throw Error(`Unsafe lock package path: ${path}`);
    const dir=join(root,path),manifest=join(dir,'package.json');
    const row={path,lockedVersion:entry.version??null,declaredLicense:entry.license??null,optional:entry.optional===true,devOnly:entry.dev===true,installedVersion:null,installedLicense:null,notices:[],status:'not-installed-or-linked'};
    if(regular(root,manifest)&&!lstatSync(dir).isSymbolicLink()&&relative(realpathSync(root),realpathSync(dir)).split(sep).join('/')===path) {
      const pkg=json(manifest);row.installedVersion=pkg.version??null;row.installedLicense=typeof pkg.license==='string'?pkg.license:null;
      for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)) {
        if(!noticePattern.test(entry.name)||!entry.isFile()||!regular(dir,join(dir,entry.name)))continue;
        const bytes=readFileSync(join(dir,entry.name));row.notices.push({file:entry.name,sha256:digest(lf(bytes)),bytes:bytes.length});
      }
      row.status=pkg.version!==row.lockedVersion?'version-mismatch':row.notices.length?'notice-candidates-found':'notice-not-found';
    }rows.push(row);
  }return rows;
}
export function collectProvenance(root=ROOT,{upstream,pack=true}={}) {
  const licensing=inspectLicenses(root),issues=[...licensing.issues];
  const icons=compareIcons(root,licensing.assets,upstream),dependencies=inspectInstalled(root,json(join(root,'package-lock.json')));
  const sources=[];for(const folder of ['src','packages'])sources.push(...walk(root,join(root,folder),issues));
  const showcases=[];for(const name of appNames) {
    const app=join(dirname(root),name),files=[];
    if (!lstatSync(app,{throwIfNoEntry:false})) { showcases.push({name,available:false,files}); continue; }
    for(const folder of ['src','public']){try{if(lstatSync(join(app,folder)).isDirectory())files.push(...walk(app,join(app,folder),issues));}catch(error){if(error.code!=='ENOENT')throw error;}}
    if(!files.length)issues.push(`Missing showcase source inventory: ${name}`);
    showcases.push({name,available:true,files});
  }
  let distribution=null;
  if(pack){const report=inspectPack(root,dryRunPack(root));issues.push(...report.issues);distribution={contentSha256:report.contentSha256,entryCount:report.entryCount,signals:inspectBundleSignals(root,report.files)};}
  const counts=rows=>Object.fromEntries([...new Set(rows.map(r=>r.status))].sort().map(key=>[key,rows.filter(r=>r.status===key).length]));
  return {schema:1,sourceVersion:licensing.sourceVersion,integrityPassed:issues.length===0,releaseReady:false,scope:'Read-only evidence, no legal approval, installed-byte attestation or exhaustive SBOM. Private font and development notice excluded from source file report.',issues,blockers:licensing.blockers,icons:{...icons,counts:counts(icons.rows)},installedDependencies:{counts:counts(dependencies),rows:dependencies},sourceInventory:{files:sources,showcases},distribution};
}
if(process.argv[1]&&realpathSync(process.argv[1])===realpathSync(fileURLToPath(import.meta.url))) {
  try {const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--heroicons'&&args[1]))throw Error('Usage: npm run --silent audit:provenance -- [--heroicons <local tagged tree>]');const report=collectProvenance(ROOT,{upstream:args[1]});console.log(JSON.stringify(report,null,2));if(!report.integrityPassed)process.exitCode=1;}
  catch(error){console.error(error.message);process.exitCode=1;}
}
