import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platform, arch, cpus } from 'node:os';
import { benchmarkOptions } from './performance/metrics.mjs';
import { resourceScenarios } from './performance/resource-fixture.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
    try{
        const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
        if(path==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end('<!doctype html><html lang="en" dir="ltr" data-eui-scheme="light"><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/dist/ensemble-ui/ensemble-ui.css"></head><body><main></main></body></html>');return;}
        const file=resolve(root,'.'+path);
        if(![resolve(root,'dist'),resolve(root,'loader')].some(dir=>file.startsWith(dir+sep))&&file!==resolve(root,'scripts/performance/resource-fixture.mjs')){res.writeHead(404).end();return;}
        const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
    }catch{res.writeHead(404).end();}
});
async function deadline(promise,label){
    let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`Timed out: ${label}`)),60000);})]);}finally{clearTimeout(timer);}
}
// Chromium process/isolate counters are advisory, not counts attributed solely to EUI.
async function snapshot(cdp){
    await cdp.send('HeapProfiler.collectGarbage');
    const dom=await cdp.send('Memory.getDOMCounters');
    const heap=await cdp.send('Runtime.getHeapUsage');
    return {documents:dom.documents,nodes:dom.nodes,jsEventListeners:dom.jsEventListeners,usedHeapBytes:heap.usedSize,totalHeapBytes:heap.totalSize};
}
let browser;
try{
    const settings=benchmarkOptions(process.argv.slice(2));
    const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
    await readFile(resolve(root,'loader/index.js'));
    const {default:puppeteer}=await import('puppeteer');
    browser=await puppeteer.launch({headless:true,...(process.env.PUPPETEER_EXECUTABLE_PATH?{executablePath:process.env.PUPPETEER_EXECUTABLE_PATH}:{})});
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
    const results=[];
    for(const scenario of resourceScenarios){
        const page=await browser.newPage(),errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
        page.on('response',res=>{if(res.status()>=400)errors.push(`${res.url()}: HTTP ${res.status()}`);});
        page.on('requestfailed',req=>errors.push(`${req.url()}: ${req.failure()?.errorText}`));
        try{
            await page.setViewport({width:1280,height:900,deviceScaleFactor:1});
            await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
            await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'load'});
            await deadline(page.evaluate(async()=>{const {defineCustomElements}=await import('/loader/index.js');await defineCustomElements(window);window.euiResourceFixture=await import('/scripts/performance/resource-fixture.mjs');}),`${scenario.name} setup`);
            const cycle=async label=>{
                try{
                    const result=await deadline(page.evaluate(s=>window.euiResourceFixture.resourceCycle(s),scenario),`${scenario.name} ${label}`);
                    if(errors.length)throw new Error(errors.join('\n'));
                    return result;
                }catch(error){throw new Error(`${scenario.name} ${label}: ${error.message}${errors.length?'\nBrowser errors: '+errors.join('\n'):''}`,{cause:error});}
            };
            for(let i=0;i<settings.warmups;i++)await cycle(`warmup ${i+1}`);
            const cdp=await page.createCDPSession();
            const baseline=await snapshot(cdp),samples=[];
            for(let i=0;i<settings.runs;i++){
                const cleanup=await cycle(`recorded cycle ${i+1}`);
                samples.push({cycle:i+1,...cleanup,...await snapshot(cdp)});
            }
            const final=samples.at(-1),delta=Object.fromEntries(Object.keys(baseline).map(key=>[key,final[key]-baseline[key]]));
            results.push({name:scenario.name,baseline,samples,delta,cleanupPassed:true});
            await cdp.detach();console.error(`Completed ${scenario.name}: ${settings.runs} cycles`);
        }finally{await page.close();}
    }
    console.log(JSON.stringify({schema:1,sourceVersion:pkg.version,artifactLabel:settings.label,freshnessVerified:false,
        environment:{node:process.version,browser:await browser.version(),platform:platform(),arch:arch(),cpu:cpus()[0]?.model,viewport:'1280x900@1',scheme:'light',direction:'ltr',reducedMotion:true},settings,
        method:'Separate page per popup path. Each cycle opens, explicitly closes, opens and removes host, reconnects same host, opens and removes host again. Forced GC before post-warmup baseline and after each recorded cycle. Connected portal/fixture checks are deterministic; CDP heap, node and listener counts are isolate/process-level advisory samples, not proof of leak freedom.',results},null,2));
}catch(error){console.error(`Browser resource audit failed: ${error.message}`);process.exitCode=1;}
finally{if(browser)await browser.close();if(server.listening)await new Promise(ok=>server.close(ok));}
