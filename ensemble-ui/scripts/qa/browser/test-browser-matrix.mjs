// Separate opt-in acceptance gate. Never installs tools or changes build files.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {platform,arch,release} from 'node:os';
import {sourceComponents} from '../../metadata/audit.mjs';
import {readCatalog} from '../../metadata/catalog.mjs';
import {readRecipes} from '../../metadata/example-reference.mjs';
import {verifyMetadata} from '../../metadata/verify.mjs';
import {makeCompiledPlan} from '../integration/compiled-plan.mjs';
import {inspectBrowserBuild} from '../browser-build.mjs';
import {engines,playwrightVersion,launchMode} from '../browser-adapter.mjs';
import {gateScripts,inspectEngine,inspectMatrix,parseMatrixArgs,decodeReport} from './browser-matrix-report.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
const host={os:platform(),arch:arch(),release:release()};
const report={schema:1,sourceVersion:pkg.version,freshnessVerified:false,playwrightVersion,platform:host,node:process.version,method:'Existing native, styled compiled and trusted E2E contracts via pinned Playwright engines; separate processes and fresh pages; not real Safari or complete browser/device certification.',requestedEngines:[],fullMatrix:false,artifactDigest:null,helperDigest:null,results:[],passed:false};
try{
  const args=parseMatrixArgs(process.argv.slice(2));report.requestedEngines=args.engines;report.fullMatrix=args.engines.length===engines.length;
  const build=inspectBrowserBuild(root);report.build=build;if(!build.passed)throw Error(`Browser build guard: ${build.error}`);
  report.artifactDigest=build.artifactDigest;report.helperDigest=build.source.sha256;
  const source=sourceComponents(root),tags=source.map(c=>c.tag).sort(),catalog=readCatalog(root,tags);
  verifyMetadata(root);
  const context={version:pkg.version,tags,compiledPlan:makeCompiledPlan(source,catalog,readRecipes(root,catalog,source))};
  if(args.files){
    report.method+=' Review of previously executed single-engine reports; no browser execution in review mode.';
    for(const file of args.files){
      const previous=decodeReport(readFileSync(file));
      if(previous.requestedEngines?.length!==1)throw Error(`Expected single-engine report: ${file}`);
      inspectMatrix(previous,context,build,previous.requestedEngines,host);report.results.push(...previous.results);
    }
  }else for(const engine of args.engines){
    const result={engine,launchMode:launchMode(engine),browser:null,gates:[],passed:false};report.results.push(result);
    for(const [kind,script] of Object.entries(gateScripts)){
      console.error(`RUN ${engine}/${kind}`);
      const child=spawnSync(process.execPath,[join(root,'scripts',script),`--qa-engine=${engine}`],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024,timeout:15*60*1000,windowsHide:true,env:{...process.env,NO_COLOR:'1'}});
      const gate={kind,exitCode:child.status,report:null};result.gates.push(gate);
      if(child.stderr)console.error(child.stderr.trimEnd());
      try{
        if(child.error)throw child.error;
        gate.report=JSON.parse(child.stdout);result.browser??=gate.report.browser;
        if(child.status!==0)throw Error(`Diagnostic exited ${child.status}`);
        // Validate each completed gate before launching the next one.
        if(typeof gate.report.browser!=='string'||!gate.report.browser.startsWith(`${engine}/`)||gate.report.browser!==result.browser)throw Error('Browser identity mismatch');
        const {inspectStage}=await import('../../framework/review.mjs');inspectStage(kind,gate.report,context);
      }catch(error){gate.error=error.message;if(!gate.report)gate.stdout=child.stdout?.slice(0,4000)??'';gate.stderr=child.stderr?.slice(-12000)??'';console.error(`FAIL ${engine}/${kind}: ${gate.error}`);break;}
      console.error(`PASS ${engine}/${kind}`);
    }
    result.passed=result.gates.length===3&&result.gates.every(g=>g.exitCode===0&&!g.error&&g.report?.passed===true);
    if(result.passed)inspectEngine(result,context);
    if(!result.passed)break; // no more engines while a known regression is open
  }
  const after=inspectBrowserBuild(root);
  if(!after.passed||after.artifactDigest!==build.artifactDigest||after.source.sha256!==build.source.sha256)throw Error('Browser artifacts or helper changed during matrix; rebuild and restart validation');
  report.passed=report.results.length===args.engines.length&&report.results.every(r=>r.passed);
  if(report.passed)report.summary=inspectMatrix(report,context,build,args.engines,host);
}catch(error){report.passed=false;report.error=error.message;console.error(`Matrix blocked: ${error.message}`);}
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
