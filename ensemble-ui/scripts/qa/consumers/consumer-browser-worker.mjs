// Only this worker loads the installed Vite/Rolldown native bindings. The
// parent must not import Vite and may clean up only after this process exits.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runConsumerBrowser} from './consumer-browser.mjs';
import {profileIds} from './consumer-plan.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const [consumer,profile]=process.argv.slice(2);
const report={profile,passed:false};
function run(file,args,cwd,label,timeout=180000){
  const child=spawnSync(process.execPath,[file,...args],{cwd,encoding:'utf8',timeout,maxBuffer:8*1024*1024,windowsHide:true});
  if(child.error||child.status!==0||child.signal)throw Error(`${label}: ${child.error?.message??child.signal??child.status}\n${(child.stderr??'').slice(-10000)}\n${(child.stdout??'').slice(-10000)}`);
  return child.stdout;
}
try{
  if(!consumer||!profileIds.includes(profile)||process.argv.length!==4)throw Error('Invalid consumer browser worker arguments');
  await runConsumerBrowser({root,consumer,run,report});
  report.passed=true;
}catch(error){report.error=error.message;process.exitCode=1;}
console.log(JSON.stringify(report));
