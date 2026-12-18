// Real npm tarball installation in a disposable, unrelated directory. Never
// rebuilds or alters the library/showcases. Offline by default; --online opts
// into registry access for a cold dependency cache.
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync, mkdirSync, rmSync, lstatSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {consumerDependencies,profileIds} from './consumer-plan.mjs';
import {runConsumerBrowserProcess} from './consumer-browser-process.mjs';
import { inventory } from '../../_shared/api-contracts.mjs';
import { collectPackageFiles } from '../../_shared/package-exports.mjs';
import { verifyPackageLayout } from '../../_shared/package-layout.mjs';
import { serverCases } from '../../framework/ssr-contracts.mjs';
import { runSsrProcess } from '../../_shared/ssr-process.mjs';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
const lock = JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8'));
const args=process.argv.slice(2);
const offline = !args.includes('--online');
const profile=args.find(a=>a.startsWith('--matrix-profile='))?.slice(17);
const report = { schema: 1, sourceVersion: pkg.version, freshnessVerified: false, node: process.version,
    method: 'Actual npm tarball installed in a separate temporary directory; pinned direct framework peers; transitive dependencies resolved by npm; no lifecycle scripts; public metadata JSON, native strict typing, framework consumer typing and DOM-free server probes. No browser hydration.', offline, passed: false, checks: [] };
