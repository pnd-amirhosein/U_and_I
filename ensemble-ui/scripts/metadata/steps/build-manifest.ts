import fs from 'node:fs/promises';

import { log } from '../../_shared/logger.mjs';
import { PATHS, ROOT } from '../config';
import { readTokenCatalog } from '../token-reference.mjs';
import { sourceComponents } from '../audit.mjs';
import { readRecipes, buildExamples } from '../example-reference.mjs';
import { readCatalog } from '../catalog.mjs';
import type { EnsembleUIManifest, ManifestProp } from '../types/manifest';
import type { NormalizedComponent } from '../types/pipeline';
import { readJson, writeJson } from '../utils/json';

export async function buildManifest(): Promise<void> {
  log.step('Building public manifest and type contract');

  const components = await readJson<NormalizedComponent[]>(PATHS.normalizedProps);

  const catalog = readCatalog(ROOT, components.map(component => component.tag));

  const examples = buildExamples(readRecipes(ROOT, catalog, sourceComponents(ROOT)), catalog);

  const manifest: EnsembleUIManifest = {
    schemaVersion: 1,
    tokenCatalog: readTokenCatalog(ROOT),
    components: Object.fromEntries(
      components.map(component => [
        component.tag,
        {
          sourceFile: component.sourceFile,
          discovery: catalog[component.tag],
          props: component.props.map(({ decoratorArgs: _internal, ...prop }) => prop as ManifestProp),
          tokens: component.tokens ?? [],
          events: component.events,
          methods: component.methods,
          slots: component.slots,
          styleContract: component.styleContract,
          examples: examples[component.tag]
        }
      ])
    )
  };

  await writeJson(PATHS.manifest, manifest);

  // The public type contract ships beside manifest.json.
  await fs.copyFile(PATHS.publicTypesSource, PATHS.publicTypes);

  log.success(`Built manifest for ${Object.keys(manifest.components).length} components.`);
}
