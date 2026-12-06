import { performance } from 'node:perf_hooks';
import { platform, arch, cpus } from 'node:os';
import { readFileSync } from 'node:fs';
import { parseStyleString } from '../packages/core/utils/helpers/parseStyle';
import { getNativeAttributes } from '../packages/core/utils/helpers/nativeAttributes';
import { inheritIconPaint } from '../src/components/icon/iconPaint';
import { benchmarkOptions, summarizeSamples } from './performance/metrics.mjs';

const settings = benchmarkOptions(process.argv.slice(2));
const size = 10000;
const styles = Array.from({length:size}, (_,i)=>`color:red; width:${i}px; --Accent:blue; transform:translateX(2px); background-image:url("data:image/svg+xml;a:b")`);
const attributes = [{name:'class',value:'demo'},{name:'value-mode',value:'controlled'},{name:'title',value:'Example'},{name:'aria-label',value:'Field'},{name:'data-test',value:'control'}];
const svg = readFileSync(new URL('../packages/icons/micro/check.svg',import.meta.url),'utf8');
const expectedPaint = svg.replace(/^<svg\b[^>]*>/, root=>root.replace(/\sfill="none"/,' fill="currentColor"')).replace(/(\s)(fill|stroke)="(?:#0f172a|#111827|black)"/gi,(_,space:string,attribute:string)=>`${space}${attribute}="${attribute.toLowerCase()==='stroke'?'currentColor':'inherit'}"`);
const results: unknown[]=[];
function measure(name:string,operation:()=>number,expected:number) {
    const samples:number[]=[];
    for(let i=-settings.warmups;i<settings.runs;i++) {
        const start=performance.now();const result=operation();const elapsed=performance.now()-start;
        if(result!==expected)throw new Error(`${name}: expected ${expected}, got ${result}`);
        if(i>=0)samples.push(elapsed);
    }
    results.push({name,size,expected,unit:'ms',...summarizeSamples(samples)});
}
measure('style-repeated',()=>{let n=0;for(let i=0;i<size;i++)if(parseStyleString(styles[i%8])?.width===`${i%8}px`)n++;return n;},size);
measure('style-unique',()=>{let n=0;for(let i=0;i<size;i++)if(parseStyleString(styles[i])?.width===`${i}px`)n++;return n;},size);
measure('native-attributes',()=>{let n=0;for(let i=0;i<size;i++) {const a=getNativeAttributes(attributes,['valueMode','defaultValue','disabled','readonly','validationDisplay','nativeAttrs']);if(a.title==='Example'&&a['value-mode']===undefined&&Object.keys(a).length===3)n++;}return n;},size);
measure('icon-paint-repeated',()=>{let n=0;for(let i=0;i<size;i++)if(inheritIconPaint(svg,'check','micro')===expectedPaint)n++;return n;},size);
console.log(JSON.stringify({schema:1,sourceVersion:JSON.parse(readFileSync('package.json','utf8')).version,environment:{node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model},settings,method:'Source helper elapsed time, 10000 calls per sample, fixture creation excluded; output checked, no DOM or framework timing. Unique style case intentionally churns cache.',results},null,2));
