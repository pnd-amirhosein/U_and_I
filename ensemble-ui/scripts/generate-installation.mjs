import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderInstallationGuide, renderInstallationTables, installationContractPath } from './metadata/installation-reference.mjs';
const root=new URL('../',import.meta.url);
const guide=new URL('installation.md',root);
const read=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
try {
  const result=renderInstallationGuide(readFileSync(guide,'utf8').replaceAll('\r\n','\n'),renderInstallationTables(read('package.json'),read(installationContractPath)));
  writeFileSync(fileURLToPath(guide),result);
  console.log('Installation guide tables regenerated.');
} catch(error) { console.error(error.message); process.exitCode=1; }
