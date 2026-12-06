import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platform, arch, release, cpus } from 'node:os';
import { collectPackageFiles } from './_shared/package-exports.mjs';
import { inventory, iconInventory, iconChunkGroups } from './performance/inventory.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
try {
  const args=process.argv.slice(2);
  if (args.length && (args.length!==2||args[0]!=='--label'||!args[1].trim())) throw new Error('Use --label TEXT to describe the artifact provenance.');
  const label=args[1]??'unverified-existing-artifacts';
  const pkg=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));
  const lock=JSON.parse(readFileSync(resolve(root,'package-lock.json'),'utf8'));
  if (!process.env.npm_execpath) throw new Error('Run through npm run audit:performance.');
  const [pack]=JSON.parse(execFileSync(process.execPath,[process.env.npm_execpath,'pack','--dry-run','--offline','--ignore-scripts','--json'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}));
  if (pack.name!==pkg.name||pack.version!==pkg.version) throw new Error('Unexpected npm pack inventory');
  const result=inventory(root,pack.files.map(f=>f.path));
  const missingExports=[];
  const seenTargets=new Set();
  for (const [key,value] of Object.entries(pkg.exports)) for (const target of typeof value==='string'?[value]:Object.values(value)) {
    if (!target.includes('*')&&!existsSync(resolve(root,target))&&!seenTargets.has(`${key}:${target}`)) {missingExports.push({key,target});seenTargets.add(`${key}:${target}`);}
  }
  let exportVerification;
  try {exportVerification={passed:true,targets:(await collectPackageFiles(root,pkg)).length};}
  catch(error) {exportVerification={passed:false,details:error.message};}
  const iconRegistryEvidence=result.files.filter(f=>f.kind==='javascript'&&readFileSync(resolve(root,f.path),'utf8').includes('micro/academic-cap')).map(({path,raw,gzip,brotli})=>({path,raw,gzip,brotli}));
  const iconChunkEvidence=result.files.filter(f=>f.kind==='javascript').map(({path,raw,gzip,brotli})=>({path,raw,gzip,brotli,groups:iconChunkGroups(readFileSync(resolve(root,path),'utf8'))})).filter(f=>f.groups.length);
  const report={schema:1, sourceVersion:pkg.version, artifactLabel:label, freshnessVerified:false, missingExports, exportVerification, iconRegistryEvidence, iconChunkEvidence,
    environment:{node:process.version,platform:platform(),arch:arch(),release:release(),cpu:cpus()[0]?.model},
    method:{gzipLevel:9,brotliQuality:5,compression:'Independent files; sums are not network transfer or tarball sizes.',pack:'npm pack --dry-run --offline --ignore-scripts; existing files only'},
    npmPack:{fileCount:pack.entryCount??pack.files.length,tarballBytes:pack.size,unpackedBytes:pack.unpackedSize},
    runtimeDependencies:Object.entries(pkg.dependencies??{}).map(([name,range])=>({name,range,locked:lock.packages?.[`node_modules/${name}`]?.version??null})),
    icons:iconInventory(root),...result};
  console.log(JSON.stringify(report,null,2));
  if(!exportVerification.passed) console.error('WARNING: Missing declared export targets. Existing artifacts are incomplete; rebuild for an acceptance baseline.');
} catch(error) { console.error(`Performance inventory failed: ${error.message}`);process.exitCode=1; }
