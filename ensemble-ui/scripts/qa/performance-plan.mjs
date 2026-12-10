import {scenarios} from '../performance/browser-fixture.mjs';
import {resourceScenarios} from '../performance/resource-fixture.mjs';
export const settings=Object.freeze({warmups:2,runs:5,cycles:20,snapshotEvery:5,viewport:{width:1280,height:900},timezoneId:'UTC',locale:'en-US',fixedTime:'2024-02-15T12:00:00.000Z'});
// Initial safety ceilings, intentionally generous; machine-relative comparison is separate.
export const limits=Object.freeze({setupMs:15000,coldMs:20000,warmP95Ms:10000,heapBytes:16*1024*1024,nodes:1500,jsEventListeners:200,documents:2});
export const performanceCases=Object.freeze(['lazy','individual'].flatMap(mode=>[
  ...scenarios.map(s=>({id:`${mode}--render--${s.name}-${s.size}`,mode,kind:'render',scenario:s})),
  ...resourceScenarios.map(s=>({id:`${mode}--lifetime--${s.name}`,mode,kind:'lifetime',scenario:s}))
]));

// Freeze calendar dates without mocking the browser's monotonic clock,
// resource timing entries, native timers or animation frames. This function
// is serialized by Playwright and must not reference module-local bindings.
export function freezeBenchmarkDate(fixedTime) {
  const NativeDate=globalThis.Date;
  const fixedMs=NativeDate.parse(fixedTime);
  if(!Number.isFinite(fixedMs))throw Error('Invalid fixed benchmark date');
  const now=()=>fixedMs;
  globalThis.Date=new Proxy(NativeDate,{
    apply:()=>new NativeDate(fixedMs).toString(),
    construct:(target,args,newTarget)=>Reflect.construct(target,args.length?args:[fixedMs],newTarget),
    get:(target,key,receiver)=>key==='now'?now:Reflect.get(target,key,receiver),
  });
}
