import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { withoutComments } from './audit-tokens.mjs';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const postcss = require('postcss');
const rootPath = fileURLToPath(new URL('../../', import.meta.url));
const slash = path => path.replaceAll('\\', '/');
const files = (root, dir, pattern) => readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && pattern.test(entry.name))
  .map(entry => slash(relative(root, join(entry.parentPath ?? entry.path, entry.name)))).sort();
const decorators = node => ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [];
const native = new Set(['a', 'button', 'input', 'textarea', 'select', 'option', 'label', 'fieldset', 'legend', 'form', 'dialog', 'details', 'summary', 'progress', 'meter']);
const relevant = /^(?:aria-[\w-]+|role|tabindex|id|for|htmlfor|name|type|href|disabled|readonly|required|form|value|checked|defaultvalue|defaultchecked|autocomplete|autofocus|inert|hidden|title|alt|placeholder|on\w+)$/i;
const action = /^(?:on)?(?:click|dblclick|mouse(?:down|up|move)|pointer(?:down|up|move)|touch(?:start|end|move)|key(?:down|up|press)|focus(?:in|out)?|blur|input|change|submit|reset)$/i;
const formApi = /^(?:attachInternals|setFormValue|setValidity|setCustomValidity|checkValidity|reportValidity|requestSubmit|formAssociatedCallback|formDisabledCallback|formResetCallback|formStateRestoreCallback)$/;
const valueText = (node, source) => !node ? '(presence)' : ts.isStringLiteralLike(node) ? node.text : node.getText(source);
const literal = node => node && ts.isStringLiteralLike(node) ? node.text : null;
function parse(file, text, kind = ts.ScriptKind.TSX) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  if (source.parseDiagnostics.length) throw new Error(`Cannot parse accessibility source: ${file}`);
  return source;
}

/** Syntactic evidence, not rendered DOM or a conformance score. */
export function inspectAccessibilitySource(file, text) {
  const source = parse(file, text);
  const line = node => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const result = [];
  for (const cls of source.statements.filter(ts.isClassDeclaration)) {
    const component = decorators(cls).find(d => ts.isCallExpression(d.expression) && d.expression.expression.getText(source) === 'Component');
    if (!component) continue;
    const options = component.expression.arguments[0];
    if (!options || !ts.isObjectLiteralExpression(options)) throw new Error(`Nonliteral component options: ${file}`);
    const option = name => options.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(source).replace(/^['"]|['"]$/g, '') === name)?.initializer;
    const tag = literal(option('tag'));
    if (!tag) throw new Error(`Nonliteral component tag: ${file}`);
    const entry = { tag, file, line: line(component), shadow: !!option('shadow') && option('shadow').kind !== ts.SyntaxKind.FalseKeyword,
      formAssociated: option('formAssociated')?.getText(source) ?? null, elements: [], calls: [], assignments: [], listeners: [], methods: [], props: [], internals: [], objectAttributes: [] };
    for (const member of cls.members) {
      const name = member.name?.getText(source);
      for (const d of decorators(member)) {
        if (!ts.isCallExpression(d.expression)) continue;
        const kind = d.expression.expression.getText(source);
        if (kind === 'Listen') entry.listeners.push({ line: line(d), event: literal(d.expression.arguments[0]), expression: d.expression.getText(source), method: name });
        if (kind === 'Method') entry.methods.push({ line: line(d), name });
        if (kind === 'Prop') entry.props.push({ line: line(d), name });
        if (kind === 'AttachInternals') entry.internals.push({ line: line(d), name });
      }
      if (name && formApi.test(name)) entry.calls.push({ line: line(member), kind: 'form-member', expression: name });
    }
    function visit(node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const element = node.tagName.getText(source);
        const attrs = [], spreads = [];
        for (const attr of node.attributes.properties) {
          if (ts.isJsxSpreadAttribute(attr)) spreads.push(attr.expression.getText(source));
          else if (relevant.test(attr.name.getText(source)) || attr.name.getText(source) === 'innerHTML') {
            attrs.push({ name: attr.name.getText(source), value: valueText(attr.initializer, source), line: line(attr) });
          }
        }
        // Keep all element sites (including passive markup and delegated custom controls).
        entry.elements.push({ line: line(node), element, nativeSemanticElement: native.has(element), attrs, spreads });
      }
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : '';
        let kind;
        if (name === 'createElement') kind = 'create-element';
        else if (name === 'addEventListener' || name === 'removeEventListener') kind = 'listener';
        else if (['focus', 'blur', 'focusNativeControl'].includes(name)) kind = 'focus';
        else if (formApi.test(name)) kind = 'form-api';
        else if (name === 'syncCompoundForm') kind = 'form-sync';
        else if (['getNativeAttributes', 'withoutInteractionFlags'].includes(name)) kind = 'attribute-forwarding';
        else if (['setAttribute', 'removeAttribute', 'toggleAttribute'].includes(name)) {
          const attr = literal(node.arguments[0]);
          if (attr === null || relevant.test(attr)) kind = 'attribute-write';
        }
        if (kind) entry.calls.push({ line: line(node), kind, target: callee.getText(source), argument: literal(node.arguments[0]), expression: node.getText(source) });
      }
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(node.left)) {
        const property = node.left.name.text;
        if (action.test(property) || relevant.test(property) || property === 'innerHTML') entry.assignments.push({ line: line(node), property, target: node.left.getText(source), value: node.right.getText(source) });
      }
      if (ts.isPropertyAssignment(node)) {
        const name = ts.isStringLiteralLike(node.name) ? node.name.text : node.name.getText(source);
        if (/^(?:aria-[\w-]+|role|tabindex)$/i.test(name)) entry.objectAttributes.push({ line: line(node), name, value: node.initializer.getText(source) });
      }
      ts.forEachChild(node, visit);
    }
    visit(cls);
    result.push(entry);
  }
  return result;
}

