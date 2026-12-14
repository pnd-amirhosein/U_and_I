import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { auditCss, splitSelectors } from './audit-css.mjs';
import { withoutComments, expandSharedStyles } from './audit-tokens.mjs';

const rootPath = fileURLToPath(new URL('../../', import.meta.url));
const theme = 'packages/core/theme/';
const component = name => `src/components/${name}/${name}.scss`;
const shared = new Map([['popup', '_popup.scss'], ['textControl', '_text-control.scss']]);
const portals = new Map([
    [component('autocomplete'), ['.eui-autocomplete-suggestions']],
    [component('dropdown'), ['.eui-dropdown-suggestions']],
    [component('chips'), ['.eui-chips-suggestions', '.eui-chips-selected-menu']],
    [component('datepicker'), ['.eui-datepicker-menu']],
    [component('color-picker'), ['.eui-color-picker-popup']],
]);
const compatibility = new Map([
    [component('button'), 'Native Button class and attribute API'],
    [component('badge'), 'Native Badge class and attribute API'],
    [theme + 'global.scss', 'Document scheme, font, icon and opt-in autofill rules'],
    [theme + 'table.scss', 'Native Table utility API'],
    [theme + 'color-scheme.scss', 'Reviewed document and Shadow DOM scheme gates'],
]);
const normalize = value => value.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\s+/g, (match, quoted) => quoted ?? ' ').trim();
const keyframes = node => node.type === 'atrule' && /^(?:-\w+-)?keyframes$/i.test(node.name);
const parents = node => {
    const result = [];
    for (let p = node.parent; p && p.type !== 'root'; p = p.parent) result.unshift(p);
    return result;
};
const context = node => parents(node).map(p => normalize(p.type === 'rule' ? p.selector : `@${p.name} ${p.params}`)).join(' / ');
const physical = /^(?:left|right|(?:margin|padding|border|inset)-(?:left|right)(?:-|$)|border-(?:top|bottom)-(?:left|right)-radius$)/;
const sourceAst = (root, file) => postcss.parse(withoutComments(readFileSync(join(root, file), 'utf8')), { from: file });

// Remove quoted and functional contents only when looking for combinators.
// This is deliberately not a full CSS selector parser.
function outer(selector) {
    let depth = 0, quote = '', result = '';
    for (let i = 0; i < selector.length; i++) {
        const ch = selector[i];
        if (ch === '\\') { i++; continue; }
        if (quote) { if (ch === quote) quote = ''; continue; }
        if (ch === '"' || ch === "'") { quote = ch; continue; }
        if (ch === '(' || ch === '[') { depth++; continue; }
        if (ch === ')' || ch === ']') { depth--; continue; }
        if (depth === 0) result += ch;
    }
    return result;
}

