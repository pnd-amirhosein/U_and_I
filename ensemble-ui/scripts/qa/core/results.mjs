import { relative } from 'node:path';
const normalize=(root,file)=>relative(root,file).replaceAll('\\','/');
export function inspectNodeResult(root,files,result,{coverage=false,allowedWorkspaceSkips=false}={}) {
  const errors=[],events=[];
  try {for(const line of (result.stdout??'').split(/\r?\n/).filter(Boolean))events.push(JSON.parse(line));}catch(e){errors.push(`Invalid reporter output: ${e.message}`);}
  if(result.error)errors.push(result.error.message);
  if(result.status!==0||result.signal)errors.push(`Runner exit ${result.status}; signal ${result.signal??'none'}`);
  const summaries=events.filter(e=>e.type==='test:summary');
  const overall=summaries.filter(e=>!e.file),perFile=summaries.filter(e=>e.file).map(e=>({...e,file:normalize(root,e.file)}));
  const counts=overall[0]?.counts;
  if(overall.length!==1||!counts||overall[0].success!==true)errors.push('Missing or unsuccessful overall summary');
  if(JSON.stringify(perFile.map(e=>e.file).sort())!==JSON.stringify([...files].sort()))errors.push('Incomplete or duplicate per-file summaries');
  const fields=['tests','passed','failed','cancelled','skipped','todo'];
  if(!counts||fields.some(k=>!Number.isSafeInteger(counts[k])||counts[k]<0)||counts.tests!==counts.passed+counts.failed+counts.cancelled+counts.skipped+counts.todo||counts.tests===0)errors.push('Invalid test totals');
  else {
    for(const k of fields)if(perFile.some(e=>!Number.isSafeInteger(e.counts?.[k]))||perFile.reduce((n,e)=>n+(e.counts?.[k]??0),0)!==counts[k])errors.push(`Per-file total mismatch: ${k}`);
    const allowedSkips=allowedWorkspaceSkips?events.filter(e=>e.type==='test:pass'&&e.skip==='Requires all five historical workspace lockfiles'&&/scripts[/\\]tests[/\\]tooling[/\\](?:dependency-security|candidate-readiness|release-pipeline)\.test\.mjs$/.test(e.file??'')).length:0;
    if(counts.failed||counts.cancelled||counts.skipped!==allowedSkips||counts.todo)errors.push('Strict QA requires zero failed, cancelled, unexpected skipped or todo tests');
  }
  if(perFile.some(e=>e.success!==true||!e.counts?.tests))errors.push('Unsuccessful or empty test file');
  const reports=events.filter(e=>e.type==='test:coverage');
  if(coverage&&(reports.length!==1||!reports[0].files?.length))errors.push('Missing coverage evidence');
  return {passed:!errors.length,errors,counts:counts??null,files:perFile,failures:events.filter(e=>e.type==='test:fail'||(e.type==='test:pass'&&(e.skip||e.todo))).map(e=>({...e,file:e.file?normalize(root,e.file):null})),coverage:reports[0]?{files:reports[0].files.map(e=>({...e,path:normalize(root,e.path)})),totals:reports[0].totals}:null,stderr:(result.stderr??'').slice(-24000)};
}
