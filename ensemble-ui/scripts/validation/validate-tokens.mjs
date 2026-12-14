import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import postcss from 'postcss';
import { auditTokens, scanTokenSource, withoutComments, externalThemeTokenNames, tokenMetadataDefinitions, expandSharedStyles } from './audit-tokens.mjs';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hookName = /^--eui-[a-z]+(?:-[a-z]+)*$/;

// JSON.parse alone silently accepts repeated keys. The existing TS parser
// preserves property nodes, including escaped spellings of the same key.
function registry(root, file, errors) {
    const path = `packages/core/tokens/${file}`;
    try {
        const source = readFileSync(join(root, path), 'utf8');
        const data = JSON.parse(source);
        const visit = node => {
            if (ts.isObjectLiteralExpression(node)) {
                const names = new Set();
                for (const prop of node.properties) {
                    const name = prop.name?.text;
                    if (names.has(name)) errors.push(`${path}: duplicate key ${name}`);
                    names.add(name);
                }
            }
            ts.forEachChild(node, visit);
        };
        visit(ts.parseJsonText(path, source));
        if (!record(data) || !Object.keys(data).length) throw new Error('expected a nonempty object');
        return data;
    } catch (error) {
        errors.push(`${path}: ${error.message}`);
        return {};
    }
}

