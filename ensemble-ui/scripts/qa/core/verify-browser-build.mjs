import {fileURLToPath} from 'node:url';
import {inspectBrowserBuild} from '../browser-build.mjs';
const report=inspectBrowserBuild(fileURLToPath(new URL('../../../',import.meta.url)));
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
