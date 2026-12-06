import { fileURLToPath } from 'node:url';
import { auditFrameworks } from './_shared/framework-audit.mjs';
try {
  const report=await auditFrameworks(fileURLToPath(new URL('../',import.meta.url)));
  console.log(JSON.stringify(report,null,2));
  console.error('Framework inventory complete. Generated artifact freshness and consumer compatibility are not established by this report. Review unavailable files and comparisons.');
} catch(error) { console.error(`Framework audit failed: ${error.message}`); process.exitCode=1; }
