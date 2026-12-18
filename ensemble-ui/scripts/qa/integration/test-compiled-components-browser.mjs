// Standalone opt-in gate. Requires a complete build and real Chromium.
import { createServer } from 'node:http';
import { readFile,realpath } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { resolve,sep,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceComponents } from '../../metadata/audit.mjs';
import { readCatalog } from '../../metadata/catalog.mjs';
import { readRecipes } from '../../metadata/example-reference.mjs';
import { verifyMetadata } from '../../metadata/verify.mjs';
import { buildPlayground } from '../../playground/catalog.mjs';
import { makeCompiledPlan } from './compiled-plan.mjs';
import { inspectCompiledReport } from './compiled-report.mjs';
import { withDeadline } from '../deadline.mjs';
import { launchDiagnosticBrowser } from '../browser-adapter.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const pkg=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));
const report={schema:1,sourceVersion:pkg.version,freshnessVerified:false,method:'Real compiled custom elements in separate fresh Chromium pages; two registration modes. Concrete rendered selectors, styled host initial render and update, nativeAttrs replacement, property/method presence, slot placement, selected behavior and removal/fresh remount and detached popup cleanup. Not exhaustive event/property behavior or resource-leak proof.',browser:null,tags:[],results:[],passed:false};
let server,browser;
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml'};
const files=new Map(['/scripts/qa/integration/compiled-fixture.mjs','/scripts/qa/integration/compiled-plan.mjs','/scripts/qa/deadline.mjs','/scripts/framework/native-fixture.mjs'].map(p=>[p,p.slice(1)]));files.set('/qa/card.svg','scripts/playground/card.svg');
try{
  const source=sourceComponents(root),catalog=readCatalog(root,source.map(c=>c.tag)),recipes=readRecipes(root,catalog,source);
  const manifest=JSON.parse(await readFile(resolve(root,'dist/metadata/manifest.json'),'utf8'));verifyMetadata(root,manifest);
  const plan=makeCompiledPlan(source,catalog,recipes),{module}=buildPlayground(root,source,manifest);report.tags=plan.map(r=>r.tag);
  // Refuse incomplete artifacts before launching Chromium.
  for(const p of ['loader/index.js','dist/ensemble-ui/ensemble-ui.css',...report.tags.map(t=>`dist/components/${t}.js`)])await readFile(resolve(root,p));
  const base=await realpath(root);
  server=createServer(async(req,res)=>{
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
    try{
      if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,headers).end();
      const requestedPath=decodeURIComponent(req.url.split('?')[0]);
      const path=['/fonts/HubotSans[slnt,wdth,wght].woff2'].includes(requestedPath)
          ? '/dist/ensemble-ui'+requestedPath : requestedPath;
      if (/\.(?:woff2?|ttf|otf|eot|ttc)$/i.test(path) && path !== '/dist/ensemble-ui/fonts/HubotSans[slnt,wdth,wght].woff2') return res.writeHead(404).end();
      if(path.includes('\\')||path.split('/').some(s=>s==='.'||s==='..'))return res.writeHead(404,headers).end();
      if(path==='/')return res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8'}).end(req.method==='HEAD'?undefined:'<!doctype html><html lang="en" dir="ltr" data-eui-scheme="light"><head><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/dist/ensemble-ui/ensemble-ui.css"></head><body><main style="display:block;width:960px;margin:20px"></main></body></html>');
      if(path==='/qa/recipes.mjs')return res.writeHead(200,{...headers,'Content-Type':mime['.mjs']}).end(req.method==='HEAD'?undefined:module);
      const relative=files.get(path)??(/^\/(?:dist|loader)\/[\w./\[\],-]+$/.test(path)&&mime[extname(path)]?path.slice(1):null);
      if(!relative)return res.writeHead(404,headers).end();
      const actual=await realpath(resolve(base,relative));if(!actual.startsWith(base+sep))return res.writeHead(404,headers).end();
      const bytes=await readFile(actual);res.writeHead(200,{...headers,'Content-Type':mime[extname(actual)]}).end(req.method==='HEAD'?undefined:bytes);
    }catch{res.writeHead(404,headers).end();}
  });
  browser=await launchDiagnosticBrowser(process.argv.slice(2));report.browser=await browser.version();
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  for(const mode of ['lazy','individual']){
    const page=await browser.newPage(),errors=[];let result;
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});page.on('requestfailed',r=>errors.push(`${r.url()}: ${r.failure()?.errorText}`));
    try{
      await page.setViewport({width:1280,height:900,deviceScaleFactor:1});await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
      await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'load'});
      result=await withDeadline(()=>page.evaluate(async({mode,plan})=>{
        const {runCompiledContracts}=await import('/scripts/qa/integration/compiled-fixture.mjs');const {recipes,factories}=await import('/qa/recipes.mjs');
        return runCompiledContracts(mode,plan,recipes,factories);
      },{mode,plan}),`compiled ${mode}`,300000);
    }catch(error){result={mode,passed:false,rows:[],stage:'browser execution',error:error.message};}
    finally{await page.close();}
    result.browserErrors=errors;if(errors.length)result.passed=false;report.results.push(result);
    console.error(`${result.passed?'PASS':'FAIL'} compiled ${mode}: ${result.rows.filter(r=>r.passed).length}/${plan.length}${result.passed?'':`; ${result.stage??'browser errors'}: ${result.error??errors.join('; ')}`}`);
  }
  report.passed=report.results.every(r=>r.passed);if(report.passed)report.summary=inspectCompiledReport(report,pkg.version,plan);
}catch(error){report.passed=false;report.error=error.message;console.error(`Compiled diagnostic failed: ${error.message}`);}
finally{try{await browser?.close();}catch(e){report.passed=false;report.cleanupError=e.message;}if(server?.listening)await new Promise(ok=>server.close(ok));}
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