export function inspectAccessibilityStyles(file, text) {
  const ast = postcss.parse(withoutComments(text.replace(/\r\n/g, '\n')), { from: file });
  const result = { file, focusRules: [], outlineSuppression: [], reducedMotion: [], forcedColors: [], hiddenRules: [] };
  const context = node => { const path = []; for (let p = node.parent; p && p.type !== 'root'; p = p.parent) path.unshift(p.type === 'rule' ? p.selector : `@${p.name} ${p.params}`); return path; };
  ast.walkRules(rule => { if (/:focus(?:-visible|-within)?\b/.test(rule.selector)) result.focusRules.push({ line: rule.source.start.line, selector: rule.selector, context: context(rule) }); });
  ast.walkAtRules('media', rule => {
    for (const [feature, key] of [['prefers-reduced-motion', 'reducedMotion'], ['forced-colors', 'forcedColors']]) {
      if (new RegExp(`\\b${feature}\\b`).test(rule.params)) result[key].push({ line: rule.source.start.line, query: rule.params });
    }
  });
  ast.walkDecls(decl => {
    const entry = { line: decl.source.start.line, property: decl.prop, value: decl.value, context: context(decl) };
    if (/^outline(?:-style|-width)?$/i.test(decl.prop) && /^(?:none|0(?:px)?)\b/i.test(decl.value)) result.outlineSuppression.push(entry);
    if ((decl.prop === 'display' && decl.value === 'none') || (decl.prop === 'visibility' && decl.value === 'hidden')) result.hiddenRules.push(entry);
  });
  return result;
}

// Inspect authored Angular integration and generator configuration, not generated wrapper output.
export function inspectAngularSource(file, text) {
  const source = parse(file, text, ts.ScriptKind.TS);
  const evidence = [];
  function visit(node) {
    if (ts.isIdentifier(node) && ['ControlValueAccessor', 'NG_VALUE_ACCESSOR', 'NG_VALIDATORS', 'valueAccessorConfigs', 'registerOnChange', 'registerOnTouched', 'setDisabledState', 'writeValue'].includes(node.text)) {
      evidence.push({ line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, identifier: node.text });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { file, evidence };
}

export function auditAccessibility(root = rootPath) {
  const read = file => readFileSync(join(root, file), 'utf8');
  const components = files(root, 'src/components', /\.tsx$/).flatMap(file => inspectAccessibilitySource(file, read(file))).sort((a, b) => a.tag.localeCompare(b.tag, 'en'));
  if (new Set(components.map(c => c.tag)).size !== components.length) throw new Error('Duplicate component registration');
  const styles = [...files(root, 'src/components', /\.scss$/), ...files(root, 'packages/core/theme', /\.scss$/)].filter(file => !file.endsWith('/tokens.scss')).map(file => inspectAccessibilityStyles(file, read(file)));
  const angular = ['stencil.config.ts', ...files(root, 'angular-build', /\.tsx?$/).filter(file => !file.startsWith('angular-build/src/generated/') && !file.endsWith('.d.ts'))].map(file => inspectAngularSource(file, read(file)));
  const hasKey = c => c.elements.some(e => e.attrs.some(a => /^onkey(?:down|up|press)$/i.test(a.name))) || c.listeners.some(l => /(?:^|:)key(?:down|up|press)$/i.test(l.event ?? '')) || c.calls.some(call => call.kind === 'listener' && /^key(?:down|up|press)$/i.test(call.argument ?? '')) || c.assignments.some(a => /^onkey(?:down|up|press)$/i.test(a.property));
  const count = predicate => components.filter(predicate).length;
  return { scope: 'Handwritten component TSX and SCSS evidence, authored Angular generator/adapter source. Syntax inventory only; not rendered DOM, transitive behavior, accessibility tree or WCAG conformance.',
    summary: { components: components.length, shadowComponents: count(c => c.shadow), nativeSemanticElementSites: components.reduce((n, c) => n + c.elements.filter(e => e.nativeSemanticElement).length, 0),
      componentsWithNativeSemanticElements: count(c => c.elements.some(e => e.nativeSemanticElement)), componentsWithKeyboardEvidence: count(hasKey),
      componentsWithExplicitJsxRole: count(c => c.elements.some(e => e.attrs.some(a => a.name.toLowerCase() === 'role'))),
      componentsWithFocusMethod: count(c => c.methods.some(m => m.name === 'setFocus')), componentsWithFormAssociatedTrue: count(c => c.formAssociated === 'true'),
      componentsWithFormApiEvidence: count(c => c.calls.some(call => call.kind.startsWith('form-'))), stylesheets: styles.length,
      stylesheetsWithFocusRules: styles.filter(s => s.focusRules.length).length, stylesheetsWithReducedMotion: styles.filter(s => s.reducedMotion.length).length,
      stylesheetsWithForcedColors: styles.filter(s => s.forcedColors.length).length, angularFiles: angular.length, angularFilesWithAccessorEvidence: angular.filter(a => a.evidence.length).length }, components, styles, angular };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = auditAccessibility();
  console.log(JSON.stringify(process.argv.includes('--summary') ? report.summary : report, null, 2));
}
