import { fileURLToPath } from 'node:url';
import { auditDocumentation } from './metadata/audit.mjs';
try {
  console.log(JSON.stringify(auditDocumentation(fileURLToPath(new URL('../',import.meta.url))),null,2));
  console.error('Metadata inventory complete. Review discovery, documentation gaps and existing artifact freshness; this is an advisory audit, not a build gate.');
} catch (error) {
  console.error(`Metadata audit failed: ${error.message}`);
  process.exitCode = 1;
}
