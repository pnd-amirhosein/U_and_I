// A machine-readable Node test reporter: file summaries are distinct from the
// overall summary; do not infer executed counts from source declarations.
export default async function* (source) {
  for await (const {type,data} of source) {
    if(type==='test:summary')yield JSON.stringify({type,file:data.file??null,counts:data.counts,success:data.success,durationMs:data.duration_ms})+'\n';
    if(type==='test:fail'||(type==='test:pass'&&(data.skip||data.todo)))yield JSON.stringify({type,file:data.file??null,name:data.name,skip:data.skip??false,todo:data.todo??false,error:data.details?.error?.stack??data.details?.error?.message??null})+'\n';
    if(type==='test:coverage')yield JSON.stringify({type,files:data.summary.files.map(({path,totalLineCount,totalBranchCount,totalFunctionCount,coveredLineCount,coveredBranchCount,coveredFunctionCount})=>({path,totalLineCount,totalBranchCount,totalFunctionCount,coveredLineCount,coveredBranchCount,coveredFunctionCount})),totals:data.summary.totals})+'\n';
  }
}