const npm = process.env.npm_execpath;
const work = mkdtempSync(join(tmpdir(), 'eui-packed-consumer-'));
function run(file, args, cwd, label, timeout=180000) {
    const child = spawnSync(process.execPath,[file,...args],{cwd,encoding:'utf8',timeout,maxBuffer:8*1024*1024,windowsHide:true});
    if (child.error || child.status !== 0 || child.signal) throw Error(`${label}: ${child.error?.message ?? child.signal ?? child.status}\n${(child.stderr??'').slice(-10000)}\n${(child.stdout??'').slice(-10000)}`);
    return child.stdout;
}
try {
    assert.ok(npm,'Run through npm run test:package:consumer');
    assert.ok(args.every(a=>a==='--online'||a===`--matrix-profile=${profile}`)&&new Set(args).size===args.length&&(!args.some(a=>a.startsWith('--matrix-profile='))||profileIds.includes(profile)),'Invalid packed consumer arguments');
    if(profile){report.profile=profile;report.method='Independent npm tarball consumer with exact direct peer profile, strict declarations, DOM-free server probes and real Chromium Angular Forms / React and Vue form-library hydration.';}
    const expected = await collectPackageFiles(root,pkg);
    verifyPackageLayout(root);
    const [pack] = JSON.parse(run(npm,['pack','--offline','--ignore-scripts','--json','--pack-destination',work],root,'npm pack'));
    assert.equal(pack.name,pkg.name); assert.equal(pack.version,pkg.version);
    assert.equal(basename(pack.filename),pack.filename);
    const packed = new Set(pack.files.map(file=>file.path));
    for (const file of expected) assert.ok(packed.has(file),`Missing from tarball: ${file}`);
    verifyPackageLayout(root,packed);
    report.checks.push({ name:'tarball',files:pack.files.length,bytes:pack.size,exportTargets:expected.length });
    const consumer = join(work,'consumer'); mkdirSync(consumer);
    const names = ['@angular/core','@angular/common','@angular/compiler','@angular/forms','@angular/platform-browser','rxjs','react','react-dom','vue','@types/react','@types/react-dom'];
    const dependencies = profile?consumerDependencies(lock,profile):Object.fromEntries(names.map(name=>{
        const version = lock.packages?.[`node_modules/${name}`]?.version;
        assert.ok(version,`Missing locked consumer dependency: ${name}`); return [name,version];
    }));
    writeFileSync(join(consumer,'package.json'),JSON.stringify({name:'eui-packed-consumer',private:true,type:'module',dependencies:{...dependencies,'@ilecy/ensemble-ui':`file:../${pack.filename}`}},null,2));
    run(npm,['install','--loglevel=error',...(offline?['--offline']:[]),'--ignore-scripts','--no-audit','--no-fund',...(profile?['--package-lock','--strict-peer-deps','--legacy-peer-deps=false','--force=false']:['--no-package-lock'])],consumer,'npm install');
    const installed = join(consumer,'node_modules', '@ilecy/ensemble-ui');
    assert.ok(!lstatSync(installed).isSymbolicLink(),'Tarball installation must not be a link');
    assert.notEqual(realpathSync(installed),realpathSync(root));
    assert.equal(JSON.parse(readFileSync(join(installed,'package.json'),'utf8')).version,pkg.version);
    verifyPackageLayout(installed,packed);
    // Both producer and installed copy have the same inventory and bytes.
    for(const file of packed) assert.ok(readFileSync(join(root,file)).equals(readFileSync(join(installed,file))),`Installed byte mismatch: ${file}`);
    report.checks.push({name:'independent installation',dependencies,verifiedFiles:packed.size});
    const digest=base=>createHash('sha256').update(JSON.stringify([...packed].sort().map(file=>[file,createHash('sha256').update(readFileSync(join(base,file))).digest('hex')]))).digest('hex');
    if(profile){
        report.packageDigest=digest(installed);
        report.resolvedDependencies=Object.fromEntries(Object.keys(dependencies).map(name=>[name,JSON.parse(readFileSync(join(consumer,'node_modules',name,'package.json'),'utf8')).version]));
        assert.deepEqual(report.resolvedDependencies,dependencies,'Installed direct versions differ from plan');
        const installedLock=readFileSync(join(consumer,'package-lock.json'));
        report.dependencyLockDigest=createHash('sha256').update(installedLock).digest('hex');
        report.resolvedTree=Object.entries(JSON.parse(installedLock).packages).filter(([path])=>path).map(([path,pkg])=>({path,version:pkg.version,integrity:pkg.integrity??null}));
    }
    // Read through the public package export from the independent consumer,
    // without importing a framework, Stencil runtime, or repository scripts.
    const metadataRequire=createRequire(join(consumer,'package.json'));
    const manifest=metadataRequire('@ilecy/ensemble-ui/metadata/manifest.json');
    assert.equal(manifest.schemaVersion,1);
    assert.equal(manifest.packageVersion,pkg.version);
    const registrations=Object.keys(manifest.components);
    const props=Object.values(manifest.components).flatMap(c=>c.props);
    assert.ok(props.every(p=>Object.hasOwn(manifest.typeCatalog,p.documentation.declaredType)));
    const primary=registrations.filter(tag=>manifest.components[tag].discovery.role==='primary');
    assert.deepEqual(Object.keys(manifest.interactive).sort(),primary.sort());
    report.checks.push({name:'metadata consumer contract',components:registrations.length,properties:props.length,typeCatalogEntries:Object.keys(manifest.typeCatalog).length,recipes:primary.length});
    for(const file of ['native-consumer.mts','framework-consumer.tsx','ssr-worker.mjs','ssr-contracts.mjs']) copyFileSync(join(root,'scripts/framework',file),join(consumer,file));
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
    for(const [name,file,options] of [
        ['native NodeNext declarations','native-consumer.mts',['--module','nodenext','--skipLibCheck','false']],
        ['native bundler declarations','native-consumer.mts',['--module','esnext','--moduleResolution','bundler','--skipLibCheck','false']],
        ['framework bundler consumer declarations','framework-consumer.tsx',['--module','esnext','--moduleResolution','bundler','--jsx','react-jsx','--skipLibCheck','true']],
    ]) {
        run(tsc,['--noEmit','--strict','--target','es2022','--lib','es2022,dom',...options,file],consumer,name);
        report.checks.push({name});
    }
    const tags=Object.keys(inventory(root).components);
    report.serverResults=serverCases.map(name=>runSsrProcess({root:consumer,worker:join(consumer,'ssr-worker.mjs'),name,tags}));
    report.passed=report.serverResults.every(result=>result.passed && !result.stderr.includes('MODULE_TYPELESS_PACKAGE_JSON'));
    if(!report.passed) throw Error('Packed server contract or module-format warning failed');
    if(profile){
        report.passed=false;
        runConsumerBrowserProcess({root,consumer,report});
        report.samePackage=digest(root)===report.packageDigest&&digest(installed)===report.packageDigest;
        assert.equal(report.samePackage,true,'Producer or installed package changed during run');
        report.passed=true;
    }
} catch(error) { report.passed=false; report.error=error.message; process.exitCode=1; }
finally { try{rmSync(work,{recursive:true,force:true,maxRetries:5,retryDelay:200});}catch(error){report.passed=false;report.cleanupError=error.message;process.exitCode=1;} }
console.log(JSON.stringify(report,null,2));
