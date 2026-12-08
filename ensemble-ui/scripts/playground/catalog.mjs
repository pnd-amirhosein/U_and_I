import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { readRecipes, buildExamples } from '../metadata/example-reference.mjs';
import { readCatalog } from '../metadata/catalog.mjs';
import { editPolicy, controlDescriptors, textNodes } from './policy.mjs';
const ts=createRequire(import.meta.url)('typescript');
export function buildPlayground(root,source,manifest) {
  const catalog=readCatalog(root,source.map(c=>c.tag));
  const recipes=readRecipes(root,catalog,source);
  const examples=buildExamples(recipes,catalog);
  const tags=Object.keys(recipes).sort();
  if(Object.keys(editPolicy).sort().join()!==tags.join()) throw Error('Playground policy coverage mismatch');
  const controls={};
  for(const tag of tags) {
    const component=manifest.components[tag];
    if(JSON.stringify(component?.examples)!==JSON.stringify(examples[tag])) throw Error(`Stale framework examples: ${tag}`);
    controls[tag]=controlDescriptors(tag,component);
  }
  // Compile only checked-in, reviewed recipe expressions at server startup.
  // The generated module is a static factory; browser edits are data only.
  function valueNode(node) {
    return `{props:{${Object.entries(node.props??{}).map(([k,v])=>`${JSON.stringify(k)}:(${v})`).join(',')}},children:[${(node.children??[]).map(valueNode).join(',')}]}`;
  }
  const factories=Object.entries(recipes).map(([tag,r])=>`${JSON.stringify(tag)}:()=>(${valueNode(r.node)})`).join(',\n');
  const text=`export const recipes=${JSON.stringify(recipes)};\nexport const controls=${JSON.stringify(controls)};\nexport const factories={${factories}};`;
  const compiled=ts.transpileModule(text,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},reportDiagnostics:true});
  if(compiled.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error)) throw Error('Invalid playground factory source');
  return {module:compiled.outputText,primary:tags.length,supporting:Object.keys(catalog).length-tags.length,controls:Object.values(controls).reduce((n,c)=>n+c.length,0),slotTextTargets:Object.values(recipes).reduce((n,r)=>n+textNodes(r.node).length,0),frameworks:4,passed:true};
}
export function comparePlayground(root,source,manifest) {
  try {const {module,...report}=buildPlayground(root,source,manifest);return {available:true,...report,differences:[]};}
  catch(error) {return {available:true,passed:false,differences:[error.message]};}
}
