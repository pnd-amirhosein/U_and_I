import { kindOf } from './inventory.mjs';

// Deterministic limits on a complete audit:performance report. No elapsed-time,
// heap or browser scheduling limits. This is not a build-freshness certificate.
export function checkBudgets(report, policy, expectedVersion) {
    const failures=[], checks=[];
    const check=(name,passed,actual,expected)=>{
        checks.push({name,passed,actual,expected});
        if(!passed)failures.push(name);
    };
    const integer=n=>Number.isSafeInteger(n)&&n>=0;
    const limit=(name,actual,max)=>check(name,integer(actual)&&actual<=max,actual,`<= ${max}`);
    const minimum=(name,actual,min)=>check(name,integer(actual)&&actual>=min,actual,`>= ${min}`);
    if(!report||report.schema!==1||!Array.isArray(report.files)||!report.files.length)throw new Error('Expected a complete schema-1 audit:performance JSON report (not a summary)');
    if(policy.schema!==1)throw new Error('Unsupported budget policy');
    check('source version',report.sourceVersion===expectedVersion,report.sourceVersion,expectedVersion);
    const files=new Map(), totals={raw:0,gzip:0,brotli:0};
    for(const f of report.files){
        if(!f||typeof f.path!=='string'||!f.path||f.path.includes('\\')||f.path.split('/').some(s=>!s||s==='.'||s==='..')||files.has(f.path)||f.kind!==kindOf(f.path)||Object.keys(totals).some(k=>!integer(f[k])))throw new Error(`Invalid inventory file: ${f?.path}`);
        files.set(f.path,f);for(const k of Object.keys(totals))totals[k]+=f[k];
    }
    check('inventory file count',report.total?.files===files.size&&report.npmPack?.fileCount===files.size,files.size,'matches total and npm pack');
    check('unpacked byte count',report.npmPack?.unpackedBytes===totals.raw,report.npmPack?.unpackedBytes,totals.raw);
    for(const k of Object.keys(totals)){
        check(`inventory ${k} reconciliation`,report.total?.[k]===totals[k],report.total?.[k],totals[k]);
        limit(`package ${k} bytes`,totals[k],policy.package[k]);
    }
    limit('npm tarball bytes',report.npmPack?.tarballBytes,policy.package.tarballBytes);
    check('export verification',report.exportVerification?.passed===true&&Array.isArray(report.missingExports)&&report.missingExports.length===0,report.exportVerification,'passed, no missing exports');
    minimum('export targets',report.exportVerification?.targets,policy.minimumExports);
    const fonts=[...files.values()].filter(f=>f.kind==='font');
    const paths=fonts.map(f=>f.path).sort();
    check('published font paths',JSON.stringify(paths)===JSON.stringify([...policy.fontPaths].sort()),paths,policy.fontPaths);
    limit('published font bytes',fonts.reduce((n,f)=>n+f.raw,0),policy.fontBytes);
    const icons=report.icons;
    check('split icon architecture',icons?.architecture==='essential-plus-type-modules',icons?.architecture,'essential-plus-type-modules');
    minimum('icon count',icons?.svgCount,policy.icons.minimumEntries);
    check('registry completeness',integer(icons?.svgCount)&&icons.svgCount===icons.registryEntries,icons?.registryEntries,icons?.svgCount);
    limit('eager icon source bytes',icons?.eagerSource?.raw,policy.icons.eagerSourceRaw);
    const expectedGroups=['essential','micro','mini','outline','solid'];
    const evidence=report.iconChunkEvidence;
    if(!Array.isArray(evidence))throw new Error('Missing compiled icon chunk evidence');
    const chunkPaths=new Set();
    for(const chunk of evidence){
        const f=files.get(chunk?.path);
        if(!f||f.kind!=='javascript'||chunkPaths.has(chunk.path)||Object.keys(totals).some(k=>chunk[k]!==f[k])||!Array.isArray(chunk.groups)||!chunk.groups.length||chunk.groups.some(g=>!expectedGroups.includes(g)))throw new Error(`Invalid icon chunk evidence: ${chunk?.path}`);
        chunkPaths.add(chunk.path);
        check(`separated icon groups: ${chunk.path}`,chunk.groups.length===1,chunk.groups,'one group');
        if(chunk.groups.includes('essential')){
            limit(`essential raw: ${chunk.path}`,chunk.raw,policy.icons.essentialChunkRaw);
            limit(`essential gzip: ${chunk.path}`,chunk.gzip,policy.icons.essentialChunkGzip);
        }else limit(`deferred raw: ${chunk.path}`,chunk.raw,policy.icons.deferredChunkRaw);
    }
    for(const prefix of policy.icons.outputPrefixes)for(const group of expectedGroups){
        const count=evidence.filter(c=>c.path.startsWith(prefix)&&c.groups.includes(group)).length;
        check(`${prefix} ${group} chunk`,count===1,count,1);
    }
    return {schema:1,sourceVersion:report.sourceVersion,baselineVersion:policy.baselineVersion,artifactLabel:report.artifactLabel,freshnessVerified:false,passed:failures.length===0,checks,failures};
}

// PowerShell 5.1 redirection commonly writes UTF-16LE with BOM.
export function parseBudgetReport(bytes){
    const encoding=bytes[0]===0xff&&bytes[1]===0xfe?'utf16le':'utf8';
    return JSON.parse(bytes.toString(encoding).replace(/^\uFEFF/,''));
}
