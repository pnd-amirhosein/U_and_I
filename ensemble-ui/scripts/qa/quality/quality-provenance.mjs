import assert from 'node:assert/strict';
import {lstatSync, readFileSync, readdirSync, realpathSync} from 'node:fs';
import {join, relative, resolve, sep, isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {isLocalDevelopmentFontPath} from '../../_shared/font-exclusion.mjs';
import {cleanOutputs} from './quality-plan.mjs';
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const posix=p=>p.replaceAll('\\','/');
const sort=(a,b)=>a<b?-1:a>b?1:0;
export const inside=(base,target)=>{const r=relative(base,target);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep));};
function* walk(base,path,exclude){
    const key=posix(relative(base,path));if(exclude(key))return;
    const s=lstatSync(path);assert.ok(!s.isSymbolicLink(),`Unexpected symlink in fingerprint: ${key}`);
    if(s.isDirectory())for(const name of readdirSync(path).sort(sort))yield* walk(base,join(path,name),exclude);
    else{assert.ok(s.isFile(),`Not a regular file: ${key}`);yield key;}
}
export function fingerprint(base,paths){
    const unique=[...new Set(paths)].sort(sort);assert.equal(unique.length,paths.length,'Duplicate fingerprint path');assert.ok(unique.length,'Empty fingerprint');
    const entries=unique.map(p=>{assert.ok(p&&!p.includes('\\')&&p===posix(relative(base,resolve(base,p)))&&inside(base,resolve(base,p)),`Unsafe fingerprint path: ${p}`);const file=join(base,p);assert.ok(lstatSync(file).isFile()&&inside(realpathSync(base),realpathSync(file)),`Invalid fingerprint file: ${p}`);return [p,digest(readFileSync(file))];});
    return {files:entries.length,digest:digest(JSON.stringify(entries)),entries};
}
// Generated declarations/wrappers and compiled distributions are outputs, not
// canonical inputs. Generated token/icon sources are hashed after assets stage.
export function sourceFingerprint(root){
    const base=resolve(root,'..');const producer='ensemble-ui/';
    const skip=p=>isLocalDevelopmentFontPath(p)||['ensemble-ui/packages/react','ensemble-ui/packages/vue','ensemble-ui/angular-build/src/generated','ensemble-ui/scripts/metadata/generated','ensemble-ui/src/components.d.ts'].some(x=>p===x||p.startsWith(x+'/'));
    const paths=[];
    for(const dir of ['src','packages','angular-build','scripts','docs'])paths.push(...walk(base,join(root,dir),skip));
    for(const name of readdirSync(root).filter(n=>n==='.npmrc'||n==='package.json'||n==='package-lock.json'||n==='stencil.config.ts'||n.endsWith('tsconfig.json')))paths.push(producer+name);
    for(const app of ['ensemble-angular','ensemble-angular-web','ensemble-react','ensemble-vue']){
        const dir=join(base,app);if(!lstatSync(dir,{throwIfNoEntry:false}))continue;for(const n of readdirSync(dir).filter(n=>['src','public','package.json','package-lock.json','angular.json','index.html','react-contracts.html','vue-contracts.html','.npmrc'].includes(n)||/^(vite\.config|karma\.conf|tsconfig)/.test(n)))paths.push(...walk(base,join(dir,n),isLocalDevelopmentFontPath));
    }
    return fingerprint(base,paths);
}
export function assertClean(root){for(const dir of cleanOutputs)assert.ok(!lstatSync(join(root,dir),{throwIfNoEntry:false}),`Output survived clean: ${dir}`);}
export function packFingerprint(root,npm){
    const r=spawnSync(process.execPath,[npm,'pack','--dry-run','--offline','--ignore-scripts','--json','--loglevel=error'],{cwd:root,encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024,windowsHide:true});
    assert.ok(!r.error&&r.status===0&&!r.signal,`Pack inventory failed: ${r.error?.message??r.stderr??r.status}`);
    const rows=JSON.parse(r.stdout);assert.equal(rows.length,1);const pack=rows[0];const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
    assert.equal(pack.name,pkg.name);assert.equal(pack.version,pkg.version);
    const fp=fingerprint(root,pack.files.map(f=>f.path));return {...fp,version:pkg.version};
}
export function assertFingerprint(before,after,label){assert.equal(after?.files,before.files,`${label} file inventory changed`);assert.equal(after?.digest,before.digest,`${label} bytes changed`);}
