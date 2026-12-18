import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { root } from '../helpers/component-source.mjs';
import { consumerDependencies } from '../../qa/consumers/consumer-plan.mjs';

const ts=createRequire(import.meta.url)('typescript');
const read=path=>readFileSync(join(root,path),'utf8').replaceAll('\r\n','\n');
const pkg=JSON.parse(read('package.json'));
const guide=read('installation.md');
const ids=['angular-form','react-form','vue-form','native-field','theme'];
const normalize=p=>p.replaceAll('\\','/');

// Only the explicitly reviewed runnable snippets. Other code blocks include
// illustrative HTML, shell commands and generated tables, not TS modules.
function examples(text){
  const markers=[...text.matchAll(/<!-- eui:consumer-example:([\w-]+) -->/g)].map(m=>m[1]);
  const matches=[...text.matchAll(/<!-- eui:consumer-example:([\w-]+) -->\n```(ts|tsx|vue)\n([\s\S]*?)\n```/g)];
  assert.deepEqual(markers,ids,'Consumer example markers must be unique and complete');
  assert.deepEqual(matches.map(m=>m[1]),ids,'Every example must contain its reviewed fenced block');
  return new Map(matches.map(([,id,lang,code])=>[id,{lang,code}]));
}
function syntax(id,{lang,code}){
  const source=lang==='vue'?/^<script setup lang="ts">\n([\s\S]*?)\n<\/script>\n\n<template>\n[\s\S]*?\n<\/template>$/.exec(code)?.[1]:code;
  assert.ok(source,`Missing Vue script setup or template: ${id}`);
  const file=ts.createSourceFile(`${id}.${lang==='tsx'?'tsx':'ts'}`,source,ts.ScriptTarget.Latest,true,lang==='tsx'?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  assert.deepEqual(file.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[],`Invalid example syntax: ${id}`);
  return file;
}
function euiImports(file){
  return file.statements.filter(ts.isImportDeclaration).filter(n=>n.moduleSpecifier.text==='@ilecy/ensemble-ui'||n.moduleSpecifier.text.startsWith('@ilecy/ensemble-ui/'));
}
function declarationTarget(entry){
  const key=entry==='@ilecy/ensemble-ui'?'.':'.'+entry.slice('@ilecy/ensemble-ui'.length);
  const target=pkg.exports[key]?.types;
  assert.ok(target,`No public declaration export: ${entry}`);
  return normalize(join(root,target));
}
const snippets=examples(guide);
const parsed=new Map([...snippets].map(([id,s])=>[id,syntax(id,s)]));
const opts={strict:true,noEmit:true,skipLibCheck:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,types:[]};
// Resolve named exports using real compiler declarations, including aliased
// re-exports. No synthetic framework peers or fabricated template typechecks.
const paths=[...new Set([...parsed.values()].flatMap(f=>euiImports(f).map(n=>declarationTarget(n.moduleSpecifier.text))))];
const program=ts.createProgram(paths,opts);
const checker=program.getTypeChecker();
function checkImports(file){
  for(const node of euiImports(file)){
    const entry=node.moduleSpecifier.text, decl=program.getSourceFile(declarationTarget(entry));
    assert.ok(decl,`Missing compiled declaration: ${entry}`);
    const symbol=checker.getSymbolAtLocation(decl);
    assert.ok(symbol,`No module symbol: ${entry}`);
    const exports=new Map(checker.getExportsOfModule(symbol).map(s=>[s.name,s]));
    const clause=node.importClause;
    assert.ok(clause&&!clause.name&&clause.namedBindings&&ts.isNamedImports(clause.namedBindings),`Expected explicit named imports: ${entry}`);
    for(const binding of clause.namedBindings.elements){
      const name=(binding.propertyName??binding.name).text, exported=exports.get(name);
      assert.ok(exported,`Unknown public export: ${entry}#${name}`);
      if(!clause.isTypeOnly&&!binding.isTypeOnly){
        const resolved=exported.flags&ts.SymbolFlags.Alias?checker.getAliasedSymbol(exported):exported;
        assert.ok(resolved.flags&ts.SymbolFlags.Value,`Not a runtime export: ${entry}#${name}`);
      }
    }
  }
}
function checkNative(id,code=snippets.get(id).code){
  const file=normalize(join(root,`__consumer_guidance__/${id}.ts`));
  const options={...opts,baseUrl:root,paths:Object.fromEntries(euiImports(parsed.get(id)).map(n=>[n.moduleSpecifier.text,[declarationTarget(n.moduleSpecifier.text)]]))};
  const host=ts.createCompilerHost(options), readFile=host.readFile,fileExists=host.fileExists;
  host.readFile=f=>normalize(f)===file?code:readFile(f);host.fileExists=f=>normalize(f)===file||fileExists(f);
  return ts.getPreEmitDiagnostics(ts.createProgram([file],options,host)).map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n'));
}
function wrapperOnly(id,framework){
  const entries=euiImports(parsed.get(id)).map(n=>n.moduleSpecifier.text);
  assert.deepEqual(entries,[`@ilecy/ensemble-ui/${framework}`,`@ilecy/ensemble-ui/${framework}/forms`]);
}

test('current consumer guide has five complete, uniquely marked parseable setup examples',()=>{
  assert.equal(parsed.size,5);
  assert.throws(()=>examples(guide.replace('<!-- eui:consumer-example:theme -->','')),/markers/);
  assert.throws(()=>examples(guide.replace('<!-- eui:consumer-example:theme -->','<!-- eui:consumer-example:native-field -->')),/markers/);
});
test('every example imports real named exports from the public packaged declarations',()=>{
  for(const file of parsed.values()) checkImports(file);
  assert.equal(paths.length,8);
});
test('example import verification rejects unknown exports and type-only runtime imports',()=>{
  assert.throws(()=>checkImports(syntax('bad',{lang:'ts',code:"import { NotARealExport } from '@ilecy/ensemble-ui/angular';"})),/Unknown public export/);
  assert.throws(()=>checkImports(syntax('bad',{lang:'ts',code:"import { ThemeOverrides } from '@ilecy/ensemble-ui/theme';"})),/Not a runtime export/);
});
test('native controlled field example typechecks against the actual public Components and event declarations',()=>{
  assert.deepEqual(checkNative('native-field'),[]);
  assert.ok(checkNative('native-field',snippets.get('native-field').code.replace('input.value = event.detail','input.value = 42')).length>0);
  const code=snippets.get('native-field').code;
  assert.ok(code.indexOf('Object.assign(input, initial)')<code.indexOf('document.body.append(input)'));
  assert.match(code,/valueMode: 'controlled'/);
});
test('theme example typechecks against actual public theme token and lifecycle declarations',()=>{
  assert.deepEqual(checkNative('theme'),[]);
  assert.ok(checkNative('theme',snippets.get('theme').code.replace('--eui-action-primary','--not-a-real-token')).length>0);
  assert.match(snippets.get('theme').code,/return \(\) => theme\.dispose\(\)/);
});
test('Angular Forms example chooses wrapper registration and one reactive Forms owner',()=>{
  wrapperOnly('angular-form','angular');
  const code=snippets.get('angular-form').code;
  assert.match(code,/imports: \[ReactiveFormsModule, EuiInput, EuiValueAccessor\]/);
  assert.match(code,/\[formControl\]="name"/);
  assert.match(code,/new FormControl\('', \{ nonNullable: true \}\)/);
  assert.match(code,/name\.reset\(\)/);
  assert.doesNotMatch(code,/\[(?:value|disabled|valueMode)\]|\(valueChange\)|CUSTOM_ELEMENTS_SCHEMA/);
});
test('React Forms example binds exactly one hook owner and resets application state',()=>{
  wrapperOnly('react-form','react');const code=snippets.get('react-form').code;
  assert.match(code,/useEuiField\('eui-input', \{ value: name, onChange: setName \}\)/);
  assert.match(code,/<EuiInput \{\.\.\.field\.fieldProps\} \/>/);
  assert.match(code,/onClick=\{\(\) => setName\(''\)\}/);
  assert.doesNotMatch(code,/onValueChange|valueMode=/);
});
test('Vue Forms example uses a reactive getter, top-level computed binding and one template ref',()=>{
  wrapperOnly('vue-form','vue');const code=snippets.get('vue-form').code;
  assert.match(code,/useEuiField\('eui-input', \(\) => \(\{/);
  assert.match(code,/const fieldProps = field\.fieldProps/);
  assert.match(code,/<EuiInput v-bind="fieldProps" :ref="field\.ref" \/>/);
  assert.match(code,/@click="name = ''"/);
  assert.doesNotMatch(code,/v-model|@valueChange|:value=/);
});
test('historical framework profiles are distinguished from declared peers and final acceptance',()=>{
  const lock=JSON.parse(read('package-lock.json'));
  const alternate=consumerDependencies(lock,'compatibility');
  // Historical Phase 11 evidence is not the current compatibility profile.
  assert.ok(guide.includes("React 18.3.1")&&guide.includes("Vue 3.4.38"));
  const matrixGuide=read("docs/FRAMEWORK-CONSUMER-MATRIX.md");
  assert.equal(alternate.react,"18.3.1");
  assert.equal(alternate.vue,"3.5.42");
  assert.ok(matrixGuide.includes(`React/React DOM ${alternate.react}`)&&matrixGuide.includes(`Vue ${alternate.vue}`));
  assert.match(guide,/1.0.0 scoped candidate passed the framework matrix/);
  assert.match(guide,/Angular hydration/);
  assert.match(guide,/Vue registers before fresh client-side host creation but defers during hydration/);
});
test('upgrade runbook preserves previous artifact and lockfile, validates installed identity and avoids forced resolution',()=>{
  assert.match(guide,/previously authorized artifact, manifest and lockfile together/);
  assert.match(guide,/npm ls @ilecy\/ensemble-ui/);
  assert.match(guide,/Do not use forced peer resolution/);
  assert.match(guide,/A lockfile rollback alone does not roll back installed files/);
  assert.match(guide,/Do not change the producer's reviewed baselines/);
});
test('local tarball guidance keeps working dependencies and publication safeguards intact',()=>{
  assert.equal(pkg.private,false);
  assert.equal(pkg.scripts.prepublishOnly,'npm run verify:licenses && npm run verify:security');
  assert.match(guide,/Do not run it in a working checkout just to upgrade EUI/);
  assert.match(guide,/Offline install reports ENOTCACHED/);
  assert.match(guide,/npm install @ilecy\/ensemble-ui/);
});
