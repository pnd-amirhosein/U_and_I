import { fileURLToPath } from 'node:url';
import { inspectInventory } from './inventory.mjs';
try {
  const report=inspectInventory(fileURLToPath(new URL('../../../',import.meta.url)));
  console.log(JSON.stringify(report,null,2));
  if(!report.passed)process.exitCode=1;
}catch(error){console.log(JSON.stringify({schema:1,passed:false,error:error.message},null,2));process.exitCode=1;}
