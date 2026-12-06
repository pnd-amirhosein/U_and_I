import { readFileSync } from 'node:fs';
import { checkBudgets, parseBudgetReport } from './performance/check-budgets.mjs';
try {
    const args=process.argv.slice(2);
    if(args.length!==1||args[0].startsWith('--'))throw new Error('Usage: npm run verify:performance -- performance-package.json');
    const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
    const policy=JSON.parse(readFileSync(new URL('./performance/budgets.json',import.meta.url),'utf8'));
    const result=checkBudgets(parseBudgetReport(readFileSync(args[0])),policy,pkg.version);
    console.log(JSON.stringify(result,null,2));
    if(!result.passed){console.error(`Performance budgets failed: ${result.failures.join('; ')}`);process.exitCode=1;}
    else console.error('Performance budgets passed. Report freshness remains self-reported; run build and pack:check separately.');
}catch(error){console.error(`Performance budget verification failed: ${error.message}`);process.exitCode=1;}