export function validateTokenSources(root, css) {
    const errors = [];
    const primitives = scanTokenSource(css).definitions;
    const names = new Set(primitives.map(t => t.name));
    const semantic = registry(root, 'semantic.json', errors);
    const component = registry(root, 'component.json', errors);
    const known = new Set([...names, ...externalThemeTokenNames]);
    if (!primitives.length) errors.push('Primitive registry is empty');
    const ast = postcss.parse(css);
    if (ast.nodes.length !== 1 || ast.first.type !== 'rule' || ast.first.selector !== ':root' ||
        ast.first.nodes.length !== primitives.length || ast.first.nodes.some(node => node.type !== 'decl' || !names.has(node.prop) || node.important)) {
        errors.push('Primitive stylesheet must contain only literal custom property declarations in :root');
    }
    if (scanTokenSource(css).references.length) errors.push('Primitive values must not reference other custom properties');
    for (const t of primitives) {
        if (!/^--(?:color|space|radius|shadow|font|transition)-[\w-]+$/.test(t.name)) errors.push(`Invalid primitive name ${t.name}`);
        if (t.name.endsWith('-fontSize')) {
            const unit = /^--font-button(?:Sm|Md|Lg)-fontSize$/.test(t.name) ? 'rem' : 'px';
            if (!new RegExp(`^\\d+(?:\\.\\d+)?${unit}$`).test(t.value) || parseFloat(t.value) <= 0) errors.push(`Expected ${unit} typography size: ${t.name}`);
        }
        if (t.name.endsWith('-fontWeight') && (!/^\d+$/.test(t.value) || Number(t.value) < 100 || Number(t.value) > 900)) errors.push(`Expected 100–900 typography weight: ${t.name}`);
    }
    for (const [layer, entries] of [['semantic', semantic], ['component', component]]) {
        for (const [name, role] of Object.entries(entries)) {
            if (!hookName.test(name)) errors.push(`Invalid ${layer} name ${name}`);
            if (known.has(name)) errors.push(`Token name collision: ${name}`);
            known.add(name);
            const keys = layer === 'semantic' ? ['dark', 'light'] : ['component', 'fallback'];
            if (!record(role) || Object.keys(role).sort().join(',') !== keys.join(',') || keys.some(k => typeof role[k] !== 'string')) {
                errors.push(`Invalid ${layer} role shape: ${name}`);
                continue;
            }
            if (layer === 'semantic') {
                for (const scheme of keys) if (!names.has(role[scheme])) errors.push(`${name}: unknown ${scheme} primitive ${role[scheme]}`);
            } else {
                const owner = role.component === 'progress-bar' ? 'progressbar' : role.component;
                if (!/^[a-z]+(?:-[a-z]+)*$/.test(role.component) || !name.startsWith(`--eui-${owner}-`)) errors.push(`${name}: invalid component owner ${role.component}`);
                if (!names.has(role.fallback) && !Object.hasOwn(semantic, role.fallback)) errors.push(`${name}: unknown or cyclic fallback ${role.fallback}`);
            }
        }
    }
    // Avoid dereferencing malformed registries in the inventory.
    if (errors.length) return { errors };
    const report = auditTokens(root, css);
    for (const field of ['duplicateDefinitions', 'missingRequired', 'typographyMismatches', 'semanticMismatches', 'semanticMissingPrimitives', 'unregisteredSemanticReferences', 'componentMismatches', 'componentMissingFallbacks', 'componentNameCollisions']) {
        for (const issue of report[field]) errors.push(`${field}: ${typeof issue === 'string' ? issue : `${issue.file ?? 'registry'}${issue.line ? `:${issue.line}` : ''} ${issue.name}`}`);
    }
    for (const ref of report.optionalExternal) {
        if (!externalThemeTokenNames.includes(ref.name)) errors.push(`Unregistered external hook: ${ref.file}:${ref.line} ${ref.name}`);
    }
    // Shared roles are checked at each inclusion site, not at their definition.
    // Component hooks must remain local to their owner; shared declarations may
    // consume primitives or registered semantic roles only.
    for (const { file } of report.files) {
        const source = readFileSync(join(root, file), 'utf8');
        const shared = /^packages\/core\/theme\/_(?:popup|text-control)\.scss$/.test(file);
        let expanded = source;
        if (file.endsWith('.scss')) {
            try { expanded = expandSharedStyles(root, join(root, file), source); }
            catch (error) { errors.push(error.message); }
        }
        if (shared) {
            for (const ref of scanTokenSource(source).references) {
                if (!names.has(ref.name) && !Object.hasOwn(semantic, ref.name)) errors.push(`${file}:${ref.line} shared mixins require primitive or semantic references: ${ref.name}`);
            }
        } else {
            const refs = scanTokenSource(expanded).references.filter(ref => Object.hasOwn(semantic, ref.name));
            if (refs.length) {
                const seen = new Map();
                if (file.endsWith('.scss')) {
                    const cssAst = postcss.parse(withoutComments(expanded), { from: file });
                    cssAst.walkDecls(declaration => {
                        let scheme = 'light';
                        for (let parent = declaration.parent; parent; parent = parent.parent) {
                            if (parent.type === 'atrule' && ((parent.name === 'media' && /prefers-color-scheme\s*:\s*dark/.test(parent.params)) ||
                                (parent.name === 'include' && ['scheme.dark', 'scheme.shadow-dark'].includes(parent.params)))) scheme = 'dark';
                        }
                        for (const ref of scanTokenSource(declaration.value).references.filter(ref => Object.hasOwn(semantic, ref.name))) {
                            seen.set(ref.name, (seen.get(ref.name) ?? 0) + 1);
                            if (ref.primitiveFallback !== semantic[ref.name][scheme]) errors.push(`${file}:${declaration.source.start.line + ref.line - 1} ${ref.name}: expected ${scheme} fallback ${semantic[ref.name][scheme]}`);
                        }
                    });
                }
                for (const ref of refs) {
                    const count = seen.get(ref.name) ?? 0;
                    if (count === 0) errors.push(`Unsupported semantic reference context: ${file}:${ref.line} ${ref.name}`);
                    else seen.set(ref.name, count - 1);
                }
            }
        }
        for (const def of scanTokenSource(source).definitions) {
            if (Object.hasOwn(semantic, def.name) || Object.hasOwn(component, def.name)) errors.push(`${file}:${def.line} registered hook must remain unset by library defaults: ${def.name}`);
        }
    }
    const metadata = tokenMetadataDefinitions(root, css);
    for (const name of [...names, ...Object.keys(semantic), ...Object.keys(component)]) {
        if (!metadata.has(name)) errors.push(`Missing metadata definition: ${name}`);
    }
    return { errors, report };
}
