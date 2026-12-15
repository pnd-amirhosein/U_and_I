// Run after a complete fresh build. Independent of the mandatory a11y smoke.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withDeadline } from '../deadline.mjs';
import { launchDiagnosticBrowser } from '../browser-adapter.mjs';
import { inventory } from '../../_shared/api-contracts.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const fixtures=new Set(['scripts/framework/native-fixture.mjs','scripts/qa/deadline.mjs'].map(file=>resolve(root,file)));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
    try {
        const requestedPath=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
      const path=['/fonts/HubotSans[slnt,wdth,wght].woff2'].includes(requestedPath)
          ? '/dist/ensemble-ui'+requestedPath : requestedPath;
      if (/\.(?:woff2?|ttf|otf|eot|ttc)$/i.test(path) && path !== '/dist/ensemble-ui/fonts/HubotSans[slnt,wdth,wght].woff2') return res.writeHead(404).end();
        if(path==='/'){
            res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
            res.end('<!doctype html><html lang="en" dir="ltr" data-eui-scheme="light"><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/dist/ensemble-ui/ensemble-ui.css"></head><body><main></main></body></html>');return;
        }
        const file=resolve(root,'.'+path);
        if(!fixtures.has(file)&&![resolve(root,'dist'),resolve(root,'loader')].some(dir=>file.startsWith(dir+sep))){res.writeHead(404).end();return;}
        const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
    } catch {res.writeHead(404).end();}
});
let browser;
try {
    const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
    const tags=Object.keys(inventory(root).components);
    // Fail explicitly instead of silently checking fewer than all source tags.
    for(const path of ['loader/index.js','dist/ensemble-ui/ensemble-ui.css',...tags.map(tag=>`dist/components/${tag}.js`)])await readFile(resolve(root,path));
    browser=await launchDiagnosticBrowser(process.argv.slice(2));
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
            result=await withDeadline(()=>page.evaluate(async ({mode,tags})=>{
                const fixture=await import('/scripts/framework/native-fixture.mjs');
                return fixture.runNativeContracts(mode,tags);
            },{mode,tags}),`native ${mode}`,90000);
        }catch(error){result={mode,passed:false,checks:[],stage:'browser execution',error:error.message};}
        finally {await page.close();}
        result.browserErrors=errors;
        if(errors.length)result.passed=false;
        results.push(result);
        console.error(`${result.passed?'PASS':'FAIL'} native ${mode}: ${result.checks.length} completed contract groups${result.passed?'':`; ${result.stage??'browser errors'}: ${result.error??errors.join('; ')}`}`);
    }
    const passed=results.every(result=>result.passed);
    console.log(JSON.stringify({schema:1,sourceVersion:pkg.version,freshnessVerified:false,browser:await browser.version(),method:'Separate fresh pages; lazy loader and individual generated custom-element entrypoints. Representative rendered controls, not exhaustive component or cross-browser coverage.',tags,passed,results},null,2));
    if(!passed)process.exitCode=1;
}catch(error){console.error(`Native contract diagnostic failed: ${error.message}`);process.exitCode=1;}
finally{await browser?.close();if(server.listening)await new Promise(ok=>server.close(ok));}
