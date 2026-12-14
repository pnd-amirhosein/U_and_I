import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {inspectBrowserBuild} from '../browser-build.mjs';
import {parseConsumerArgs} from './consumer-plan.mjs';
import {inspectConsumerMatrix,inspectConsumerProfile} from './consumer-report.mjs';
import {inventory} from '../../_shared/api-contracts.mjs';
import {verifyMetadata} from '../../metadata/verify.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const read=p=>JSON.parse(readFileSync(join(root,p),'utf8'));
const pkg=read('package.json'),lock=read('package-lock.json');
const report={schema:1,sourceVersion:pkg.version,freshnessVerified:false,passed:false,fullMatrix:false,profiles:[],method:'Actual packed npm consumers; locked and selected lower/alternate direct peers; representative JIT Angular Forms, React Hook Form and VeeValidate client hydration. Not exhaustive peer or framework SSR certification.'};
try{
  const args=parseConsumerArgs(process.argv.slice(2));report.offline=!args.online;
  const npm=process.env.npm_execpath;if(!npm)throw Error('Run via npm run test:framework:matrix');
  report.build=inspectBrowserBuild(root);if(!report.build.passed)throw Error(`Build guard: ${report.build.error}`);
  verifyMetadata(root);
  const manifest=read('dist/metadata/manifest.json');
  const metadata={components:Object.keys(manifest.components).length,properties:Object.values(manifest.components).reduce((n,c)=>n+c.props.length,0),typeCatalogEntries:Object.keys(manifest.typeCatalog).length,recipes:Object.keys(manifest.interactive).length};
  const context={version:pkg.version,tags:Object.keys(inventory(root).components),metadata};
  for(const profile of args.profiles){
    console.error(`RUN packed consumer ${profile}`);
    const result=spawnSync(process.execPath,[npm,'run','--silent','test:package:consumer','--',`--matrix-profile=${profile}`,...(args.online?['--online']:[])],{cwd:root,encoding:'utf8',timeout:20*60*1000,maxBuffer:32*1024*1024,windowsHide:true});
    if(result.stderr)console.error(result.stderr.trim());
    let row;try{row=JSON.parse(result.stdout);}catch{row={profile,passed:false,stdout:result.stdout?.slice(-10000)};}
    report.profiles.push(row);
    if(result.error||result.status!==0||result.signal)throw Error(`${profile}: ${result.error?.message??row.error??row.cleanupError??result.signal??`exit ${result.status}`}`);
    inspectConsumerProfile(row,profile,lock,context);console.error(`PASS packed consumer ${profile}`);
  }
  const after=inspectBrowserBuild(root);report.sameArtifacts=after.passed&&after.artifactDigest===report.build.artifactDigest;if(!report.sameArtifacts)throw Error('Compiled core changed during consumer matrix');
  report.summary=inspectConsumerMatrix(report.profiles,args.profiles,lock,context);report.fullMatrix=report.summary.fullMatrix;report.passed=true;
}catch(error){report.error=error.message;console.error(`FAIL ${error.message}`);process.exitCode=1;}
console.log(JSON.stringify(report,null,2));
