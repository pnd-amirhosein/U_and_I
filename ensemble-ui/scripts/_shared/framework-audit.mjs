import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { inventory, countContracts } from './api-contracts.mjs';
import { collectPackageFiles } from './package-exports.mjs';
import { inspectFrameworkOutputs } from './framework-outputs.mjs';
const ts = createRequire(import.meta.url)('typescript');
const sorted = items => [...new Set(items)].sort();
const parse = (name, text) => {
  const file = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  if (file.parseDiagnostics.length) throw Error(`Cannot parse ${name}`);
  return file;
};
const literal = n => { if (!n || !ts.isStringLiteralLike(n)) throw Error('Expected literal string: '+n?.getText()); return n.text; };
const strings = n => { if (!n) return []; if (!ts.isArrayLiteralExpression(n)) throw Error('Expected literal array'); return n.elements.map(literal); };
const property = (n, key) => n && ts.isObjectLiteralExpression(n) ? n.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText() === key)?.initializer : undefined;
const angularInputs = n => !n ? [] : ts.isArrayLiteralExpression(n) ? n.elements.map(e=>ts.isObjectLiteralExpression(e)?literal(property(e,'name')):literal(e)) : (()=>{throw Error('Expected Angular input array');})();
const decorator = (n, name) => (ts.getDecorators(n) ?? []).find(d => ts.isCallExpression(d.expression) && d.expression.expression.getText() === name)?.expression.arguments[0];
function put(map, tag, value) { if (Object.hasOwn(map, tag)) throw Error(`Duplicate wrapper: ${tag}`); map[tag] = value; }
export function inspectReactBarrel(text) {
  const out = {};
  for (const n of parse('react-barrel.ts', text).statements) {
    if (!ts.isExportDeclaration(n) || !n.moduleSpecifier) continue;
    const path = literal(n.moduleSpecifier);
    if (!/^\.\/eui-[\w-]+\.js$/.test(path) || !n.exportClause || !ts.isNamedExports(n.exportClause)) continue;
    const tag = path.slice(2, -3);
    if (n.exportClause.elements.length !== 1 || n.isTypeOnly || n.exportClause.elements[0].isTypeOnly) throw Error(`Unexpected React export: ${tag}`);
    put(out, tag, { name: n.exportClause.elements[0].name.text, file: path.slice(2,-3)+'.ts' });
  }
  return out;
}
export function inspectReact(text) {
  const out = {};
  for (const s of parse('react-wrapper.ts', text).statements) {
    if (!ts.isVariableStatement(s)) continue;
    for (const v of s.declarationList.declarations) {
      const call = v.initializer;
      if (!call || !ts.isCallExpression(call) || call.expression.getText() !== 'createComponent') continue;
      const options = call.arguments[0];
      const events = property(options, 'events');
      const obj = events && ts.isAsExpression(events) ? events.expression : events;
      const mappings = obj && ts.isObjectLiteralExpression(obj) ? obj.properties.map(p => {
        if (!ts.isPropertyAssignment(p)) throw Error('Unexpected React event mapping');
        return { handler: p.name.getText().replace(/^['"]|['"]$/g,''), event: literal(p.initializer) };
      }) : [];
      put(out, literal(property(options,'tagName')), { name:v.name.getText(), events:sorted(mappings.map(m=>m.event)), eventMappings:mappings,
        registration:property(options,'defineCustomElement')?.getText() ?? null, propsSource:'Components type (not explicit runtime list)' });
    }
  }
  return out;
}
export function inspectVue(text) {
  const out = {};
  for (const s of parse('vue.ts', text).statements) {
    if (!ts.isVariableStatement(s)) continue;
    for (const v of s.declarationList.declarations) {
      const call = v.initializer;
      if (!call || !ts.isCallExpression(call) || call.expression.getText() !== 'defineContainer') continue;
      const [tag, registration, props, events, ...rest] = call.arguments;
      const eventNames = strings(events);
      put(out, literal(tag), { name:v.name.getText(), props:sorted(strings(props).filter(p=>!eventNames.includes(p))), events:sorted(eventNames),
        registration:registration?.getText()??null, additionalArguments:rest.map(n=>n.getText()) });
    }
  }
  return out;
}
export function inspectAngular(text) {
  const out = {};
  for (const cls of parse('angular.ts',text).statements.filter(ts.isClassDeclaration)) {
    const opts = decorator(cls,'Component'); if (!opts) continue;
    const proxy = decorator(cls,'ProxyCmp');
    put(out, literal(property(opts,'selector')), { name:cls.name?.text, props:sorted(angularInputs(property(opts,'inputs'))), events:sorted(strings(property(opts,'outputs'))),
      proxyInputs:sorted(strings(property(proxy,'inputs'))), methods:sorted(strings(property(proxy,'methods'))), registration:property(proxy,'defineCustomElementFn')?.getText()??null });
  }
  return out;
}
// A registration name alone does not establish that the generated wrapper
// imports the correct native component. Compare the actual named import.
export function inspectAngularRegistrationBindings(text) {
  const imports = new Map();
  for (const statement of parse('angular.ts', text).statements) {
    if (!ts.isImportDeclaration(statement) || statement.importClause?.isTypeOnly) continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const specifier of bindings.elements) {
      if (specifier.isTypeOnly) continue;
      imports.set(specifier.name.text, { imported: (specifier.propertyName ?? specifier.name).text, path: literal(statement.moduleSpecifier) });
    }
  }
  const wrappers = inspectAngular(text);
  const issues = [];
  for (const [tag, wrapper] of Object.entries(wrappers)) {
    const expected = { imported: 'defineCustomElement', path: `@ilecy/ensemble-ui/components/${tag}.js` };
    const actual = imports.get(wrapper.registration) ?? null;
    if (actual?.imported !== expected.imported || actual?.path !== expected.path) issues.push({ tag, registration: wrapper.registration, expected, actual });
  }
  return { count: Object.keys(wrappers).length, issues };
}
// Compare the Components namespace shared by all wrappers, not JSX event aliases.
export function inspectDeclarations(text) {
  const out={};
  const ns=parse('components.d.ts',text).statements.find(n=>ts.isModuleDeclaration(n)&&n.name.getText()==='Components');
  if(!ns||!ns.body||!ts.isModuleBlock(ns.body))throw Error('Missing Components namespace');
  for(const n of ns.body.statements.filter(ts.isInterfaceDeclaration)) {
    out[n.name.text]=sorted(n.members.map(m=>m.name && (ts.isStringLiteralLike(m.name)||ts.isIdentifier(m.name))?m.name.text:null).filter(Boolean));
  }
  return out;
}
export function compareDeclarations(core, declarations, names) {
  return Object.entries(core).flatMap(([tag,api])=>{
    const name=names[tag]; const expected=Object.keys(api.members).filter(k=>/^(Prop|Method):/.test(k)).map(k=>k.split(':')[1]);
    const actual=declarations[name]??[];
    const missing=sorted(expected.filter(k=>!actual.includes(k))),extra=sorted(actual.filter(k=>!expected.includes(k)));
    return missing.length||extra.length||!Object.hasOwn(declarations,name)?[{tag,name:name??null,missing,extra}]:[];
  });
}
export function compareWrappers(core, wrappers, kind) {
  const issues = [];
  for (const [tag, api] of Object.entries(core)) {
    const w=wrappers[tag]; if (!w) {issues.push({tag,field:'wrapper',missing:[tag],extra:[]});continue;}
    for (const [field, prefix] of [['props','Prop:'],['events','Event:'],['methods','Method:'],['proxyInputs','Prop:']]) {
      if (!Object.hasOwn(w,field)) continue;
      const expected=Object.keys(api.members).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length));
      const missing=sorted(expected.filter(k=>!w[field].includes(k))), extra=sorted(w[field].filter(k=>!expected.includes(k)));
      if(missing.length||extra.length)issues.push({tag,field,missing,extra});
    }
    if (w.barrelName && w.barrelName!==w.name) issues.push({tag,field:'barrelName',missing:[w.name],extra:[w.barrelName]});
    if (!w.registration) issues.push({tag,field:'registration',missing:['defineCustomElement'],extra:[]});
  }
  for (const tag of Object.keys(wrappers)) if(!Object.hasOwn(core,tag))issues.push({tag,field:'wrapper',missing:[],extra:[tag]});
  return {kind, count:Object.keys(wrappers).length, issues};
}
const readJson = p=>JSON.parse(readFileSync(p,'utf8'));
const locked = (lock, names)=>Object.fromEntries(names.map(name=>[name,lock.packages?.[`node_modules/${name}`]?.version??null]));
const runtimeNames=['@angular/core','@angular/forms','react','react-dom','vue','rxjs','typescript','@stencil/core','@stencil/angular-output-target','@stencil/react-output-target','@stencil/vue-output-target'];
export async function auditFrameworks(root) {
  const api=inventory(root), pkg=readJson(join(root,'package.json'));
  const read=p=>readFileSync(join(root,p),'utf8');
  const available=p=>existsSync(join(root,p));
  const wrappers={}, unavailable=[];
  for (const [kind,path,inspect] of [['angular','angular-build/src/generated/components.ts',inspectAngular],['vue','packages/vue/components.ts',inspectVue]]) {
    if (available(path)) wrappers[kind]=inspect(read(path)); else unavailable.push(path);
  }
  if (available('packages/react/components.ts')) {
    const barrel=inspectReactBarrel(read('packages/react/components.ts')); wrappers.react={};
    for(const [tag,entry] of Object.entries(barrel)) {
      const path=`packages/react/${entry.file}`;
      if(!available(path)){unavailable.push(path);continue;}
      const actual=inspectReact(read(path))[tag];
      if(actual)put(wrappers.react,tag,{...actual,barrelName:entry.name});
    }
  } else unavailable.push('packages/react/components.ts');
  const comparisons=Object.entries(wrappers).map(([kind,entries])=>compareWrappers(api.components,entries,kind));
  const names=Object.fromEntries(Object.keys(api.components).map(tag=>[tag,wrappers.react?.[tag]?.name??wrappers.vue?.[tag]?.name??wrappers.angular?.[tag]?.name??tag.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join('')]));
  const declarations={};
  for(const path of ['src/components.d.ts','dist/types/components.d.ts']) {
    if(!available(path)){unavailable.push(path);continue;}
    const inspected=inspectDeclarations(read(path));
    declarations[path]={count:Object.keys(inspected).length,issues:compareDeclarations(api.components,inspected,names)};
  }
  let exportTargets; try { const targets=await collectPackageFiles(root,pkg);exportTargets={passed:true,count:targets.length}; }catch(error){exportTargets={passed:false,errors:error.message.split('\n')};}
  const consumers={};
  for(const name of ['ensemble-angular-web','ensemble-angular','ensemble-react','ensemble-vue']) {
    const dir=join(root,'..',name), manifest=join(dir,'package.json');
    if(!existsSync(manifest)){consumers[name]={available:false};continue;}
    const cp=readJson(manifest), lockPath=join(dir,'package-lock.json'), src=join(dir,'src');
    const imports=new Set();let sourceFiles=0;
    if(existsSync(src))for(const file of readdirSync(src,{recursive:true}).filter(f=>/\.(?:tsx?|vue|html|css|scss)$/.test(f))) {
      sourceFiles++;
      for(const match of readFileSync(join(src,file),'utf8').matchAll(/['"](@ilecy\/ensemble-ui(?:\/[\w./-]+)?)['"]/g))imports.add(match[1]);
    }
    consumers[name]={available:true,sourceFiles,declaredDependencies:cp.dependencies??{},locked:existsSync(lockPath)?locked(readJson(lockPath),runtimeNames):null,packageReferences:sorted(imports),installedPackage:existsSync(join(dir,'node_modules/@ilecy/ensemble-ui/package.json')),buildCommand:cp.scripts?.build??null};
  }
  const forms=read('angular-build/forms/src/value-bridge.ts');
  const formTags=sorted([...forms.match(/export const formTags = \[([\s\S]*?)\] as const;/)?.[1]?.matchAll(/'(eui-[\w-]+)'/g)??[]].map(m=>m[1]));
  return {schema:1,sourceVersion:pkg.version,freshnessVerified:false,method:'Static source and generated-wrapper inventory; existing compiled target presence only. No framework imports, typechecking, consumer builds, or browser execution.',core:countContracts(api),
    peers:pkg.peerDependencies,locked:locked(readJson(join(root,'package-lock.json')),runtimeNames),exports:pkg.exports,exportTargets,
    buildOutputs:inspectFrameworkOutputs(root,pkg), angularRegistration:available('angular-build/src/generated/components.ts')?inspectAngularRegistrationBindings(read('angular-build/src/generated/components.ts')):null,
    unavailable,comparisons,declarations,wrappers,forms:{angularTags:formTags,reactEntry:pkg.exports['./react/forms']??null,vueEntry:pkg.exports['./vue/forms']??null},consumers};
}
