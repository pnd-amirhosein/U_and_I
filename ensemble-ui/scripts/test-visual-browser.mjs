// Separate opt-in visual gate. Capture and compare never overwrite approval.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {platform,arch,release} from 'node:os';
import {launchPlaywrightBrowser,launchMode,playwrightVersion} from './qa/browser-adapter.mjs';
import {inspectBrowserBuild} from './qa/browser-build.mjs';
import {sourceComponents} from './metadata/audit.mjs';
import {verifyMetadata} from './metadata/verify.mjs';
import {visualCases,visualSettings,visualTolerance} from './qa/visual-plan.mjs';
import {serveVisual} from './qa/visual-server.mjs';
import {withDeadline} from './qa/deadline.mjs';
import {parseVisualArgs,createEvidenceDirectory,approveVisual,readApprovedBaseline,readPng,inspectVisualManifest,inspectMetrics,sha256,screenshotName,writeVisualGallery} from './qa/visual-report.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
const report={schema:1,action:null,sourceVersion:pkg.version,freshnessVerified:false,passed:false,method:'Real full-viewport screenshots in a new browser context per case, fixed Date and fonts, geometry/state checks, two samples of each state, explicit approval and pixel comparison. Representative visual coverage only.',environment:null,artifactDigest:null,fixtureDigest:null,tolerance:visualTolerance,rows:[]};
const fixturePaths=['scripts/test-visual-browser.mjs','scripts/qa/visual-fixture.mjs','scripts/qa/visual-plan.mjs','scripts/qa/visual-pixels.mjs','scripts/qa/visual-report.mjs','scripts/qa/visual-server.mjs','scripts/qa/browser-adapter.mjs','scripts/qa/deadline.mjs','scripts/framework/native-fixture.mjs'];
const fixtureDigest=()=>sha256(JSON.stringify(fixturePaths.map(path=>[path,sha256(readFileSync(join(root,path)))])));
let server,browser,output;
async function snapshot(page,c,row,baseline,tags){
  const id=c.scene.id;
  const requestErrors=row.browserErrors;
  page.on('pageerror',e=>requestErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')requestErrors.push(m.text());});page.on('response',r=>{if(r.status()>=400)requestErrors.push(`${r.status()} ${r.url()}`);});page.on('requestfailed',r=>requestErrors.push(`${r.url()}: ${r.failure()?.errorText}`));
  await page.clock.setFixedTime(new Date(visualSettings.fixedTime));
  await page.goto(server.url,{waitUntil:'load'});
  row.registered=await page.evaluate(async({c,tags})=>(await import('/scripts/qa/visual-fixture.mjs')).mountVisual(c,tags),{c,tags});
  // Mouse starts outside the fixture; then use genuine Playwright actions.
  await page.mouse.move(c.profile.width-2,c.profile.height-2);
  if(id==='text-controls')await page.keyboard.press('Tab');
  if(id==='chips-menu')await page.click('eui-chips .counter');
  if(id==='datepicker-hover')await page.click('eui-datepicker eui-input .menu-opener');
  if(id==='chips-menu'||id==='datepicker-hover'){
    const h=await page.waitForFunction(async id=>(await import('/scripts/qa/visual-fixture.mjs')).popupReady(id),id,{timeout:10000});await h.dispose();
    if(id==='datepicker-hover')await page.locator('.eui-datepicker-menu .day-cell.is-current').filter({hasText:/^\s*9\s*$/}).hover();
  }
  if(id==='side-nav-midpoint'){
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(async()=>(await import('/scripts/qa/visual-fixture.mjs')).armNavMidpoint());
    await page.hover('.snv');
    const h=await page.waitForFunction(()=>!!window.qaVisualMidpoint,undefined,{timeout:10000});await h.dispose();
    const midpoint=await page.evaluate(()=>window.qaVisualMidpoint);if(midpoint.error)throw Error(midpoint.error);
  }else if(id==='side-nav-expanded'){
    await page.hover('.snv');const h=await page.waitForFunction(()=>{const p=document.querySelector('.snv');return p.getBoundingClientRect().width>window.qaVisualRail+10&&getComputedStyle(p.querySelector('.text')).opacity==='1';},undefined,{timeout:10000});await h.dispose();
  }
  const ready=async()=>{
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));});
    const h=await page.waitForFunction(()=>[...document.querySelectorAll('eui-icon')].every(e=>{const r=e.getBoundingClientRect();return !r.width||!r.height||!e.name||!!e.querySelector('svg')||!!e.shadowRoot?.querySelector('svg');}),undefined,{timeout:10000});await h.dispose();
  };
  await ready();
  Object.assign(row,await page.evaluate(async scene=>(await import('/scripts/qa/visual-fixture.mjs')).checkVisual(scene),c.scene));
  row.fonts=await page.evaluate(async()=>(await import('/scripts/qa/visual-fixture.mjs')).loadVisualFonts());
  const options={type:'png',animations:id==='side-nav-midpoint'?'allow':'disabled',caret:'hide',scale:'css',timeout:15000};
  const a=await page.screenshot(options);await ready();const b=await page.screenshot(options);
  row.file=screenshotName(c.id);writeFileSync(join(output,row.file),b,{flag:'wx'});row.sha256=sha256(b);readPng(join(output,row.file),c.profile.width,c.profile.height);
  const compare=(x,y)=>page.evaluate(async({first,second,width,height})=>(await import('/scripts/qa/visual-pixels.mjs')).compareImages(first,second,width,height),{first:x.toString('base64'),second:y.toString('base64'),width:c.profile.width,height:c.profile.height});
  const stability=await compare(a,b);row.stability=stability.metrics;
  if(!row.stability.passed){row.diffFile=`${c.id}--unstable.png`;writeFileSync(join(output,row.diffFile),Buffer.from(stability.diff,'base64'),{flag:'wx'});row.expectedFile=`${c.id}--first.png`;writeFileSync(join(output,row.expectedFile),a,{flag:'wx'});}
  inspectMetrics(row.stability,c.profile);
  if(baseline){
    const expected=baseline.report.rows.find(r=>r.id===c.id);const bytes=readPng(join(baseline.dir,expected.file),c.profile.width,c.profile.height);
    if(sha256(bytes)!==expected.sha256)throw Error('Approved screenshot changed during run');row.expectedSha256=expected.sha256;
    const result=await compare(bytes,b);row.comparison=result.metrics;
    if(result.diff){row.diffFile=`${c.id}--diff.png`;writeFileSync(join(output,row.diffFile),Buffer.from(result.diff,'base64'),{flag:'wx'});row.expectedFile=`${c.id}--expected.png`;writeFileSync(join(output,row.expectedFile),bytes,{flag:'wx'});}
    inspectMetrics(row.comparison,c.profile);
  }
  if(requestErrors.length)throw Error('Browser errors: '+requestErrors.join('; '));
}
try{
  const args=parseVisualArgs(process.argv.slice(2));report.action=args.action;
  if(args.action==='approve')Object.assign(report,approveVisual(args.candidate,args.output,root));
  else{
    const build=inspectBrowserBuild(root);report.build=build;if(!build.passed)throw Error(`Browser build guard: ${build.error}`);
    verifyMetadata(root);report.artifactDigest=build.artifactDigest;report.fixtureDigest=fixtureDigest();
    const tags=sourceComponents(root).map(t=>t.tag).sort();if(tags.length!==39||visualCases.some(c=>c.scene.tags.some(t=>!tags.includes(t))))throw Error('Visual plan differs from source inventory');
    const font=path=>sha256(readFileSync(join(root,'dist/ensemble-ui/fonts',path)));
    browser=await launchPlaywrightBrowser(args.engine);
    report.environment={engine:args.engine,browser:browser.version(),launchMode:launchMode(args.engine),playwrightVersion,platform:{os:platform(),arch:arch(),release:release()},settings:visualSettings,fonts:{hubot:font('HubotSans[slnt,wdth,wght].woff2'),yekan:font('YekanBakhNoEn-VF.woff2')}};
    const baseline=args.baseline?{...readApprovedBaseline(args.baseline,{environment:report.environment,fixtureDigest:report.fixtureDigest}),dir:args.baseline}:null;
    if(baseline){report.baselineDigest=baseline.digest;report.baselineArtifactDigest=baseline.report.artifactDigest;report.baselineSourceVersion=baseline.report.sourceVersion;report.sameArtifacts=report.artifactDigest===report.baselineArtifactDigest;}
    output=createEvidenceDirectory(args.output,root,args.baseline);report.output=output;
    server=await serveVisual(root);
    for(const c of visualCases){
      const row={id:c.id,passed:false,registered:0,checks:[],fonts:[],browserErrors:[]};report.rows.push(row);let page,context;
      try{
        context=await browser.newContext({viewport:{width:c.profile.width,height:c.profile.height},deviceScaleFactor:visualSettings.deviceScaleFactor,locale:visualSettings.locale,timezoneId:visualSettings.timezoneId,colorScheme:c.profile.scheme,reducedMotion:'reduce'});
        // Never allow an external resource to become part of a reference image.
        await context.route('**/*',route=>route.request().url().startsWith(server.url)?route.continue():route.abort());
        page=await context.newPage();page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(30000);
        await withDeadline(()=>snapshot(page,c,row,baseline,tags),c.id,90000);row.passed=true;
      }catch(error){row.error=error.message;if(page&&!row.file)try{const bytes=await page.screenshot({type:'png',animations:'allow',caret:'hide',timeout:3000});row.file=`${c.id}--failure.png`;writeFileSync(join(output,row.file),bytes,{flag:'wx'});}catch{} }
      finally{try{await context?.close();}catch(e){row.error=e.message;row.passed=false;}}
      if(row.browserErrors.length)row.passed=false;
      console.error(`${row.passed?'PASS':'FAIL'} ${c.id}${row.error?`: ${row.error}`:''}${row.browserErrors.length?`: ${row.browserErrors.join('; ')}`:''}`);
      if(!row.passed)break;
    }
    const after=inspectBrowserBuild(root);if(!after.passed||after.artifactDigest!==report.artifactDigest||fixtureDigest()!==report.fixtureDigest)throw Error('Build or visual fixtures changed during run');
    if(baseline&&readApprovedBaseline(args.baseline,{environment:report.environment,fixtureDigest:report.fixtureDigest}).digest!==baseline.digest)throw Error('Approved baseline changed during run');
    report.passed=report.rows.length===visualCases.length&&report.rows.every(r=>r.passed);
    if(report.passed)report.summary=inspectVisualManifest(report,output,{action:args.action,environment:report.environment,fixtureDigest:report.fixtureDigest,artifactDigest:report.artifactDigest});
  }
}catch(error){report.passed=false;report.error=error.message;console.error(`Visual blocked: ${error.message}`);}
finally{
  try{await browser?.close();}catch(error){report.passed=false;report.cleanupError=error.message;}
  try{await server?.close();}catch(error){report.passed=false;report.cleanupError=error.message;}
  if(output){try{writeVisualGallery(output,report);writeFileSync(join(output,'manifest.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});}catch(error){report.passed=false;report.error=error.message;}}
}
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
