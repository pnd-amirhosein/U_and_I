import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {digest} from '../quality/quality-provenance.mjs';
// npm's regular-file ustar output only. Reject special entries and extensions
// rather than silently accepting an archive that this verifier cannot interpret.
export function verifyTarball(bytes,expected){
    const raw=gunzipSync(bytes,{maxOutputLength:64*1024*1024}),entries=[];let cursor=0,ended=false;
    const str=(b,start,end)=>b.subarray(start,end).toString('utf8').replace(/\0.*$/s,'');
    const oct=(b,start,end)=>{const s=str(b,start,end).trim();assert.ok(/^[0-7]+$/.test(s),'Invalid tar numeric field');return parseInt(s,8);};
    while(cursor+512<=raw.length){
        const h=raw.subarray(cursor,cursor+512);cursor+=512;
        if(h.every(b=>b===0)){assert.ok(raw.length-cursor>=512&&raw.subarray(cursor).every(b=>b===0),'Invalid tar terminator');ended=true;break;}
        const checksum=h.reduce((n,b,i)=>n+(i>=148&&i<156?32:b),0);assert.equal(checksum,oct(h,148,156),'Tar checksum mismatch');
        assert.ok(h[156]===0||h[156]===48,'Unsupported tar entry type');
        const prefix=str(h,345,500),name=(prefix?prefix+'/':'')+str(h,0,100);assert.ok(name.startsWith('package/'),'Unexpected tar root');
        const key=name.slice(8);assert.ok(key&&!key.includes('\\')&&!key.split('/').some(s=>!s||s==='.'||s==='..')&&!key.includes(':'),'Unsafe tar path');
        const size=oct(h,124,136);assert.ok(Number.isSafeInteger(size)&&size>=0&&cursor+Math.ceil(size/512)*512<=raw.length,'Invalid tar size');
        entries.push([key,digest(raw.subarray(cursor,cursor+size))]);cursor+=Math.ceil(size/512)*512;
    }
    assert.ok(ended,'Missing tar terminator');entries.sort(([a],[b])=>a<b?-1:a>b?1:0);assert.deepEqual(entries,expected.entries,'Tarball contents differ from verified package');
    return {files:entries.length,packageDigest:expected.digest,sha256:digest(bytes),bytes:bytes.length};
}
