import { fileURLToPath } from 'node:url';
import { auditFrameworks } from '../_shared/framework-audit.mjs';
try {
  const report=await auditFrameworks(fileURLToPath(new URL('../../',import.meta.url)));
  console.log(JSON.stringify(report,null,2));
  if (!report.exportTargets.passed) {
    console.error('Compiled export targets are incomplete; generated wrapper parity does not establish distribution completeness.');
    for (const command of report.buildOutputs.recoveryCommands) console.error(`Missing-stage recovery: ${command}`);
    console.error('For release verification: npm run build && npm run pack:check');
  }
  console.error('Framework inventory complete. Generated artifact freshness and consumer compatibility are not established by this report. Review unavailable files and comparisons.');
} catch(error) { console.error(`Framework audit failed: ${error.message}`); process.exitCode=1; }
