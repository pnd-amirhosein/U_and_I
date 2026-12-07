import { createRequire } from 'node:module';
const ts = createRequire(import.meta.url)('typescript');

// A literal JSX slot is a declaration, not proof of arbitrary child support.
// The class-level @slot tags describe those declarations, never create new ones.
export function slotDocumentation(node, source) {
  const names = new Set();
  function visit(child) {
    if ((ts.isJsxOpeningElement(child) || ts.isJsxSelfClosingElement(child)) && child.tagName.getText(source) === 'slot') {
      const attr = child.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText(source) === 'name');
      if (attr && (!attr.initializer || !ts.isStringLiteral(attr.initializer) || !attr.initializer.text)) {
        throw Error(`Unsupported slot name in ${source.fileName}`);
      }
      names.add(attr ? attr.initializer.text : '');
    }
    ts.forEachChild(child, visit);
  }
  visit(node);
  const descriptions = new Map();
  for (const doc of node.jsDoc ?? []) {
    for (const tag of doc.tags ?? []) {
      if (tag.tagName.text !== 'slot') continue;
      const text = ts.getTextOfJSDocComment(tag.comment)?.trim() ?? '';
      const match = /^(?:(\S+)\s+)?-\s+([\s\S]+)$/.exec(text);
      if (!match || !match[2].trim()) throw Error(`Invalid @slot description in ${source.fileName}: ${text}`);
      const name = match[1] ?? '';
      if (descriptions.has(name)) throw Error(`Duplicate @slot ${name || '(default)'} in ${source.fileName}`);
      if (!names.has(name)) throw Error(`Undeclared @slot ${name || '(default)'} in ${source.fileName}`);
      descriptions.set(name, match[2].trim().replaceAll('\r\n', '\n'));
    }
  }
  return [...names].sort().map(name => ({ name, description: descriptions.get(name) ?? '' }));
}

export function compareSlotDocumentation(source, components) {
  let total = 0, documented = 0, defaultSlots = 0, namedSlots = 0, componentsWithSlots = 0;
  const missingDescriptions = [], differences = [];
  for (const component of source) {
    const expected = component.slotDocumentation;
    const actual = components?.[component.tag]?.slots;
    if (expected.length) componentsWithSlots++;
    for (const slot of expected) {
      total++;
      if (slot.name) namedSlots++; else defaultSlots++;
      if (slot.description) documented++; else missingDescriptions.push(`${component.tag}.${slot.name || '(default)'}`);
    }
    if (!Array.isArray(actual) || actual.length !== expected.length || expected.some((slot, i) =>
      actual[i]?.name !== slot.name || actual[i]?.description !== slot.description)) differences.push(component.tag);
  }
  return { total, documented, defaultSlots, namedSlots, componentsWithSlots, missingDescriptions, differences,
    passed: !missingDescriptions.length && !differences.length };
}
