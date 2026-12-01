import fs from 'node:fs/promises';
import path from 'node:path';
import fg from 'fast-glob';

import { log } from '../../_shared/logger.mjs';
import { readComponentTokens, readSemanticTokens, scanTokenSource } from '../../audit-tokens.mjs';
import { PATHS, ROOT } from '../config';
import type { ManifestToken } from '../types/manifest';
import type { NormalizedComponent } from '../types/pipeline';
import { readJson, writeJson } from '../utils/json';

function tokenDefinitions(scss: string): Map<string, string> {
  const definitions = new Map<string, string>();
  const regex = /(--[A-Za-z0-9_-]+)\s*:\s*([^;]+);/g;

  for (const match of scss.matchAll(regex)) {
    definitions.set(match[1].trim(), match[2].trim().replace(/\s+/g, ' '));
  }

  return definitions;
}

async function componentTokens(
  component: NormalizedComponent,
  definitions: Map<string, string>
): Promise<{ tokens: ManifestToken[]; required: number; fallback: number }> {
  const directory = path.dirname(path.resolve(ROOT, component.sourceFile));
  const files = await fg('**/*.scss', { cwd: directory, absolute: true, onlyFiles: true });
  // A token is fallback-backed only if every occurrence has a fallback.
  const names = new Map<string, boolean>();

  for (const file of files) {
    const scss = await fs.readFile(file, 'utf8');
    for (const { name, fallback } of scanTokenSource(scss).references) {
      names.set(name, (names.get(name) ?? true) && fallback);
    }
  }

  const tokens = [...names.keys()]
    .sort((a, b) => a.localeCompare(b))
    .map(name => ({ name, value: definitions.get(name) }));
  const unresolved = tokens.filter(token => token.value === undefined);
  const fallback = unresolved.filter(token => names.get(token.name)).length;
  return { tokens, required: unresolved.length - fallback, fallback };
}

export async function extractTokens(): Promise<void> {
  log.step('Resolving component token usage');

  const components = await readJson<NormalizedComponent[]>(PATHS.normalizedProps);
  const definitions = tokenDefinitions(await fs.readFile(PATHS.tokenSource, 'utf8'));
  // The manifest's value remains a string. For semantic hooks, report the
  // documented light fallback expression, not a purported computed value.
  const semantic = readSemanticTokens(ROOT) as Record<string, { light: string; dark: string }>;
  for (const [name, role] of Object.entries(semantic)) {
    if (definitions.has(role.light)) definitions.set(name, `var(${role.light})`);
  }

  const componentRoles = readComponentTokens(ROOT) as Record<string, { component: string; fallback: string }>;
  for (const [name, role] of Object.entries(componentRoles)) {
    if (!definitions.has(name) && definitions.has(role.fallback)) {
      const fallback = semantic[role.fallback];
      definitions.set(name, fallback
        ? `var(${role.fallback}, var(${fallback.light}))`
        : `var(${role.fallback})`);
    }
  }

  let usages = 0;
  let unresolved = 0;
  let fallbackBacked = 0;

  for (const component of components) {
    const result = await componentTokens(component, definitions);
    component.tokens = result.tokens;
    usages += result.tokens.length;
    unresolved += result.required;
    fallbackBacked += result.fallback;
  }

  await writeJson(PATHS.normalizedProps, components);

  log.success(`Resolved ${usages} token usages from ${definitions.size} definitions.`);
  if (fallbackBacked) log.info(`${fallbackBacked} token usages outside the generated registry have explicit fallbacks.`);
  if (unresolved) log.warn(`${unresolved} token usages outside the generated registry lack a fallback.`);
}
