import { performance } from 'node:perf_hooks';
import { platform, arch, cpus } from 'node:os';
import { readFileSync } from 'node:fs';
import { searchOptions } from '../packages/core/utils/helpers/selectionData';
import { getEventsOfTheDay } from '../packages/core/utils/helpers/date/eventsOfTheDay';
import { mergeEventsIntoPacks } from '../packages/core/utils/helpers/date/mergeEvents';
import { getCalendarDays } from '../packages/core/utils/helpers/date/calendar.utils';
import { benchmarkOptions, summarizeSamples } from './performance/metrics.mjs';
import { datasetSizes, makeOptions, makeEvents } from './performance/fixtures.mjs';

const settings=benchmarkOptions(process.argv.slice(2));
const results: Array<{ name:string;size:number;expected:number;unit:string;count:number;min:number;median:number;p95:number;max:number;samples:number[] }>=[];
function measure(name:string,size:number,operation:()=>number,expected:number) {
  const samples:number[]=[];
  for(let i=-settings.warmups;i<settings.runs;i++) {
    const start=performance.now();const result=operation();const duration=performance.now()-start;
    if(result!==expected) throw new Error(`${name}: expected ${expected}, got ${result}`);
    if(i>=0)samples.push(duration);
  }
  results.push({name,size,expected,unit:'ms',...summarizeSamples(samples)});
}
for(const size of datasetSizes) {
  const options=makeOptions(size), events=makeEvents(size), days=getCalendarDays(2024,1);
  measure('selection-filter',size,()=>searchOptions(options,'label','target').length,Math.ceil(size/10));
  measure('calendar-month-membership',size,()=>days.reduce((n,day)=>n+getEventsOfTheDay(events,day).length,0),size);
  measure('calendar-overlap-pack',size,()=>mergeEventsIntoPacks(events).reduce((n,pack)=>n+pack.calendarEvents.length,0),size);
}
console.log(JSON.stringify({schema:1,sourceVersion:JSON.parse(readFileSync('package.json','utf8')).version,
  environment:{node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone},
  settings:{runs:settings.runs,warmups:settings.warmups,label:settings.label},method:'Current source helper CPU elapsed time; data creation excluded, no DOM or framework rendering.',results},null,2));
