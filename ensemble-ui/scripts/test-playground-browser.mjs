import { createPlaygroundServer } from './playground/server.mjs';
import { readFileSync } from 'node:fs';
const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
let server,browser;
const errors=[];
try {
  const {default:puppeteer}=await import('puppeteer');
  server=createPlaygroundServer();
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  browser=await puppeteer.launch({headless:true,...(process.env.EUI_BROWSER_EXECUTABLE?{executablePath:process.env.EUI_BROWSER_EXECUTABLE}:{})});
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.setViewport({width:1440,height:1000});
  await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'load'});
  let timer,result;
  try{result=await Promise.race([page.evaluate(async()=>{const {runBrowserContracts}=await import('/playground/browser-contract.mjs');return runBrowserContracts();}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Playground browser contract timed out')),180000);})]);}finally{clearTimeout(timer);}
  result.passed=result.passed&&!errors.length;
  console.log(JSON.stringify({schema:1,sourceVersion:version,freshnessVerified:false,browser:await browser.version(),...result,browserErrors:errors},null,2));
  if(!result.passed)process.exitCode=1;
}catch(e){console.error(`Playground browser check failed: ${e.message}`);process.exitCode=1;}
finally{await browser?.close();if(server?.listening)await new Promise(ok=>server.close(ok));}
