import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const categories = ['actions', 'forms', 'navigation', 'date-time', 'data-display', 'layout', 'feedback'];
const text = value => typeof value === 'string' && value.trim() === value && value.length > 0;

/** An exact catalog for registered tags, not an alternative registration list. */
export function validateCatalog(catalog, tags) {
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) throw Error('Invalid component catalog');
  if (!tags.length || new Set(tags).size !== tags.length) throw Error('Empty or duplicate discovered tags');
  const missing = tags.filter(tag => !Object.hasOwn(catalog, tag));
  const extra = Object.keys(catalog).filter(tag => !tags.includes(tag));
  if (missing.length || extra.length) throw Error(`Catalog parity: missing [${missing.join(', ')}]; extra [${extra.join(', ')}]`);
  for (const tag of tags) {
    const item = catalog[tag];
    if (!item || !text(item.title) || !text(item.description) || !categories.includes(item.category) || !['primary', 'supporting'].includes(item.role)) throw Error(`Invalid discovery entry: ${tag}`);
    if (Object.keys(item).some(key => !['title', 'category', 'description', 'role', 'keywords', 'parentTag'].includes(key))) throw Error(`Unknown discovery field: ${tag}`);
    if (!Array.isArray(item.keywords) || !item.keywords.length || item.keywords.some(k => !text(k) || k !== k.toLowerCase()) || new Set(item.keywords).size !== item.keywords.length) throw Error(`Invalid discovery keywords: ${tag}`);
    if (item.role === 'supporting') {
      const parent = Object.hasOwn(catalog, item.parentTag) && catalog[item.parentTag];
      if (!parent || item.parentTag === tag || parent.role !== 'primary' || parent.category !== item.category) throw Error(`Invalid discovery parent: ${tag}`);
    } else if (Object.hasOwn(item, 'parentTag')) throw Error(`Primary entry must not have a parent: ${tag}`);
  }
  return catalog;
}

export function readCatalog(root, tags) {
  return validateCatalog(JSON.parse(readFileSync(join(root, 'scripts/metadata/catalog.json'), 'utf8')), tags);
}

export function compareDiscovery(catalog, components) {
  if (!components || typeof components !== 'object' || Array.isArray(components)) throw Error('Invalid manifest component map');
  const missing = Object.keys(catalog).filter(tag => !Object.hasOwn(components, tag));
  const extra = Object.keys(components).filter(tag => !Object.hasOwn(catalog, tag));
  const differences = Object.keys(catalog).filter(tag => Object.hasOwn(components, tag) && !sameEntry(catalog[tag], components[tag]?.discovery));
  return { missing, extra, differences, passed: !missing.length && !extra.length && !differences.length };
}

function sameEntry(expected, actual) {
  return actual && typeof actual === 'object' && Object.keys(expected).length === Object.keys(actual).length &&
    Object.entries(expected).every(([key, value]) => Object.hasOwn(actual, key) && JSON.stringify(value) === JSON.stringify(actual[key]));
}
