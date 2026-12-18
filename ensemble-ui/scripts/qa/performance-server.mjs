import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml'};
const modules=new Set(['scripts/performance/browser-fixture.mjs','scripts/performance/resource-fixture.mjs','scripts/performance/fixtures.mjs','scripts/qa/deadline.mjs','scripts/framework/native-fixture.mjs']);
const fonts=new Set(['/fonts/HubotSans[slnt,wdth,wght].woff2']);
export function performanceAssetPath(path){
  if(path.includes('\\')||path.split('/').some(s=>s==='.'||s==='..'))return null;
  if(fonts.has(path))return 'dist/ensemble-ui'+path;
  if (/\.(?:woff2?|ttf|otf|eot|ttc)$/i.test(path) && path !== '/dist/ensemble-ui/fonts/HubotSans[slnt,wdth,wght].woff2') return null;
  const file=path.slice(1);
  return modules.has(file)||(/^\/(?:dist|loader)\/[\w./\[\],-]+$/.test(path)&&mime[extname(path)])?file:null;
}
const html='<!doctype html><html lang="en" dir="ltr" data-eui-scheme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><link rel="stylesheet" href="/dist/ensemble-ui/ensemble-ui.css"><style>body{margin:0;background:var(--eui-surface,white);color:var(--eui-text,#222)}main{box-sizing:border-box;display:flex;flex-direction:column;gap:16px;margin:16px;min-width:0}main>section{min-width:0;display:grid;gap:12px}main>h1{font-size:20px;margin:0;font-weight:600}main>section>eui-input,main>section>eui-textarea,main>section>eui-chips,main>section>eui-datepicker{display:block;width:100%;max-width:440px}</style></head><body><main></main></body></html>';
export async function servePerformance(root){
  const base=await realpath(root);
  const server=createServer(async(req,res)=>{
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
    try{
      if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,headers).end();
      const path=decodeURIComponent(req.url.split('?')[0]);
      if(path==='/')return res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8'}).end(req.method==='HEAD'?undefined:html);
      const file=performanceAssetPath(path);if(!file)return res.writeHead(404,headers).end();
      const actual=await realpath(resolve(base,file));if(!actual.startsWith(base+sep))return res.writeHead(404,headers).end();
      const bytes=await readFile(actual);res.writeHead(200,{...headers,'Content-Type':mime[extname(actual)]}).end(req.method==='HEAD'?undefined:bytes);
    }catch{res.writeHead(404,headers).end();}
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  return {url:`http://127.0.0.1:${server.address().port}/`,close:()=>new Promise((ok,fail)=>server.close(e=>e?fail(e):ok()))};
}
