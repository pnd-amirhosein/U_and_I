// The Vite/Rolldown native module must live in a different process from the
// owner of the disposable npm installation (Windows locks loaded DLLs).
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export function runConsumerBrowserProcess({root,consumer,report,worker=fileURLToPath(new URL('./consumer-browser-worker.mjs',import.meta.url))}) {
  const child=spawnSync(process.execPath,[worker,consumer,report.profile],{
    cwd:root,encoding:'utf8',timeout:15*60*1000,maxBuffer:16*1024*1024,windowsHide:true
  });
  // spawnSync waits for process exit before returning, including on failure.
  if(child.stderr)console.error(child.stderr.trim());
  let evidence;
  try{evidence=JSON.parse(child.stdout);}catch{
    throw Error(`Consumer browser worker: ${child.error?.message??child.signal??`exit ${child.status}`}; missing JSON report\n${(child.stdout??'').slice(-4000)}\n${(child.stderr??'').slice(-4000)}`);
  }
  if(evidence?.browserMatrix)report.browserMatrix=evidence.browserMatrix;
  if(child.error||child.status!==0||child.signal||evidence?.passed!==true||!evidence.browserMatrix||evidence.error){
    throw Error(`Consumer browser worker: ${child.error?.message??evidence?.error??child.signal??`exit ${child.status}`}`);
  }
}
