import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {platform,arch,release} from 'node:os';
import {inspectBrowserBuild} from '../browser-build.mjs';
import {launchPlaywrightBrowser,launchMode,playwrightVersion} from '../browser-adapter.mjs';
import {serveVisual} from '../visual-server.mjs';
import {sha256} from '../visual-report.mjs';
import {visualSettings} from '../visual-plan.mjs';
import {a11yCases} from './a11y-plan.mjs';
import {mountA11y} from './a11y-fixture.mjs';
import {runA11yWorkflow} from './a11y-workflows.mjs';
import {inspectA11yReport,manualTemplate,inspectManualReview} from './a11y-report.mjs';
import {withDeadline} from '../deadline.mjs';
import {sourceComponents} from '../../metadata/audit.mjs';
import {verifyMetadata} from '../../metadata/verify.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
const args=process.argv.slice(2);
const jsonFile=path=>{const b=readFileSync(path);return JSON.parse((b[0]===255&&b[1]===254?b.toString('utf16le'):b.toString('utf8')).replace(/^\uFEFF/,''));};
const fixturePaths=['scripts/qa/accessibility/test-a11y-matrix-browser.mjs','scripts/qa/accessibility/a11y-plan.mjs','scripts/qa/accessibility/a11y-fixture.mjs','scripts/qa/accessibility/a11y-workflows.mjs','scripts/qa/accessibility/a11y-contrast.mjs','scripts/qa/accessibility/a11y-report.mjs','scripts/qa/visual-server.mjs','scripts/qa/visual-fixture.mjs','scripts/qa/visual-plan.mjs','scripts/qa/browser-adapter.mjs','scripts/qa/browser-build.mjs','scripts/qa/deadline.mjs','scripts/framework/native-fixture.mjs'];
const digest=()=>sha256(JSON.stringify(fixturePaths.map(p=>[p,sha256(readFileSync(join(root,p)))])));
const report={schema:1,sourceVersion:version,freshnessVerified:false,passed:false,method:'Representative rendered accessibility checks via Playwright role/name locators, trusted keyboard input, sampled solid text contrast, viewport reflow and forced-colors emulation. Not a WCAG conformance or screen-reader certification.',engine:'chromium',launchMode:launchMode('chromium'),playwrightVersion,platform:{os:platform(),arch:arch(),release:release()},rows:[]};
let browser,server;
try{
  if(args.length===1&&args[0]==='--manual-template'){console.log(JSON.stringify(manualTemplate(version),null,2));process.exit(0);}
  if(args.length===2&&args[0]==='--review-manual'){const r=inspectManualReview(jsonFile(args[1]),version);console.log(JSON.stringify(r,null,2));process.exit(r.passed?0:1);}
  if(args.length)throw Error('Usage: test:browser:a11y:matrix [--manual-template | --review-manual <file>]');
  report.build=inspectBrowserBuild(root);if(!report.build.passed)throw Error('Browser build guard: '+report.build.error);
  verifyMetadata(root);report.artifactDigest=report.build.artifactDigest;report.fixtureDigest=digest();report.tags=sourceComponents(root).map(t=>t.tag).sort();
  if(report.tags.length!==39||a11yCases.some(c=>c.scene.tags.some(t=>!report.tags.includes(t))))throw Error('Accessibility plan differs from source inventory');
  browser=await launchPlaywrightBrowser('chromium');report.browser=browser.version();server=await serveVisual(root);
  for(const c of a11yCases){
    const row={id:c.id,passed:false,registered:0,checks:[],browserErrors:[],contrast:[],trustedKeys:0};report.rows.push(row);let context,page;
    try{
      context=await browser.newContext({viewport:{width:c.profile.width,height:c.profile.height},deviceScaleFactor:1,locale:visualSettings.locale,timezoneId:visualSettings.timezoneId,colorScheme:c.profile.scheme,forcedColors:c.profile.forcedColors,reducedMotion:'reduce'});
      await context.route('**/*',r=>r.request().url().startsWith(server.url)?r.continue():r.abort());
      page=await context.newPage();page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(30000);
      page.on('pageerror',e=>row.browserErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')row.browserErrors.push(m.text());});page.on('response',r=>{if(r.status()>=400)row.browserErrors.push(`${r.status()} ${r.url()}`);});page.on('requestfailed',r=>row.browserErrors.push(`${r.url()}: ${r.failure()?.errorText}`));
      await withDeadline(async()=>{await page.clock.setFixedTime(new Date(visualSettings.fixedTime));await page.goto(server.url,{waitUntil:'load'});row.registered=await page.evaluate(mountA11y,{c,tags:report.tags});row.forcedColorsActive=await page.evaluate(()=>matchMedia('(forced-colors: active)').matches);if(row.forcedColorsActive!==(c.profile.forcedColors==='active'))throw Error('Forced colors emulation mismatch');await runA11yWorkflow(page,c,row);},c.id,90000);row.passed=true;
    }catch(e){row.error=e.message;if(page)try{row.diagnostics=await withDeadline(()=>page.evaluate(()=>{let active=document.activeElement;while(active?.shadowRoot?.activeElement)active=active.shadowRoot.activeElement;return {active:active?{tag:active.localName,id:active.id,role:active.getAttribute('role'),label:active.getAttribute('aria-label'),focusVisible:active.matches(':focus-visible')}:null,keys:window.qaA11y?.keys??0,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,forcedColors:matchMedia('(forced-colors: active)').matches,main:document.querySelector('main')?.innerHTML.slice(0,12000),listbox:document.querySelector('[role=listbox]')?.outerHTML.slice(0,4000)};}),'Failure evidence',3000);}catch(diagnosticError){row.diagnosticsError=diagnosticError.message;} }
    finally{try{await context?.close();}catch(e){row.error=e.message;row.passed=false;}}
    if(row.browserErrors.length)row.passed=false;
    console.error(`${row.passed?'PASS':'FAIL'} ${c.id}: ${row.checks.length}/${c.checks.length}${row.error?': '+row.error:''}${row.browserErrors.length?': '+row.browserErrors.join('; '):''}`);
    // Keep the first failed fixture and all evidence; no best-effort pass.
    if(!row.passed)break;
  }
  const after=inspectBrowserBuild(root);report.sameArtifacts=after.passed&&after.artifactDigest===report.artifactDigest;report.sameFixtures=digest()===report.fixtureDigest;
  report.passed=report.rows.length===a11yCases.length&&report.rows.every(r=>r.passed)&&report.sameArtifacts&&report.sameFixtures;
  if(report.passed)report.summary=inspectA11yReport(report,version,report.artifactDigest);
}catch(e){report.passed=false;report.error=e.message;console.error('Accessibility blocked: '+e.message);}
finally{try{await browser?.close();}catch(e){report.passed=false;report.cleanupError=e.message;}try{await server?.close();}catch(e){report.passed=false;report.cleanupError=e.message;}}
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
