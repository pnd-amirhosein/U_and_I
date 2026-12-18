import fs from 'node:fs/promises';

import { log } from '../../_shared/logger.mjs';
import { PATHS, ROOT } from '../config';
import { readTokenCatalog } from '../token-reference.mjs';
import { sourceComponents } from '../audit.mjs';
import { readRecipes, buildExamples } from '../example-reference.mjs';
import { buildDocumentationMetadata } from '../documentation-reference.mjs';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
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

  if (existsSync(join(ROOT, 'scripts/metadata/documentation-reference.mjs'))) {
    Object.assign(manifest, buildDocumentationMetadata(ROOT, sourceComponents(ROOT), catalog, manifest));
  }
  // JSON is a machine-readable contract; one line per catalog entry keeps
  // diffs local to the changed component/type/token and recovers whitespace
  // overhead without removing any existing data or changing schema 1.
  const { tokenCatalog, components: entries, typeCatalog, interactive, ...header } = manifest;
  if (typeCatalog && interactive && tokenCatalog) {
    const sections = Object.entries({ tokenCatalog, components: entries, typeCatalog, interactive }).map(([name, values]) =>
      `  ${JSON.stringify(name)}: {\n${Object.entries(values).map(([key, value]) =>
        `    ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n')}\n  }`);
    await fs.mkdir(dirname(PATHS.manifest), { recursive: true });
    await fs.writeFile(PATHS.manifest, `${JSON.stringify(header, null, 2).slice(0, -2)},\n${sections.join(',\n')}\n}\n`, 'utf8');
  } else {
    await writeJson(PATHS.manifest, manifest);
  }

  // The public type contract ships beside manifest.json.
  await fs.copyFile(PATHS.publicTypesSource, PATHS.publicTypes);

  log.success(`Built manifest for ${Object.keys(manifest.components).length} components.`);
}
