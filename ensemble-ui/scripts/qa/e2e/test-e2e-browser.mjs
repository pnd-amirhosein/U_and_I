// Standalone opt-in gate. Requires a complete build and real Chromium.
import { createServer } from 'node:http';
import { readFile,realpath } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { resolve,sep,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceComponents } from '../../metadata/audit.mjs';
import { verifyMetadata } from '../../metadata/verify.mjs';
import { e2ePlan } from './e2e-plan.mjs';
import { inspectE2eReport } from './e2e-report.mjs';
import { executeWorkflow,selectionFailureEvidence } from './e2e-fixture.mjs';
import { withDeadline } from '../deadline.mjs';
import { launchDiagnosticBrowser } from '../browser-adapter.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const pkg=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));
const report={schema:1,sourceVersion:pkg.version,freshnessVerified:false,method:'Browser-driven pointer, keyboard and hover workflows; fresh page for every workflow in both registration modes. Setup and assertions use DOM APIs. Not exhaustive behavioral coverage.',browser:null,tags:[],results:[],passed:false};
let server,browser;
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml'};
const files=new Map(['/scripts/qa/deadline.mjs','/scripts/framework/native-fixture.mjs'].map(p=>[p,p.slice(1)]));
try{
  const source=sourceComponents(root);
  const manifest=JSON.parse(await readFile(resolve(root,'dist/metadata/manifest.json'),'utf8'));verifyMetadata(root,manifest);
  report.tags=source.map(r=>r.tag).sort();
  for(const scenario of e2ePlan)if(scenario.tags.some(t=>!report.tags.includes(t)))throw Error(`Unknown E2E tag: ${scenario.id}`);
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
      const relative=files.get(path)??(/^\/(?:dist|loader)\/[\w./\[\],-]+$/.test(path)&&mime[extname(path)]?path.slice(1):null);
      if(!relative)return res.writeHead(404,headers).end();
      const actual=await realpath(resolve(base,relative));if(!actual.startsWith(base+sep))return res.writeHead(404,headers).end();
      const bytes=await readFile(actual);res.writeHead(200,{...headers,'Content-Type':mime[extname(actual)]}).end(req.method==='HEAD'?undefined:bytes);
    }catch{res.writeHead(404,headers).end();}
  });
  browser=await launchDiagnosticBrowser(process.argv.slice(2));report.browser=await browser.version();
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  for(const mode of ['lazy','individual']){
    const result={mode,passed:false,scenarios:[]};report.results.push(result);
    for(const scenario of e2ePlan){
      const row={id:scenario.id,registered:0,passed:false,checks:[],trusted:null,browserErrors:[]};result.scenarios.push(row);
      let page;
      try{
        page=await browser.newPage();page.on('pageerror',e=>row.browserErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')row.browserErrors.push(m.text());});
        page.on('response',r=>{if(r.status()>=400)row.browserErrors.push(`${r.status()} ${r.url()}`);});page.on('requestfailed',r=>row.browserErrors.push(`${r.url()}: ${r.failure()?.errorText}`));
        await page.setViewport({width:1280,height:900,deviceScaleFactor:1});
        await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'load'});
        row.registered=await withDeadline(()=>page.evaluate(async({mode,tags})=>{const {registerNative}=await import('/scripts/framework/native-fixture.mjs');return registerNative(mode,tags,customElements,p=>import(p),window);},{mode,tags:report.tags}),`register ${mode}/${scenario.id}`,30000);
        row.trusted=await executeWorkflow(page,scenario.id,row.checks);row.passed=true;
      }catch(error){row.error=error.message;try{row.trusted=await page?.evaluate(()=>window.qa?.trusted??null);}catch{} if(page)try{const evidence=await withDeadline(()=>selectionFailureEvidence(page,scenario.id),'selection failure evidence',3000);if(evidence)row.diagnostics=evidence;}catch(e){row.diagnosticsError=e.message;} }
      finally{try{await page?.close();}catch(error){row.error=error.message;row.passed=false;}}
      if(row.browserErrors.length)row.passed=false;
      console.error(`${row.passed?'PASS':'FAIL'} ${mode}/${scenario.id}: ${row.checks.length}/${scenario.checks.length}${row.error?`; ${row.error}`:''}`);
    }
    result.passed=result.scenarios.every(r=>r.passed);
  }
  report.passed=report.results.every(r=>r.passed);if(report.passed)report.summary=inspectE2eReport(report,pkg.version,report.tags);
}catch(error){report.passed=false;report.error=error.message;console.error(`E2E diagnostic failed: ${error.message}`);}
finally{try{await browser?.close();}catch(e){report.passed=false;report.cleanupError=e.message;}if(server?.listening)await new Promise(ok=>server.close(ok));}
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
