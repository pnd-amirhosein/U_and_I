import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { sourceComponents } from '../../metadata/audit.mjs';
import { readCatalog } from '../../metadata/catalog.mjs';
import { readRecipes } from '../../metadata/example-reference.mjs';
import { e2ePlan } from '../e2e/e2e-plan.mjs';
import { visualCases } from '../visual-plan.mjs';
import { a11yCases } from '../accessibility/a11y-plan.mjs';
import {consumerScenes,profileIds} from '../consumers/consumer-plan.mjs';
import {performanceCases} from '../performance-plan.mjs';
import { makeCompiledPlan } from '../integration/compiled-plan.mjs';
const ts=createRequire(import.meta.url)('typescript');
const posix=p=>p.replaceAll('\\','/');
const read=(root,file)=>JSON.parse(readFileSync(join(root,file),'utf8'));
export const suites=['tooling','unit'];
// These are test execution layers, not a claim that every assertion in a mixed file is of one kind.
export function registeredFiles(pkg,suite) {
  const prefix=suite==='tooling'?'node --test ':'tsx --test ';
  const command=pkg.scripts[`test:${suite}`];
  if(!command?.startsWith(prefix))throw Error(`Unexpected test:${suite} runner syntax`);
  const files=command.slice(prefix.length).trim().split(/\s+/);
  if(files.some(p=>!p.startsWith(`scripts/tests/${suite}/`) || !/^[\w-]+\.test\.(?:ts|mjs)$/.test(p.slice(`scripts/tests/${suite}/`.length))))throw Error(`Unsupported test:${suite} argument`);
  if(new Set(files).size!==files.length)throw Error(`Duplicate test:${suite} file`);
  return files;
}
function syntax(file,text) {
  const ast=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
  if(ast.parseDiagnostics.length)throw Error(`Cannot parse ${file}`);
  const declarations=[];
  function visit(n){
    if(ts.isCallExpression(n)&&['test','it','test.skip','it.skip','test.todo','it.todo','test.only','it.only'].includes(n.expression.getText(ast))){
      const a=n.arguments[0];declarations.push({name:a&&ts.isStringLiteralLike(a)?a.text:null,line:ast.getLineAndCharacterOfPosition(n.getStart(ast)).line+1,call:n.expression.getText(ast)});
    }
    ts.forEachChild(n,visit);
  }
  visit(ast);return declarations;
}
export function inspectInventory(root,{includeConsumers=true}={}) {
  const pkg=read(root,'package.json'), policy=read(root,'scripts/qa/core/policy.json');
  if(policy.schema!==1)throw Error('Unsupported QA inventory schema');
  const source=sourceComponents(root),tags=source.map(c=>c.tag).sort();
  const files=suites.flatMap(suite=>registeredFiles(pkg,suite).map(file=>({suite,file})));
  const actual=readdirSync(join(root,'scripts/tests'),{recursive:true}).map(posix).filter(f=>/\.test\.(ts|mjs)$/.test(f)).map(f=>`scripts/tests/${f}`).sort();
  const listed=files.map(f=>f.file),differences=[];
  for(const p of actual)if(!listed.includes(p))differences.push(`Unregistered test: ${p}`);
  for(const p of listed)if(!actual.includes(p))differences.push(`Missing test: ${p}`);
  if(new Set(listed).size!==listed.length)differences.push('A file is registered in multiple suites');
  const allowedLayers=['direct-unit','mocked-source','static-contract','mixed-tooling'];
  for(const p of Object.keys(policy.layers))if(!actual.includes(p))differences.push(`Stale layer classification: ${p}`);
  const tests=files.filter(f=>actual.includes(f.file)).map(f=>{
    const layer=policy.layers[f.file];
    if(!allowedLayers.includes(layer))differences.push(`Missing or invalid layer: ${f.file}`);
    const declarations=syntax(f.file,readFileSync(join(root,f.file),'utf8'));
    if(!declarations.length)differences.push(`No recognized declarations: ${f.file}`);
    if(declarations.some(d=>d.call.endsWith('.only')))differences.push(`Focused test: ${f.file}`);
    return {...f,layer,lexicalDeclarations:declarations.length,nonLiteralNames:declarations.filter(d=>d.name===null).length};
  });
  const commandNames=Object.keys(pkg.scripts).filter(n=>/^(test:|audit:|benchmark:|verify:|pack:check$|check:examples:types$)/.test(n)).sort();
  for(const n of commandNames)if(!policy.commands[n])differences.push(`Unclassified diagnostic: ${n}`);
  for(const n of Object.keys(policy.commands))if(!commandNames.includes(n))differences.push(`Stale diagnostic: ${n}`);
  const commands=commandNames.map(name=>({name,...policy.commands[name]}));
  const external=[], skippedConsumers=[];
  for(const app of includeConsumers?['ensemble-angular','ensemble-angular-web','ensemble-react','ensemble-vue']:[]){
    if(!existsSync(resolve(root,'..',app))){skippedConsumers.push(app);continue;}
    const dir=resolve(root,'..',app,'src');
    try{
      const paths=readdirSync(dir,{recursive:true}).map(posix).filter(p=>/\.spec\.ts$|(?:^|\/)(?:react|vue)-contracts\.(?:tsx|ts|vue)$/.test(p)).sort();
      for(const path of paths)external.push({app,file:`src/${path}`,lexicalDeclarations:path.endsWith('.spec.ts')?syntax(path,readFileSync(join(dir,path),'utf8')).length:null});
    }catch(error){differences.push(`Consumer inventory unavailable: ${app}: ${error.code??error.message}`);}
  }
  const expectedExternal=policy.external.filter(p=>!skippedConsumers.some(app=>p.startsWith(app+'/'))).sort(), actualExternal=external.map(f=>`${f.app}/${f.file}`).sort();
  if(includeConsumers&&JSON.stringify(expectedExternal)!==JSON.stringify(actualExternal))differences.push('External fixture inventory differs from policy');
  const contracts=policy.contracts.map(c=>{
    for(const n of c.existing)if(!commandNames.includes(n))differences.push(`Unknown diagnostic ${n} for ${c.id}`);
    return c;
  });
  const nativeTags=policy.nativeRenderedTags;
  if(new Set(nativeTags).size!==nativeTags.length||nativeTags.some(t=>!tags.includes(t)))differences.push('Invalid representative native render inventory');
  // The representative fixture currently mounts hosts through literal add calls.
  // Fail for a new non-literal call, rather than silently understating its scope.
  const fixture=ts.createSourceFile('native-fixture.mjs',readFileSync(join(root,'scripts/framework/native-fixture.mjs'),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
  const mounts=new Set();
  function inspectMount(n){
    if(ts.isCallExpression(n)&&n.expression.getText(fixture)==='add'){
      const tag=n.arguments[1];
      if(tag&&ts.isStringLiteralLike(tag)&&tags.includes(tag.text))mounts.add(tag.text);
      else differences.push('Unclassified native fixture mount');
    }
    ts.forEachChild(n,inspectMount);
  }
  inspectMount(fixture);
  if(JSON.stringify([...mounts].sort())!==JSON.stringify([...nativeTags].sort()))differences.push('Representative native fixture mount inventory differs from policy');
  let compiledPlan=[];
  try{const catalog=readCatalog(root,tags);compiledPlan=makeCompiledPlan(source,catalog,readRecipes(root,catalog,source));}catch(error){differences.push(`Compiled plan: ${error.message}`);}
  if(new Set(e2ePlan.map(s=>s.id)).size!==e2ePlan.length||e2ePlan.some(s=>s.tags.some(t=>!tags.includes(t))||!s.checks.length||new Set(s.checks).size!==s.checks.length))differences.push('Invalid E2E workflow inventory');
  if(new Set(visualCases.map(c=>c.id)).size!==visualCases.length||visualCases.some(c=>c.scene.tags.some(t=>!tags.includes(t))||!c.scene.checks.length))differences.push('Invalid visual fixture inventory');
  if(new Set(a11yCases.map(c=>c.id)).size!==a11yCases.length||a11yCases.some(c=>c.scene.tags.some(t=>!tags.includes(t))||!c.checks.length||new Set(c.checks).size!==c.checks.length))differences.push('Invalid accessibility fixture inventory');
  const components=source.map(c=>({tag:c.tag,props:c.members.Prop.length,events:c.members.Event.length,methods:c.members.Method.length,slots:c.slots.length,registrationTarget:true,representativeNativeFixture:nativeTags.includes(c.tag),compiledFixturePlanned:compiledPlan.some(r=>r.tag===c.tag),compiledBehavior:'not-measured-by-this-audit'}));
  return {schema:1,sourceVersion:pkg.version,freshnessVerified:false,skippedConsumers,consumerInventoryChecked:includeConsumers&&skippedConsumers.length===0,passed:!differences.length,differences,method:'Read-only source inventory, explicit file/diagnostic classification and reviewed fixture scope. Lexical declarations are not executed test totals; no browser, code coverage or behavioral certification.',totals:{testFiles:tests.length,lexicalDeclarations:tests.reduce((n,t)=>n+t.lexicalDeclarations,0),layers:Object.fromEntries(allowedLayers.map(l=>[l,tests.filter(t=>t.layer===l).length])),diagnostics:commands.length,externalFixtures:external.length,components:components.length,compiledFixturesPlanned:compiledPlan.length,representativeNativeFixtures:nativeTags.length,withoutRepresentativeNativeFixture:tags.length-nativeTags.length},tests,commands,external,components,contracts,compiledPlan,e2ePlan,visualCases,a11yCases,performanceCases,consumerMatrix:profileIds.flatMap(profile=>consumerScenes.map(scene=>({profile,...scene})))};
}
