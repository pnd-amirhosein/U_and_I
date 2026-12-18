// Run after a complete build: native examples against the published declarations.
// This does not compile React, Angular or Vue templates.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ts = createRequire(import.meta.url)('typescript');
const root = fileURLToPath(new URL('../../',import.meta.url));
const manifest = JSON.parse(readFileSync(join(root,'dist/metadata/manifest.json'),'utf8'));
const normalize = p => p.replaceAll('\\','/');
const files = new Map(Object.entries(manifest.components).flatMap(([tag,c]) => (c.examples??[])
  .filter(e=>e.framework==='native').map(e=>[normalize(join(root,`__example_check__/${tag}.ts`)),e.code])));
const expected = Object.values(manifest.components).filter(c=>c.discovery?.role==='primary').length;
if (!expected || files.size!==expected) throw Error(`Missing native examples: ${files.size}/${expected}`);
const options={strict:true,noEmit:true,skipLibCheck:true,target:ts.ScriptTarget.ES2022,
  module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,baseUrl:root,
  paths:{'@ilecy/ensemble-ui/components':['dist/types/components.d.ts'],'@ilecy/ensemble-ui/loader':['loader/index.d.ts']},types:[]};
const host=ts.createCompilerHost(options);
const read=host.readFile,exists=host.fileExists;
host.readFile=f=>files.get(normalize(f))??read(f);
host.fileExists=f=>files.has(normalize(f))||exists(f);
const diagnostics=ts.getPreEmitDiagnostics(ts.createProgram([...files.keys()],options,host));
if (diagnostics.length) {
  console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:f=>f,getCurrentDirectory:()=>root,getNewLine:()=> '\n'}));
  process.exitCode=1;
} else console.log(`Native example type verification passed: ${files.size} modules against packaged declarations.`);
