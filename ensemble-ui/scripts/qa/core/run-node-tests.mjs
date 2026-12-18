import { readFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectInventory, registeredFiles } from './inventory.mjs';
import { inspectNodeResult } from './results.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
const args=process.argv.slice(2), suite=args[0]??'all',coverage=args.includes('--coverage');
const report={schema:1,sourceVersion:pkg.version,node:process.version,freshnessVerified:false,passed:false,method:'Strict Node regression execution; fixture trace records mocked instance creation, not assertions or compiled behavior. Optional V8 coverage is limited to loaded tooling modules, not whole-library coverage.',suites:[]};
let trace;
try {
  if(!['all','unit','tooling'].includes(suite)||args.length>(coverage?2:1)||(coverage&&(suite!=='tooling'||args[1]!=='--coverage')))throw Error('Usage: npm run test:qa:node -- [all|unit|tooling] (or tooling --coverage)');
  const inventory=inspectInventory(root);
  if(!inventory.passed)throw Error(inventory.differences.join('; '));
  trace=mkdtempSync(join(tmpdir(),'eui-qa-'));
  for(const name of suite==='all'?['tooling','unit']:[suite]){
    const files=registeredFiles(pkg,name);
    const opts=[...(name==='unit'?['--import','tsx']:[]),'--test','--test-concurrency=4','--test-timeout=120000',`--test-reporter=${new URL('./reporter.mjs',import.meta.url).href}`];
    if(coverage)opts.push('--experimental-test-coverage','--test-coverage-include=scripts/**/*.mjs','--test-coverage-exclude=scripts/tests/**','--test-coverage-exclude=scripts/qa/core/reporter.mjs');
    console.error(`RUN ${name}: ${files.length} registered files`);
    const result=spawnSync(process.execPath,[...opts,...files],{cwd:root,env:{...process.env,EUI_QA_TRACE_DIR:trace},encoding:'utf8',timeout:15*60*1000,maxBuffer:32*1024*1024,windowsHide:true});
    const summary=inspectNodeResult(root,files,result,{coverage,allowedWorkspaceSkips:inventory.skippedConsumers.length>0});
    report.skippedConsumers=inventory.skippedConsumers;
    report.fullWorkspaceChecked=inventory.skippedConsumers.length===0;
    report.suites.push({name,...summary});
    console.error(`${summary.passed?'PASS':'FAIL'} ${name}: ${JSON.stringify(summary.counts)} ${summary.errors.join('; ')}`);
  }
  const paths=new Set(readdirSync(trace).flatMap(f=>readFileSync(join(trace,f),'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l).sourceFile)));
  // Map to source-derived tag names; fixtures can contain dynamically chosen paths.
  const source=(await import('../../metadata/audit.mjs')).sourceComponents(root);
  report.mockedInstances={meaning:'Instances constructed by the mocked-source helper in the selected Node suites; not proof of executed component methods or passing assertions.',tags:source.filter(c=>paths.has(c.sourceFile)).map(c=>c.tag).sort(),unobserved:source.filter(c=>!paths.has(c.sourceFile)).map(c=>c.tag).sort(),sourceFiles:[...paths].sort()};
  report.passed=report.suites.every(s=>s.passed);
}catch(e){report.error=e.message;}
finally{if(trace)rmSync(trace,{recursive:true,force:true});}
console.log(JSON.stringify(report,null,2));
if(!report.passed)process.exitCode=1;