export function ownedRoot(file, selector) {
    if (/[+~|]/.test(outer(selector)) || selector.includes('\\')) return false;
    const allowed = new Set([...file.owners, ...(portals.get(file.file) ?? [])]);
    const guard = /^:where\(([^()]*)\)/.exec(selector);
    if (guard) return splitSelectors(guard[1]).every(branch => {
        const match = /^((?:\.)?eui-[\w-]+)(?:\s+\.[\w-]+)?$/.exec(branch);
        return match && allowed.has(match[1]);
    });
    const match = /^((?:\.)?eui-[\w-]+)(?=$|[\s>:.#[\]])/.exec(selector);
    return !!match && allowed.has(match[1]);
}

function declarationExceptions(ast) {
    const important = [], directional = [];
    ast.walkDecls(d => {
        const item = { context: context(d), property: d.prop, value: normalize(d.value) };
        if (d.important) important.push(item);
        if (physical.test(d.prop)) directional.push(item);
    });
    return { important, directional };
}

// Candidate snapshot only. Existing native/global contracts are the only
// selectors eligible for exceptions. Never bless unknown component anchors.
export function cssBaseline(root, report = auditCss(root)) {
    const files = {};
    for (const file of report.files.filter(f => f.kind !== 'generated')) {
        const item = { maxDepth: file.maxDepth, deepRules: file.deepRules.length,
            ...declarationExceptions(sourceAst(root, file.file)) };
        const reason = compatibility.get(file.file);
        if (reason) item.roots = { reason, selectors: [...new Set(file.roots.filter(r => !ownedRoot(file, r.selector)).map(r => normalize(r.selector)))].sort() };
        files[file.file] = item;
    }
    return { schema: 1, files };
}

function extraEntries(current, approved) {
    const available = approved.map(x => JSON.stringify(x));
    return current.filter(item => {
        const i = available.indexOf(JSON.stringify(item));
        if (i < 0) return true;
        available.splice(i, 1);
        return false;
    });
}

function checkSyntax(root, file, ast, issues) {
    const imports = new Set();
    const complain = (node, message) => issues.push(`${file.file}:${node.source.start.line}: ${message}`);
    const isScheme = file.file === theme + 'color-scheme.scss';
    const isFonts = file.file === theme + 'fonts.scss';
    const isShared = [...shared.values()].some(name => file.file === theme + name);
    ast.walkAtRules('use', use => {
        const m = /^(["'])([^"']+)\1(?:\s+as\s+([\w-]+))?$/.exec(use.params);
        const imported = m && relative(root, resolve(root, dirname(file.file), m[2])).replaceAll('\\', '/');
        const alias = m?.[3];
        const valid = imported && !imports.has(alias ?? imported) && (
            (alias === 'scheme' && imported === theme + 'color-scheme') ||
            (shared.has(alias) && imported === theme + shared.get(alias).slice(1, -5)) ||
            (file.file === theme + 'global.scss' && !alias && ['tokens.scss', 'fonts.scss', 'table.scss'].some(n => imported === theme + n)));
        if (!valid || use.parent.type !== 'root') complain(use, `unreviewed Sass import: ${use.params}`);
        else imports.add(alias ?? imported);
    });
    ast.walkAtRules(node => {
        const { name, params } = node;
        if (['use', 'media', 'supports', 'container'].includes(name) || keyframes(node)) return;
        if (name === 'include') {
            const alias = params.split('.')[0];
            const valid = imports.has(alias) && ((alias === 'scheme' && node.nodes &&
                (params === 'scheme.dark' && !file.owners.some(tag => tag === 'eui-checkbox') || params === 'scheme.shadow-dark' && file.roots.every(r => r.kind === 'shadow'))) ||
                (shared.has(alias) && /^[\w-]+\.[\w-]+$/.test(params) && !node.nodes));
            if (!valid) complain(node, `unreviewed Sass include: ${params}`);
            return;
        }
        if (isScheme && ['mixin', 'if', 'else', 'content'].includes(name)) return;
        if (isFonts && name === 'font-face' && node.parent.type === 'root') return;
        if (isShared && name === 'mixin' && node.parent.type === 'root' && /^[\w-]+$/.test(params) && node.nodes?.length && node.nodes.every(n => n.type === 'decl' && !n.prop.startsWith('$') && !n.prop.startsWith('--'))) return;
        complain(node, `unreviewed at-rule @${name}`);
    });
    ast.walkRules(rule => {
        if (parents(rule).some(keyframes)) return;
        if (rule.selector.includes('#{')) complain(rule, 'selector interpolation requires architecture review');
        if (parents(rule).some(p => p.type === 'rule') && file.kind === 'component' && !file.roots.every(r => ['shadow', 'scoped'].includes(r.kind))) {
            for (const selector of splitSelectors(rule.selector)) {
                // Reject new nesting forms that can move the selected element
                // outside its owner. Ordinary descendants remain supported.
                if (selector.includes('&') && (!selector.startsWith('&') || selector.slice(1).includes('&') || /[+~]/.test(outer(selector)) || /^&[\w-]/.test(selector))) complain(rule, `potential escaping nested selector: ${selector}`);
            }
        }
    });
    if (isShared && ast.nodes.some(n => n.type !== 'atrule' || n.name !== 'mixin')) issues.push(`${file.file}: shared foundations must emit declarations only`);
    if (file.kind === 'component' && ast.nodes.some(n => n.type === 'decl' && !n.prop.startsWith('$'))) issues.push(`${file.file}: unowned top-level declaration`);
    try { expandSharedStyles(root, join(root, file.file), ast.toString()); }
    catch (error) { issues.push(error.message); }
}

export function verifyCss(root = rootPath, baseline = JSON.parse(readFileSync(join(root, 'scripts/validation/css-baseline.json'), 'utf8'))) {
    if (baseline.schema !== 1 || !baseline.files || typeof baseline.files !== 'object') throw new Error('Unsupported CSS baseline schema');
    const report = auditCss(root), issues = [], animations = new Map();
    for (const item of report.missingStyles) issues.push(`${item.tag}: missing declared stylesheet ${item.file}`);
    for (const file of report.unownedComponentStyles) issues.push(`${file}: unowned component stylesheet`);
    for (const file of report.files.filter(f => f.kind !== 'generated')) {
        const old = baseline.files[file.file] ?? { maxDepth: 3, deepRules: 0, important: [], directional: [] };
        const ast = sourceAst(root, file.file);
        const exception = compatibility.has(file.file) ? old.roots?.selectors ?? [] : [];
        for (const rule of file.roots) {
            if (['shadow', 'scoped'].includes(rule.kind) || ownedRoot(file, rule.selector) || exception.includes(normalize(rule.selector))) continue;
            issues.push(`${file.file}:${rule.line}: unowned selector ${rule.selector}`);
        }
        if (file.maxDepth > old.maxDepth) issues.push(`${file.file}: nesting depth ${file.maxDepth} exceeds ${old.maxDepth}`);
        if (file.deepRules.length > old.deepRules) issues.push(`${file.file}: deeply nested rules ${file.deepRules.length} exceed ${old.deepRules}`);
        const current = declarationExceptions(ast);
        for (const [kind, label] of [['important', '!important'], ['directional', 'physical horizontal property']]) {
            for (const d of extraEntries(current[kind], old[kind])) issues.push(`${file.file}: unreviewed ${label}: ${d.context} / ${d.property}: ${d.value}`);
        }
        for (const frame of file.keyframes) {
            const prefix = file.file.split('/').at(-2);
            if (file.kind !== 'component' || !new RegExp(`^eui-${prefix}-[\\w-]+$`).test(frame.name)) issues.push(`${file.file}:${frame.line}: unowned keyframe ${frame.name}`);
            if (animations.has(frame.name)) issues.push(`${file.file}:${frame.line}: duplicate keyframe ${frame.name} (also ${animations.get(frame.name)})`);
            animations.set(frame.name, file.file);
        }
        checkSyntax(root, file, ast, issues);
    }
    return { issues, summary: report.summary };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        if (process.argv.includes('--snapshot')) console.log(JSON.stringify(cssBaseline(rootPath), null, 2));
        else {
            const { issues, summary } = verifyCss();
            if (issues.length) throw new Error(`CSS architecture review required:\n${issues.join('\n')}`);
            console.log(`CSS architecture verified: ${summary.componentStylesheets} component stylesheets, ${summary.maxDepth} maximum nesting depth, ${summary.important} reviewed important declarations, ${summary.physical} reviewed physical declarations.`);
        }
    } catch (error) { console.error(error.message); process.exitCode = 1; }
}
