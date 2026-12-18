import { compareDocumentationReference } from './documentation-reference.mjs';
import { inspectInstallation, installationContractPath } from './installation-reference.mjs';
import { comparePlayground } from '../playground/catalog.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareArtifact, sourceComponents } from './audit.mjs';
import { compareDiscovery, readCatalog } from './catalog.mjs';
import { comparePropertyDocumentation } from './property-docs.mjs';

import { compareExampleReference } from './example-reference.mjs';
import { compareTokenReference } from './token-reference.mjs';
import { compareSlotDocumentation } from './slot-docs.mjs';
import { compareMemberDocumentation } from './member-docs.mjs';

/** Validate the built inventory against authored contracts, not hardcoded counts. */
export function verifyMetadata(root, manifest = JSON.parse(readFileSync(join(root, 'dist/metadata/manifest.json'), 'utf8'))) {
  if (manifest.schemaVersion !== 1) throw Error('Unsupported metadata manifest schema');
  const source = sourceComponents(root);
  const catalog = readCatalog(root, source.map(c => c.tag));
  const discovery = compareDiscovery(catalog, manifest.components);
  if (!discovery.passed) throw Error(`Metadata discovery parity failed: ${JSON.stringify(discovery)}`);
  const rows = Object.entries(manifest.components).map(([tag, value]) => ({ ...value, tag }));
  const comparison = compareArtifact(source, rows, 'manifest');
  for (const component of source) {
    const actual = manifest.components[component.tag];
    if (actual.sourceFile !== component.sourceFile) throw Error(`Metadata source path mismatch: ${component.tag}`);
    if (!Array.isArray(actual.tokens)) throw Error(`Missing metadata tokens: ${component.tag}`);
  }
  for (const row of comparison.components) {
    if (Object.values(row.members.props).some(names => names.length)) throw Error(`Metadata property parity failed: ${row.tag} ${JSON.stringify(row.members.props)}`);
  }
  const propertyReference = comparePropertyDocumentation(source, manifest.components);
  if (!propertyReference.passed) throw Error(`Metadata property documentation parity failed: ${JSON.stringify(propertyReference)}`);
  const memberReference = compareMemberDocumentation(source, manifest.components);
  if (!memberReference.passed) throw Error(`Metadata event/method parity failed: ${JSON.stringify(memberReference)}`);
  const slotReference = compareSlotDocumentation(source, manifest.components);
  if (!slotReference.passed) throw Error(`Metadata slot parity failed: ${JSON.stringify(slotReference)}`);
  const tokenReference = compareTokenReference(root, source, manifest);
  if (!tokenReference.passed) throw Error(`Metadata token/style parity failed: ${JSON.stringify(tokenReference)}`);
  const exampleReference = compareExampleReference(root, catalog, source, manifest);
  if (!exampleReference.passed) throw Error(`Metadata framework example parity failed: ${JSON.stringify(exampleReference)}`);
  const playgroundReference = existsSync(join(root,'scripts/playground/policy.mjs')) ? comparePlayground(root,source,manifest) : undefined;
  if (playgroundReference && !playgroundReference.passed) throw Error(`Playground parity failed: ${JSON.stringify(playgroundReference)}`);
  const installationReference = existsSync(join(root,installationContractPath)) ? inspectInstallation(root,source) : undefined;
  if (installationReference && !installationReference.passed) throw Error(`Installation reference parity failed: ${JSON.stringify(installationReference)}`);
  const documentationReference = existsSync(join(root,'scripts/metadata/documentation-reference.mjs')) ? compareDocumentationReference(root,source,catalog,manifest) : undefined;
  if (documentationReference && !documentationReference.passed) throw Error(`Documentation reference parity failed: ${JSON.stringify(documentationReference)}`);
  if (!readFileSync(join(root, 'dist/metadata/index.d.ts')).equals(readFileSync(join(root, 'scripts/metadata/types/manifest.ts')))) throw Error('Stale metadata type contract');
  return { components: source.length, props: source.reduce((n, c) => n + c.members.Prop.length, 0), discovery, propertyReference, memberReference, slotReference, tokenReference, exampleReference, ...(playgroundReference?{playgroundReference}:{}), ...(installationReference?{installationReference}:{}), ...(documentationReference?{documentationReference}:{}) };
}
