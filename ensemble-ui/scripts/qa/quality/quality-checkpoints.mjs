// Local unsigned evidence. Fail closed when any checkpoint input has changed.
import assert from 'node:assert/strict';
import {existsSync,lstatSync,readFileSync,readdirSync,realpathSync,readlinkSync,mkdirSync,renameSync,writeFileSync} from 'node:fs';
import {join,relative,resolve} from 'node:path';
import {digest,inside} from './quality-provenance.mjs';
import {qualityArgs} from './quality-plan.mjs';
const slash=p=>p.replaceAll('\\','/');
// Hash actual bytes, not timestamps or lockfile claims. Internal npm links are
// recorded, not followed: their targets are already covered by the same tree.
export function workspaceFingerprint(root){
    root=realpathSync(root);const entries=[];
    function walk(path){
        const key=slash(relative(root,path)),s=lstatSync(path);
        if(s.isSymbolicLink()){
            const target=realpathSync(path);assert.ok(inside(root,target),`External workspace link: ${key}`);
            entries.push([key,'link',slash(relative(root,target))]);return;
        }
        if(s.isDirectory()){
            if(key)entries.push([key,'directory']);
            for(const n of readdirSync(path).sort())walk(join(path,n));
        }else{assert.ok(s.isFile(),`Unsupported workspace entry: ${key}`);entries.push([key,'file',digest(readFileSync(path)),s.mode&0o111]);}
    }
    walk(root);return {entries:entries.length,digest:digest(JSON.stringify(entries))};
}
export function writeCheckpoint(output,report,workspace,environment){
    assert.ok(report.stages.some(s=>s.id==='angular-build'&&s.passed),'Compilation checkpoint required');
    assert.ok(report.stages.every(s=>s.passed),'Cannot checkpoint an unsuccessful stage');
    const dir=join(output,'checkpoints');mkdirSync(dir,{recursive:true});assert.ok(lstatSync(dir).isDirectory()&&!lstatSync(dir).isSymbolicLink(),'Invalid checkpoint directory');
    const number=String(report.stages.length).padStart(3,'0');
    const file=join(dir,number+'.json');const temp=join(dir,number+'.tmp');
    const data={schema:1,report,workspace,environment};
    // Immutable numbered checkpoint; rename within same directory, never overwrite a committed checkpoint.
    assert.ok(!existsSync(file),'Checkpoint already exists');
    writeFileSync(temp,JSON.stringify(data,null,2)+'\n',{flag:'wx'});renameSync(temp,file);
}
export function latestCheckpoint(output){
    const dir=join(output,'checkpoints');assert.ok(lstatSync(dir,{throwIfNoEntry:false})?.isDirectory()&&!lstatSync(dir).isSymbolicLink(),'No completed compilation checkpoint; start a new isolated run');
    const entries=readdirSync(dir).filter(n=>/^\d{3}\.json$/.test(n)).sort();assert.ok(entries.length,'No completed compilation checkpoint');
    const path=join(dir,entries.at(-1));assert.ok(lstatSync(path).isFile(),'Invalid checkpoint file');
    const data=JSON.parse(readFileSync(path,'utf8'));assert.equal(data.schema,1);assert.equal(Number(entries.at(-1).slice(0,3)),data.report.stages.length,'Checkpoint sequence mismatch');return data;
}
export function verifyCheckpoint(data,{output,plan,workspace,environment,version,node,npm,platform}){
    const r=data.report;assert.equal(data.schema,1);assert.equal(r.schema,1);assert.equal(r.sourceVersion,version);assert.equal(r.node,node);assert.equal(r.npm,npm);assert.deepEqual(r.platform,platform);assert.equal(r.evidenceDirectory,output);
    assert.deepEqual(data.workspace,workspace,'Workspace bytes or dependency tree changed; start a new isolated run');assert.deepEqual(data.environment,environment,'Release environment changed; start a new isolated run');
    assert.ok(r.stages.length<=plan.length&&r.stages.some(s=>s.id==='angular-build'&&s.passed),'Incomplete compilation checkpoint');
    assert.deepEqual(r.stages.map(s=>s.id),plan.slice(0,r.stages.length).map(s=>s.id),'Checkpoint stage prefix differs');
    for(const [i,s] of r.stages.entries()){
        const expected=plan[i];assert.equal(s.passed,true);assert.equal(s.exitCode,0);assert.equal(s.signal,null);assert.equal(s.error,undefined);assert.equal(s.script,expected.script);assert.equal(s.app,expected.app);assert.deepEqual(s.args,qualityArgs(expected,{visualBaseline:r.references?.visualPath},output));
        for(const kind of ['stdout','stderr']){const file=join(output,`${s.id}.${kind}.log`);assert.ok(lstatSync(file).isFile(),`Missing ${s.id} ${kind}`);assert.equal(digest(readFileSync(file)),s[kind+'Sha256'],`${s.id} ${kind} changed`);}
    }
    return r;
}
// Preserve incomplete logs and visual output rather than overwrite or delete evidence.
export function archiveIncomplete(output,plan,completed){
    const names=['quality.json',...plan.slice(completed).flatMap(s=>[`${s.id}.stdout.log`,`${s.id}.stderr.log`]),...(plan.slice(completed).some(s=>s.id==='visual')?['visual']:[])];
    const pending=names.filter(n=>existsSync(join(output,n)));const cp=join(output,'checkpoints');
    const temps=readdirSync(cp).filter(n=>/^\d{3}\.tmp$/.test(n));
    if(!pending.length&&!temps.length)return null;
    const archive=join(output,'attempts');mkdirSync(archive,{recursive:true});assert.ok(!lstatSync(archive).isSymbolicLink(),'Invalid attempt archive');
    let i=1;while(existsSync(join(archive,String(i))))i++;const dest=join(archive,String(i));mkdirSync(dest);
    for(const n of pending){assert.ok(!lstatSync(join(output,n)).isSymbolicLink(),`Invalid incomplete evidence: ${n}`);renameSync(join(output,n),join(dest,n));}
    for(const n of temps){assert.ok(lstatSync(join(cp,n)).isFile());renameSync(join(cp,n),join(dest,n));}
    return dest;
}
