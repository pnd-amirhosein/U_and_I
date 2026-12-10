// Targeted host-attribute incident guard plus byte inventory of the browser distribution.
// Not a proof that every compiled file was generated from current source.
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
const helper='packages/core/utils/helpers/nativeAttributes.ts';
const families=['dist/esm','dist/components','dist/ensemble-ui','dist/packages'];
const signature=/\[\s*(['"])class\1\s*,\s*(?:(['"])style\2\s*,\s*)?(['"])styleValue\3\s*,\s*(['"])nativeAttrs\4\s*(?:,\s*(['"])ref\5\s*,\s*(['"])key\6\s*)?\]/g;
const posix=p=>p.replaceAll('\\','/');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function* walk(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const path=join(dir,entry.name);
    if(entry.isDirectory())yield* walk(path);
    else if(entry.isFile())yield path;
    else throw Error(`Unexpected non-file build entry: ${path}`);
  }
}
export function inspectBrowserBuild(root){
  const report={schema:1,sourceVersion:null,freshnessVerified:false,passed:false,source:null,families:[],artifactDigest:null,artifactFiles:0,scope:'Targeted host-style and ref/key helper signature and hash of dist/loader bytes; not comprehensive source-to-build provenance.'};
  try{
    const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));report.sourceVersion=pkg.version;
    const scan=(file,bytes)=>{const matches=[...bytes.toString('utf8').matchAll(signature)];return {file,old:matches.filter(m=>!(m[2]&&m[5]&&m[6])).length,corrected:matches.filter(m=>!!(m[2]&&m[5]&&m[6])).length,sha256:hash(bytes)};};
    report.source=scan(helper,readFileSync(join(root,helper)));
    const manifest=JSON.parse(readFileSync(join(root,'dist/metadata/manifest.json'),'utf8'));
    if(manifest.packageVersion!==pkg.version)throw Error('Metadata version mismatch; complete a fresh build');
    for(const file of ['loader/index.js','dist/ensemble-ui/ensemble-ui.css',...Object.keys(manifest.components).map(t=>`dist/components/${t}.js`)])if(!readFileSync(join(root,file)).length)throw Error(`Empty build file: ${file}`);
    for(const dir of families){
      const files=[];
      for(const path of walk(join(root,dir)))if(/\.(?:mjs|cjs|js)$/.test(path)){
        const row=scan(posix(relative(root,path)),readFileSync(path));if(row.old||row.corrected)files.push(row);
      }
      report.families.push({dir,files,passed:files.some(f=>f.corrected>0)&&files.every(f=>f.old===0)});
    }
    const entries=[...walk(join(root,'dist')),...walk(join(root,'loader'))].map(path=>[posix(relative(root,path)),hash(readFileSync(path))]).sort(([a],[b])=>a<b?-1:a>b?1:0);
    report.artifactFiles=entries.length;report.artifactDigest=hash(JSON.stringify(entries));
    report.passed=report.source.corrected>0&&report.source.old===0&&report.families.every(f=>f.passed);
    if(!report.passed)report.error='Host-attribute helper signature is old or unrecognized; inspect before running browsers';
  }catch(error){report.error=error.message;}
  return report;
}
