import { createServer } from 'node:http';
import { readFileSync, realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceComponents } from '../metadata/audit.mjs';
import { verifyMetadata } from '../metadata/verify.mjs';
import { buildPlayground } from './catalog.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml'};
const files=new Map([
  ['/','scripts/playground/index.html'],['/playground/app.mjs','scripts/playground/app.mjs'],['/playground/policy.mjs','scripts/playground/policy.mjs'],['/playground/styles.css','scripts/playground/styles.css'],['/playground/card.svg','scripts/playground/card.svg'],['/playground/example-renderer.mjs','scripts/metadata/example-renderer.mjs'],['/playground/browser-contract.mjs','scripts/playground/browser-contract.mjs'],['/metadata.json','dist/metadata/manifest.json'],
]);
// Only the explicitly listed assets and existing browser build directories are served.
export function allowedFile(path) {
  if(files.has(path)) return files.get(path);
  if(!/^\/(?:dist\/(?:esm|ensemble-ui|theme)|loader)\/[\w./\[\],-]+$/.test(path)||path.split('/').some(s=>s==='.'||s==='..')||!mime[extname(path)]||path.endsWith('.html')) return null;
  return path.slice(1);
}
export function createPlaygroundServer(projectRoot=root) {
  const manifest=JSON.parse(readFileSync(resolve(projectRoot,'dist/metadata/manifest.json'),'utf8'));
  verifyMetadata(projectRoot,manifest);
  const {module}=buildPlayground(projectRoot,sourceComponents(projectRoot),manifest);
  const base=realpathSync(projectRoot);
  for(const path of ['loader/index.mjs','dist/esm/loader.js','dist/ensemble-ui/ensemble-ui.css','dist/theme/themeRuntime.js']) {
    try{realpathSync(resolve(base,path));}catch{throw Error(`Missing browser build asset ${path}; run npm run build first.`);}
  }
  return createServer(async(req,res)=>{
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
    try {
      if(!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(req.headers.host??'')||!['GET','HEAD'].includes(req.method)) {res.writeHead(403,headers).end();return;}
      // Reject traversal before URL normalization.
      const raw=decodeURIComponent(req.url.split('?')[0]);
      if(raw.includes('\\')||raw.split('/').some(s=>s==='.'||s==='..')) {res.writeHead(404,headers).end();return;}
      if(raw==='/playground/recipes.mjs') {res.writeHead(200,{...headers,'Content-Type':mime['.mjs']});res.end(req.method==='HEAD'?undefined:module);return;}
      const relative=allowedFile(raw);
      if(!relative) {res.writeHead(404,headers).end();return;}
      const actual=realpathSync(resolve(base,relative));
      if(!actual.startsWith(base+sep)) {res.writeHead(404,headers).end();return;}
      const bytes=await readFile(actual);
      res.writeHead(200,{...headers,'Content-Type':mime[extname(actual)]});res.end(req.method==='HEAD'?undefined:bytes);
    } catch {res.writeHead(404,headers).end();}
  });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const port=Number(process.env.EUI_PLAYGROUND_PORT??4173);
  if(!Number.isInteger(port)||port<1||port>65535) throw Error('Invalid EUI_PLAYGROUND_PORT');
  const server=createPlaygroundServer();
  server.listen(port,'127.0.0.1',()=>console.log(`EUI Playground: http://127.0.0.1:${port}/`));
}
