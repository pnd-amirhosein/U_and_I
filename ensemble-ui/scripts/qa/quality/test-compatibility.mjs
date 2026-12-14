import assert from 'node:assert/strict';
import {readFileSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {buildCompatibilityReport} from './compatibility-report.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
let report={schema:1,sourceVersion:pkg.version,passed:false,phase11Ready:false,productionReady:false};
try{
    const args=process.argv.slice(2);assert.equal(args.length,1,'Usage: npm run --silent test:qa:compatibility -- <full quality evidence directory>');
    const dir=realpathSync(resolve(args[0])),file=join(dir,'quality.json'),bytes=readFileSync(file),q=JSON.parse(bytes);
    assert.equal(q.sourceVersion,pkg.version,'Quality evidence version mismatch');assert.equal(q.scope,'full','Full quality evidence required; core review is not compatibility acceptance');assert.equal(q.passed,true,'Quality run failed');
    assert.ok(process.env.npm_execpath,'Run via npm run test:qa:compatibility');
    const r=spawnSync(process.execPath,[join(root,'scripts/qa/quality/test-quality.mjs'),'--review',dir],{cwd:root,encoding:'utf8',timeout:10*60*1000,maxBuffer:64*1024*1024,windowsHide:true});
    assert.ok(!r.error&&r.status===0&&!r.signal,`Quality review failed: ${r.error?.message??r.stderr??r.status}`);
    assert.ok(readFileSync(file).equals(bytes),'Quality report changed during review');
    report=buildCompatibilityReport(q,JSON.parse(r.stdout),dir,pkg);
    assert.ok(readFileSync(file).equals(bytes),'Quality report changed during compatibility summary');
}catch(e){report={schema:1,sourceVersion:pkg.version,passed:false,phase11Ready:false,productionReady:false,error:e.message};console.error(`FAIL ${e.message}`);process.exitCode=1;}
console.log(JSON.stringify(report,null,2));
