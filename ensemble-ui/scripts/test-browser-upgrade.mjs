// Native upgrade of server-authored markup. Separate from framework hydration and the approved native suite.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventory } from './_shared/api-contracts.mjs';
import { serverMarkup } from './framework/upgrade-fixture.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const fixtures=new Set(['scripts/framework/native-fixture.mjs','scripts/framework/upgrade-fixture.mjs'].map(file=>resolve(root,file)));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
    try {
        const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
        if(path==='/'){
            res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
            res.end(`<!doctype html><html lang="en" dir="ltr" data-eui-scheme="light"><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/dist/ensemble-ui/ensemble-ui.css"></head><body>${serverMarkup}</body></html>`);return;
        }
        const file=resolve(root,'.'+path);
        if(!fixtures.has(file)&&![resolve(root,'dist'),resolve(root,'loader')].some(dir=>file.startsWith(dir+sep))){res.writeHead(404).end();return;}
        const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
    } catch {res.writeHead(404).end();}
});
async function deadline(promise,label){
    let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`Timed out: ${label}`)),90000);})]);}finally{clearTimeout(timer);}
}
let browser;
try {
    const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
    const tags=Object.keys(inventory(root).components);
    // Fail explicitly instead of silently checking fewer than all source tags.
    for(const path of ['loader/index.js','dist/ensemble-ui/ensemble-ui.css',...tags.map(tag=>`dist/components/${tag}.js`)])await readFile(resolve(root,path));
    const {default:puppeteer}=await import('puppeteer');
    browser=await puppeteer.launch({headless:true,...(process.env.EUI_BROWSER_EXECUTABLE?{executablePath:process.env.EUI_BROWSER_EXECUTABLE}:{})});
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
    const results=[];
    for(const mode of ['lazy','individual']){
        const page=await browser.newPage(),errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
        page.on('response',response=>{if(response.status()>=400)errors.push(`${response.status()} ${response.url()}`);});
        page.on('requestfailed',request=>errors.push(`${request.url()}: ${request.failure()?.errorText}`));
        let result;
        try {
            await page.setViewport({width:1280,height:900,deviceScaleFactor:1});
            await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
            await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'load'});
            result=await deadline(page.evaluate(async ({mode,tags})=>{
                const fixture=await import('/scripts/framework/upgrade-fixture.mjs');
                return fixture.runUpgradeContracts(mode,tags);
            },{mode,tags}),mode);
        }catch(error){result={mode,passed:false,checks:[],stage:'browser execution',error:error.message};}
        finally {await page.close();}
        result.browserErrors=errors;
        if(errors.length)result.passed=false;
        results.push(result);
        console.error(`${result.passed?'PASS':'FAIL'} upgrade ${mode}: ${result.checks.length} completed contract groups${result.passed?'':`; ${result.stage??'browser errors'}: ${result.error??errors.join('; ')}`}`);
    }
    const passed=results.every(result=>result.passed);
    console.log(JSON.stringify({schema:1,sourceVersion:pkg.version,freshnessVerified:false,browser:await browser.version(),method:'Server-authored HTML parsed before registration; two fresh pages using lazy and individual registration. Native custom-element upgrade, not framework hydration.',tags,passed,results},null,2));
    if(!passed)process.exitCode=1;
}catch(error){console.error(`Native upgrade diagnostic failed: ${error.message}`);process.exitCode=1;}
finally{await browser?.close();if(server.listening)await new Promise(ok=>server.close(ok));}
