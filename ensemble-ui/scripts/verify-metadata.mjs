import { fileURLToPath } from 'node:url';
import { verifyMetadata } from './metadata/verify.mjs';
try {
  const result = verifyMetadata(fileURLToPath(new URL('../', import.meta.url)));
  console.log(`Metadata verification passed: ${result.components} components, ${result.props} properties, complete discovery catalog, property descriptions, ${result.memberReference.events.total} events and ${result.memberReference.methods.total} methods.`);
} catch (error) {
  console.error(`Metadata verification failed: ${error.message}`);
  process.exitCode = 1;
}
