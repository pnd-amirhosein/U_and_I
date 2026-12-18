import { existsSync, lstatSync, readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
const ts = createRequire(import.meta.url)('typescript');
const slash = value => value.split(sep).join('/');
const coreScopes = ['dist/ensemble-ui', 'dist/esm', 'dist/components'];
const frameworkScopes = ['dist-react', 'dist-vue'];
export const moduleScopes = [...coreScopes, ...frameworkScopes, 'dist/theme'];
const privateApf = ['dist-angular/package.json', 'dist-angular/forms/package.json'];
const canonicalTypes = ['dist/packages/core/utils/helpers/types.d.ts', 'dist/packages/core/utils/helpers/enums.d.ts'];
function assert(condition, message) { if (!condition) throw new Error(message); }
function entries(dir) {
    return readdirSync(dir, { withFileTypes: true }).sort((a,b)=>a.name.localeCompare(b.name));
}
function files(dir) {
    return entries(dir).flatMap(entry => {
        const path = join(dir, entry.name);
        assert(!entry.isSymbolicLink(), `Unexpected generated link: ${path}`);
        return entry.isDirectory() ? files(path) : [path];
    });
}
function stencilTrees(dir) {
    return entries(dir).flatMap(entry => {
        const path = join(dir, entry.name);
        assert(!entry.isSymbolicLink(), `Unexpected generated link: ${path}`);
        return !entry.isDirectory() ? [] : entry.name === '.stencil' ? [path] : stencilTrees(path);
    });
}
// Stencil may emit declarations for external packages under a path derived from
// its temporary compiler directory. Public generated imports expect dist/packages.
// Move only recognized declarations; fail on ambiguity rather than overwrite.
export function relocateDeclarations(root) {
    const dir = join(root, 'dist/types');
    const trees = stencilTrees(dir), planned = new Map();
    for (const tree of trees) {
        for (const source of files(tree)) {
            const local = slash(relative(tree, source));
            if (local === 'stencil.config.d.ts') continue;
            assert(/^packages\/(core|icons)\/.+\.d\.ts$/.test(local), `Unrecognized Stencil declaration output: ${source}`);
            const target = join(root, 'dist', local), bytes = readFileSync(source);
            if (existsSync(target)) {
                assert(lstatSync(target).isFile() && readFileSync(target).equals(bytes), `Conflicting generated declaration: ${target}`);
            }
            if (planned.has(target)) assert(planned.get(target).equals(bytes), `Conflicting Stencil declaration copies: ${target}`);
            planned.set(target, bytes);
        }
    }
    // Validate before writing or deleting. An unfamiliar compiler layout must
    // not silently produce a package missing its public domain declarations.
    for (const name of canonicalTypes) {
        const target = join(root, name);
        assert(planned.has(target) || (existsSync(target) && lstatSync(target).isFile()), `Missing canonical declaration: ${name}`);
    }
    for (const [target, bytes] of planned) {
        mkdirSync(dirname(target), { recursive: true });
        if (!existsSync(target)) writeFileSync(target, bytes);
    }
    // These are generated temporary trees, not source. Check all remaining
    // declaration imports before removing a tree, including import() types.
    for (const file of files(join(root, 'dist')).filter(file => file.endsWith('.d.ts') && !trees.some(tree => file.startsWith(tree + sep)))) {
        const references = ts.preProcessFile(readFileSync(file, 'utf8'), true, true);
        for (const item of [...references.importedFiles, ...references.referencedFiles]) {
            if (item.fileName.startsWith('.')) {
                const target = resolve(dirname(file), item.fileName);
                assert(!trees.some(tree => target === tree || target.startsWith(tree + sep)), `Declaration still references temporary output: ${file} -> ${item.fileName}`);
            }
            assert(!item.fileName.replaceAll('\\', '/').split('/').includes('.stencil'), `Machine-specific declaration reference: ${file} -> ${item.fileName}`);
        }
    }
    for (const tree of trees) rmSync(tree, { recursive: true });
    return { relocated: planned.size, removedTrees: trees.length };
}
function writeScope(root, dir) {
    const file = join(root, dir, 'package.json');
    if (existsSync(file)) {
        const current = JSON.parse(readFileSync(file, 'utf8'));
        assert(Object.keys(current).length === 1 && current.type === 'module', `Unexpected existing package scope: ${dir}`);
    } else writeFileSync(file, '{"type":"module"}\n');
}
function relativeModule(file, target) {
    const local = slash(relative(dirname(file), target));
    return local.startsWith('.') ? local : './' + local;
}
// Only module specifiers, not strings in code/comments. Generated React/Vue
// modules use package self references; a nested ESM scope would hide them from
// Node self resolution, so use the equivalent relative compiled entry instead.
export function normalizeModuleText(root, file, text, { wrapper = false, declaration = file.endsWith('.d.ts') } = {}) {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, declaration ? ts.ScriptKind.TS : ts.ScriptKind.JS);
    assert(!source.parseDiagnostics.length, `Cannot parse generated module: ${file}`);
    const edits = [];
    function replace(node) {
        if (!node || !ts.isStringLiteralLike(node)) return;
        const id = node.text;
        let next = id;
        if (wrapper && (id === '@ilecy/ensemble-ui' || id.startsWith('@ilecy/ensemble-ui/'))) {
            let target;
            if (declaration && id === '@ilecy/ensemble-ui') target = 'dist/types/index.js';
            else if (declaration && ['@ilecy/ensemble-ui/components','@ilecy/ensemble-ui/dist/components'].includes(id)) target = 'dist/types/components.js';
            else {
                const match = /^@ilecy\/ensemble-ui\/(?:dist\/)?components\/(eui-[a-z0-9-]+|index)(?:\.js)?$/.exec(id);
                assert(match, `Unsupported generated self import: ${file} -> ${id}`);
                target = `dist/components/${match[1]}.js`;
            }
            next = relativeModule(file, join(root, target));
        }
        if (declaration && next.startsWith('.') && !/\.(?:[cm]?js|json|[cm]?ts)$/.test(next)) {
            const base = resolve(dirname(file), next);
            next += existsSync(base + '.d.ts') ? '.js' : '/index.js';
        }
        if (next !== id) {
            const target = resolve(dirname(file), next);
            const typeTarget = target.replace(/\.js$/, '.d.ts');
            assert(existsSync(declaration ? typeTarget : target), `Missing generated module target: ${file} -> ${next}`);
            edits.push([node.getStart(source), node.end, JSON.stringify(next)]);
        }
    }
    function visit(node) {
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) replace(node.moduleSpecifier);
        else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) replace(node.argument.literal);
        else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) replace(node.arguments[0]);
        ts.forEachChild(node, visit);
    }
    visit(source);
    for (const [start, end, value] of edits.sort((a,b)=>b[0]-a[0])) text = text.slice(0,start) + value + text.slice(end);
    return text;
}
function normalizeFiles(root, dir, wrapper) {
    const changes = [];
    for (const file of files(join(root, dir)).filter(file => file.endsWith('.d.ts') || (wrapper && file.endsWith('.js')))) {
        const text = readFileSync(file, 'utf8');
        const next = normalizeModuleText(root, file, text, { wrapper });
        if (text !== next) changes.push([file, next]);
    }
    for (const [file, text] of changes) writeFileSync(file, text);
    return changes.length;
}
export function finalizeCore(root) {
    const declarations = relocateDeclarations(root);
    const normalized = normalizeFiles(root, 'dist/components', false);
    for (const dir of coreScopes) writeScope(root, dir);
    // Loader contains both ESM and CJS .js files. Keep both legacy files intact,
    // and publish a byte-identical explicit ESM entry instead of changing scope.
    copyFileSync(join(root, 'loader/index.js'), join(root, 'loader/index.mjs'));
    return { ...declarations, normalized };
}
export function finalizeWrapper(root, framework) {
    assert(['react', 'vue'].includes(framework), `Unknown wrapper output: ${framework}`);
    const dir = `dist-${framework}`;
    const normalized = normalizeFiles(root, dir, true);
    writeScope(root, dir);
    return { normalized };
}
export function finalizeAngular(root) {
    // ng-packagr's private intermediate package name/exports shadow the real
    // publication scope. The root package already defines both APF exports.
    // Remove only the two known redundant manifests, not FESM or declarations.
    const expected = ['dist-angular/fesm2022/angular.mjs', 'dist-angular/index.d.ts', 'dist-angular/fesm2022/angular-forms.mjs', 'dist-angular/forms/index.d.ts'];
    for (const file of expected) assert(existsSync(join(root,file)), `Missing APF output: ${file}`);
    const manifests = privateApf.filter(file => existsSync(join(root,file)));
    for (const file of manifests) {
        const pkg = JSON.parse(readFileSync(join(root,file),'utf8'));
        // Secondary APF manifests may omit name entirely.
        assert(file === privateApf[0] ? pkg.name === '@ensemble-ui/angular-build' : (!pkg.name || pkg.name === '@ensemble-ui/angular-build/forms'), `Unexpected APF manifest: ${file}`);
    }
    for (const file of manifests) rmSync(join(root,file));
    return { removedManifests: manifests.length };
}
export function verifyPackageLayout(root, packed) {
    const required = [...moduleScopes.map(dir=>`${dir}/package.json`), ...canonicalTypes, 'loader/index.mjs','loader/index.js','loader/index.cjs.js'];
    for (const dir of moduleScopes) assert(JSON.parse(readFileSync(join(root,dir,'package.json'),'utf8')).type === 'module', `Incorrect ESM scope: ${dir}`);
    for (const file of privateApf) assert(!existsSync(join(root,file)), `Private APF scope leaked: ${file}`);
    assert(stencilTrees(join(root,'dist/types')).length === 0, 'Temporary Stencil declaration tree leaked');
    assert(readFileSync(join(root,'loader/index.mjs')).equals(readFileSync(join(root,'loader/index.js'))), 'ESM loader differs from generated loader');
    for (const file of required) {
        assert(existsSync(join(root,file)), `Missing layout file: ${file}`);
        if (packed) assert(packed.has(file), `Missing packed layout file: ${file}`);
    }
    if (packed) for (const file of packed) assert(!file.split('/').includes('.stencil') && !privateApf.includes(file), `Private build output packed: ${file}`);
    return { moduleScopes: moduleScopes.length, canonicalTypes: canonicalTypes.length };
}
