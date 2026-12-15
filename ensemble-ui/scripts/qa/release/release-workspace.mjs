import assert from 'node:assert/strict';
import {copyFileSync,lstatSync,mkdirSync,readdirSync,realpathSync} from 'node:fs';
import {join,relative,resolve,dirname,basename} from 'node:path';
import {fingerprint,inside} from '../quality/quality-provenance.mjs';
import {isLocalDevelopmentFontPath} from '../../_shared/font-exclusion.mjs';
import {cleanOutputs} from '../quality/quality-plan.mjs';
export const projects=['ensemble-ui','ensemble-angular','ensemble-angular-web','ensemble-react','ensemble-vue'];
const slash=p=>p.replaceAll('\\','/');
// Allow canonical project roots, not arbitrary developer files or secret .env files.
export function sourcePaths(repo){
    const files=[];
    function walk(path){
        const key=slash(relative(repo,path)),s=lstatSync(path);assert.ok(!s.isSymbolicLink(),`Source link not allowed: ${key}`);
        if(s.isDirectory())for(const n of readdirSync(path).sort()){
            if(['node_modules','.git','.angular','.vite','.cache','.stencil','.idea','.vscode','coverage'].includes(n)||/^\.env(?:\.|$)/i.test(n))continue;
            const child=join(path,n),rel=slash(relative(repo,child));
            if(isLocalDevelopmentFontPath(rel))continue;
            if(cleanOutputs.some(o=>rel===`ensemble-ui/${o}`)||rel==='ensemble-ui/src/components.d.ts')continue;
            walk(child);
        }else{assert.ok(s.isFile(),`Unsupported source entry: ${key}`);files.push(key);}
    }
    for(const app of projects){
        const root=join(repo,app);assert.ok(lstatSync(root).isDirectory()&&!lstatSync(root).isSymbolicLink(),`Missing project: ${app}`);
        for(const n of readdirSync(root).sort()){
            const dirs=app==='ensemble-ui'?['src','packages','angular-build','scripts','docs','licenses']:['src','public'];
            const regular=/^(?:package(?:-lock)?\.json|.*tsconfig.*\.json|tsconfig.*\.json|angular\.json|stencil\.config\.ts|vite\.config\.[jt]s|eslint\.config\.[jm]s|karma\.conf\.[jt]s|.*\.html|.*\.md|LICENSE|\.npmrc|\.editorconfig|\.gitignore|\.prettierrc\.json)$/i.test(n);
            if(dirs.includes(n)||regular)walk(join(root,n));
        }
        for(const n of ['package.json','package-lock.json'])assert.ok(files.includes(`${app}/${n}`),`Missing ${app}/${n}`);
    }
    return files.sort();
}
export function originalFingerprint(repo){return fingerprint(repo,sourcePaths(repo));}
export function externalDirectory(repo,path,{existing=false}={}){
    const parent=realpathSync(dirname(resolve(path))),target=join(parent,basename(path));
    assert.ok(!inside(realpathSync(repo),target)&&!inside(target,realpathSync(repo)),'Release directory must be outside and not contain the source repository');
    if(existing){assert.ok(lstatSync(target).isDirectory()&&!lstatSync(target).isSymbolicLink(),'Invalid release directory');assert.equal(realpathSync(target),target);}
    else assert.ok(!lstatSync(target,{throwIfNoEntry:false}),'Release output already exists; use resume or a new directory');
    return target;
}
export function copyWorkspace(repo,destination,expected=originalFingerprint(repo)){
    mkdirSync(destination);
    for(const [key] of expected.entries){const from=join(repo,key),to=join(destination,key);assert.ok(lstatSync(from).isFile()&&inside(realpathSync(repo),realpathSync(from)),`Invalid source file: ${key}`);mkdirSync(dirname(to),{recursive:true});copyFileSync(from,to);}
    assert.deepEqual(originalFingerprint(destination),expected,'Workspace copy differs');assert.deepEqual(originalFingerprint(repo),expected,'Original source changed during copy');
    return expected;
}
