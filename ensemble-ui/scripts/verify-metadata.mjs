import { fileURLToPath } from 'node:url';
import { verifyMetadata } from './metadata/verify.mjs';
try {
  const result = verifyMetadata(fileURLToPath(new URL('../', import.meta.url)));
  console.log(`Metadata verification passed: ${result.components} components, ${result.props} properties, complete discovery catalog, property descriptions, ${result.memberReference.events.total} events, ${result.memberReference.methods.total} methods and ${result.slotReference.total} slots, ${result.tokenReference.total} token catalog entries and ${result.tokenReference.usages} component-token references and ${result.exampleReference.total} framework examples${result.playgroundReference ? ` and ${result.playgroundReference.primary} playground recipes / ${result.playgroundReference.controls} controls` : ''}${result.installationReference ? ` and ${result.installationReference.migrationRows} installation migration rows` : ''}${result.documentationReference ? ` and ${result.documentationReference.typeCatalogEntries} type catalog entries / ${result.documentationReference.documentedComponents} component descriptions` : ''}.`);
} catch (error) {
  console.error(`Metadata verification failed: ${error.message}`);
  process.exitCode = 1;
}
