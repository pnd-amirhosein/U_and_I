// Optional release acceptance runner. No build, synchronization or dependency
// installation into the workspace. Packed consumer install is disposable.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { sourceComponents } from '../metadata/audit.mjs';
import { readCatalog } from '../metadata/catalog.mjs';
import { readRecipes } from '../metadata/example-reference.mjs';
import { makeCompiledPlan } from '../qa/integration/compiled-plan.mjs';
import { inventory } from '../_shared/api-contracts.mjs';
import { reviewStages, inspectProcess, reconcilePackage } from './review.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const pkg=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8'));
const args=process.argv.slice(2), online=args.length===1&&args[0]==='--online';
const report={schema:1,sourceVersion:pkg.version,freshnessVerified:false,node:process.version,
    method:'Sequential existing release diagnostics; explicit prior complete build and consumer synchronization required. Package install is isolated; full framework hydration is not covered.',offline:!online,passed:false,stages:[]};
try {
    if(args.length&&!online)throw Error('Usage: npm run test:frameworks -- [--online]');
    const npm=process.env.npm_execpath;
    if(!npm)throw Error('Run through npm run test:frameworks');
    const manifest=JSON.parse(readFileSync(new URL('../../dist/metadata/manifest.json',import.meta.url),'utf8'));
    if(manifest.packageVersion!==pkg.version)throw Error('Metadata version mismatch; run a complete build first');
    const metadata={components:Object.keys(manifest.components).length,properties:Object.values(manifest.components).reduce((n,c)=>n+c.props.length,0),typeCatalogEntries:Object.keys(manifest.typeCatalog).length,recipes:Object.keys(manifest.interactive).length};
    const source=sourceComponents(root),catalog=readCatalog(root,source.map(c=>c.tag));
    const compiledPlan=makeCompiledPlan(source,catalog,readRecipes(root,catalog,source));
    const context={compiledPlan,metadata,version:pkg.version,tags:Object.keys(inventory(root).components),policy:JSON.parse(readFileSync(new URL('../performance/budgets.json',import.meta.url),'utf8'))};
    for(const [command,kind] of reviewStages){
        console.error(`RUN ${command}`);
        const extra=command==='test:package:consumer'&&online?['--','--online']:[];
        const result=spawnSync(process.execPath,[npm,'run','--silent',command,...extra],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024,windowsHide:true,timeout:15*60*1000,env:{...process.env,NO_COLOR:'1'}});
        const stage={command,...inspectProcess(kind,result,context)};
        report.stages.push(stage);
        console.error(`${stage.passed?'PASS':'FAIL'} ${command}${stage.error?`: ${stage.error}`:''}`);
        // A missing/incompatible distribution makes all subsequent evidence invalid.
        if(!stage.passed&&report.stages.length<=2)break;
    }
    if(report.stages.length===reviewStages.length&&report.stages.every(s=>s.passed)){
        report.package=reconcilePackage(report.stages);
        report.passed=true;
    }
}catch(error){report.error=error.message;}
console.log(JSON.stringify(report,null,2));
if(!report.passed)process.exitCode=1;
