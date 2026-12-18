/** Bounds asynchronous fixture work. Timeout does not cancel underlying work;
 * callers must dispose the page/server in finally. */
export async function withDeadline(work,label,timeoutMs) {
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<=0)throw new Error(`Invalid deadline for ${label}`);
  let timer;
  try {
    return await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`Timed out after ${timeoutMs}ms: ${label}`)),timeoutMs);})]);
  }finally{clearTimeout(timer);}
}
/** Poll a concrete condition, not a fixed arbitrary sleep. */
export async function waitForCondition(predicate,label,{timeoutMs=10000,intervalMs=16,clock=()=>performance.now(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}) {
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<=0||!Number.isSafeInteger(intervalMs)||intervalMs<=0)throw Error(`Invalid polling options: ${label}`);
  const deadline=clock()+timeoutMs;
  while(true){
    if(await predicate())return;
    const remaining=deadline-clock();
    if(remaining<=0)throw Error(`Timed out after ${timeoutMs}ms: ${label}`);
    await sleep(Math.min(intervalMs,remaining));
  }
}
