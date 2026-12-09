// Keep the accepted Puppeteer diagnostics as the default. Playwright is an
// explicitly selected, isolated QA tool; never substitute one engine for another.
import {createRequire} from 'node:module';
import {resolve,join,dirname} from 'node:path';
import {readFileSync} from 'node:fs';
export const engines=Object.freeze(['chromium','firefox','webkit']);
export const playwrightVersion='1.58.2';
export function parseEngine(args){
  if(!args.length)return null;
  if(args.length===1&&args[0].startsWith('--qa-engine=')&&engines.includes(args[0].slice(12)))return args[0].slice(12);
  throw Error('Expected no arguments or --qa-engine=chromium|firefox|webkit');
}
// Puppeteer predicates accept multiple arguments; Playwright accepts one.
// This expression is built exclusively from checked-in fixture callbacks and
// JSON-serializable fixture values, never from external report content.
export function predicateExpression(fn,args){
  if(typeof fn!=='function')throw Error('Expected fixture predicate');
  return `(${fn.toString()})(...${JSON.stringify(args)})`;
}
export function adaptPage(page){
  page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(30000);
  return {
    on:(name,handler)=>page.on(name,name==='requestfailed'?r=>handler({url:()=>r.url(),failure:()=>({errorText:r.failure()?.errorText??'request failed'})}):handler),
    setViewport:({width,height,deviceScaleFactor})=>{
      if(deviceScaleFactor!==1)throw Error('Only device scale 1 is supported by this fixture adapter');
      return page.setViewportSize({width,height});
    },
    emulateMediaFeatures:features=>{
      if(features.length!==1||features[0].name!=='prefers-reduced-motion')throw Error('Unsupported media fixture');
      return page.emulateMedia({reducedMotion:features[0].value});
    },
    goto:(...args)=>page.goto(...args),evaluate:(...args)=>page.evaluate(...args),
    waitForFunction:(fn,options,...args)=>page.waitForFunction(predicateExpression(fn,args),undefined,options),
    waitForSelector:async(selector,{visible,timeout})=>{const h=await page.waitForSelector(selector,{state:visible?'visible':'attached',timeout});await h?.dispose();},
    click:selector=>page.click(selector),hover:selector=>page.hover(selector),focus:selector=>page.focus(selector),
    $$:selector=>page.$$(selector),keyboard:page.keyboard,mouse:page.mouse,close:()=>page.close(),
  };
}
export async function launchDiagnosticBrowser(args=[]){
  const engine=parseEngine(args);
  if(!engine){const {default:puppeteer}=await import('puppeteer');return puppeteer.launch({headless:true,...(process.env.EUI_BROWSER_EXECUTABLE?{executablePath:process.env.EUI_BROWSER_EXECUTABLE}:{})});}
  const browser=await launchPlaywrightBrowser(engine);
  return {version:()=>`${engine}/${browser.version()}`,newPage:async()=>adaptPage(await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1})),close:()=>browser.close()};
}
export function launchMode(engine){
  if(!engines.includes(engine))throw Error('Unknown browser engine');
  return engine==='chromium'?'full-browser-headless':'headless';
}
export async function launchPlaywrightBrowser(engine){
  launchMode(engine);
  const toolRoot=process.env.EUI_QA_PLAYWRIGHT_ROOT;
  if(!toolRoot)throw Error('Set EUI_QA_PLAYWRIGHT_ROOT to the isolated Playwright installation directory');
  const packagePath=join(resolve(toolRoot),'node_modules','playwright','package.json');
  const version=JSON.parse(readFileSync(packagePath,'utf8')).version;
  const require=createRequire(packagePath);
  if(version!==playwrightVersion)throw Error(`Expected Playwright ${playwrightVersion}; found ${version}`);
  const playwright=require(dirname(packagePath));
  const browser=await playwright[engine].launch({headless:true,timeout:30000,...(engine==='chromium'?{channel:'chromium'}:{})});
  if(browser.browserType().name()!==engine){await browser.close();throw Error('Browser engine mismatch');}
  return browser;
}
