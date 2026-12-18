import fs from 'node:fs/promises';

import { log } from '../../_shared/logger.mjs';
import { tokenMetadataDefinitions } from '../../validation/audit-tokens.mjs';
import { PATHS, ROOT } from '../config';
import { inspectComponentTokens } from '../token-reference.mjs';
import type { NormalizedComponent } from '../types/pipeline';
import { readJson, writeJson } from '../utils/json';

export async function extractTokens(): Promise<void> {
  log.step('Resolving component token usage');

  const components = await readJson<NormalizedComponent[]>(PATHS.normalizedProps);
  const definitions: Map<string, string> = tokenMetadataDefinitions(ROOT, await fs.readFile(PATHS.tokenSource, 'utf8'));

  let usages = 0;
  let unresolved = 0;
  let fallbackBacked = 0;

  for (const component of components) {
    const result = inspectComponentTokens(ROOT, component, definitions);
    component.tokens = result.tokens.map(token => ({ name: token.name, value: token.value }));
    component.styleContract = result.styleContract;
    usages += result.tokens.length;
    unresolved += result.required;
    fallbackBacked += result.fallback;
  }

  await writeJson(PATHS.normalizedProps, components);

  log.success(`Resolved ${usages} token usages from ${definitions.size} definitions.`);
  if (fallbackBacked) log.info(`${fallbackBacked} token usages outside the generated registry have explicit fallbacks.`);
  if (unresolved) log.warn(`${unresolved} token usages outside the generated registry lack a fallback.`);
}
