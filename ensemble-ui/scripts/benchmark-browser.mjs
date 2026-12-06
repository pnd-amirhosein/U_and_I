import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platform, arch, cpus } from 'node:os';
import { benchmarkOptions, summarizeSamples } from './performance/metrics.mjs';
import { scenarios } from './performance/browser-fixture.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff'};
const server=createServer(async(req,res)=>{
  try {
    const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(path==='/') {res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end('<!doctype html><html lang="en" dir="ltr" data-eui-scheme="light"><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/dist/ensemble-ui/ensemble-ui.css"></head><body><main></main></body></html>');return;}
    const file=resolve(root,'.'+path);
    const allowed=[resolve(root,'dist'),resolve(root,'loader')].some(dir=>file.startsWith(dir+sep))||['browser-fixture.mjs','fixtures.mjs'].some(name=>file===resolve(root,'scripts/performance',name));
    if(!allowed){res.writeHead(404).end();return;}
    const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
  } catch {res.writeHead(404).end();}
});
let browser;
async function deadline(promise,label) {
  let timer;
  try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`Timed out: ${label}`)),60000);})]);}
  finally{clearTimeout(timer);}
}
try {
  const settings=benchmarkOptions(process.argv.slice(2));
  const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
  await readFile(resolve(root,'loader/index.js'));
  const {default:puppeteer}=await import('puppeteer');
  browser=await puppeteer.launch({headless:true,...(process.env.PUPPETEER_EXECUTABLE_PATH?{executablePath:process.env.PUPPETEER_EXECUTABLE_PATH}:{})});
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  const results=[];
  for(const scenario of scenarios) {
    const page=await browser.newPage();const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',res=>{if(res.status()>=400)errors.push(`${res.url()}: HTTP ${res.status()}`);});
    page.on('requestfailed',req=>errors.push(`${req.url()}: ${req.failure()?.errorText}`));
    try {
      await page.setViewport({width:1280,height:900,deviceScaleFactor:1});
      await page.setCacheEnabled(false);
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
      await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'load'});
      const setupMs=await deadline(page.evaluate(async()=>{
        const start=performance.now();const {defineCustomElements}=await import('/loader/index.js');await defineCustomElements(window);
        window.euiBenchmark=await import('/scripts/performance/browser-fixture.mjs');
        return performance.now()-start;
      }),`${scenario.name} setup`);
      const sample=()=>deadline(page.evaluate(({name,size})=>window.euiBenchmark.runSample(name,size),scenario),`${scenario.name}/${scenario.size}`);
      const cold=await sample();
      const resources=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>({path:new URL(r.name).pathname,decodedBytes:r.decodedBodySize,encodedBytes:r.encodedBodySize})));
      for(let i=0;i<settings.warmups;i++)await sample();
      const samples=[];for(let i=0;i<settings.runs;i++)samples.push(await sample());
      if(errors.length)throw new Error(errors.join('\n'));
      results.push({...scenario,setupMs,cold,resources,measurements:Object.fromEntries(['mountMs','updateMs','documentElements','fixtureElements'].map(key=>[key,summarizeSamples(samples.map(s=>s[key]))]))});
      console.error(`Completed ${scenario.name}/${scenario.size}`);
    } finally {await page.close();}
  }
  console.log(JSON.stringify({schema:1,sourceVersion:pkg.version,artifactLabel:settings.label,freshnessVerified:false,
    environment:{node:process.version,browser:await browser.version(),platform:platform(),arch:arch(),cpu:cpus()[0]?.model,viewport:'1280x900@1',scheme:'light',direction:'ltr',reducedMotion:true},settings,
    method:'One fresh page per scenario; cold first sample then warmups and recorded samples in same document. Mount/update include two animation frames, not pure CPU or network timings. Resources include localhost fixture and CSS, uncompressed. DOM counts exclude shadow DOM. Cleanup after each sample.',results},null,2));
} catch(error){console.error(`Browser benchmark failed: ${error.message}\nBuild first, then install compatible Chrome with npx puppeteer browsers install chrome if needed. PUPPETEER_EXECUTABLE_PATH may select existing Chrome.`);process.exitCode=1;}
finally{if(browser)await browser.close();if(server.listening)await new Promise(ok=>server.close(ok));}
