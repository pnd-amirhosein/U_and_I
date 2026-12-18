import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { createRequire } from 'node:module';
const ts = createRequire(import.meta.url)('typescript');
const primitive = new Set(['string','number','boolean','bigint','symbol','any','unknown','never','void','undefined','null','object']);
const native = new Set(['Date','RegExp','HTMLInputElement','HTMLTextAreaElement']);
const sorted = object => Object.fromEntries(Object.entries(object).sort(([a],[b])=>a<b?-1:a>b?1:0));
const literal = node => {
  if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if(ts.isNumericLiteral(node)) return Number(node.text);
  if(node.kind===ts.SyntaxKind.TrueKeyword) return true;
  if(node.kind===ts.SyntaxKind.FalseKeyword) return false;
  if(node.kind===ts.SyntaxKind.NullKeyword) return null;
  throw Error(`Unsupported type literal: ${node.getText()}`);
};

/** Resolve the actual source declarations, without loading or executing component code.
 * This deliberately bounded grammar fails on unsupported project declarations rather
 * than silently claiming a complete TS type system. Native types remain opaque. */
export function buildTypeCatalog(root, source) {
  const files=new Map(), types=Object.create(null), active=new Set();
  const ast=file=>{
    const path=resolve(root,file);
    if(!files.has(path)) {
      const parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true);
      if(parsed.parseDiagnostics.length) throw Error(`Invalid type source: ${file}`);
      files.set(path,parsed);
    }
    return files.get(path);
  };
  const register=(name,value)=>{
    if(Object.hasOwn(types,name)&&JSON.stringify(types[name])!==JSON.stringify(value)) throw Error(`Conflicting type spelling: ${name}`);
    types[name]=value; return value;
  };
  function declaration(name,file,seen=new Set()) {
    const id=`${file.fileName}:${name}`;
    if(seen.has(id)) throw Error(`Circular import resolution: ${name}`);
    seen.add(id);
    const local=file.statements.filter(s=>(ts.isTypeAliasDeclaration(s)||ts.isInterfaceDeclaration(s)||ts.isEnumDeclaration(s))&&s.name.text===name);
    if(local.length>1) throw Error(`Ambiguous declaration: ${name}`);
    if(local.length) return local[0];
    for(const stmt of file.statements) {
      if(!ts.isImportDeclaration(stmt)||!ts.isStringLiteral(stmt.moduleSpecifier)) continue;
      const bindings=stmt.importClause?.namedBindings;
      if(!bindings||!ts.isNamedImports(bindings)) continue;
      const binding=bindings.elements.find(b=>b.name.text===name);
      if(!binding) continue;
      const spec=stmt.moduleSpecifier.text;
      if(!spec.startsWith('.')&&!spec.startsWith('packages/')) throw Error(`External project type: ${name}`);
      const base=resolve(spec.startsWith('.')?dirname(file.fileName):root,spec);
      const target=[base,`${base}.ts`,`${base}.tsx`,join(base,'index.ts')].find(p=>/\.tsx?$/.test(p)&&existsSync(p));
      if(!target||relative(root,target).startsWith('..')) throw Error(`Unresolved import: ${name}`);
      return declaration((binding.propertyName??binding.name).text,ast(target),seen);
    }
    throw Error(`Unresolved project type: ${name} in ${relative(root,file.fileName)}`);
  }
  function fields(members,file) {
    return {kind:'object',fields:members.map(m=>{
      if(!ts.isPropertySignature(m)||!m.type||(!ts.isIdentifier(m.name)&&!ts.isStringLiteral(m.name))) throw Error(`Unsupported object member: ${m.getText()}`);
      return {name:m.name.text,...(m.questionToken?{optional:true}:{}),...(m.modifiers?.some(x=>x.kind===ts.SyntaxKind.ReadonlyKeyword)?{readonly:true}:{}),...(ts.getJSDocTags(m).some(t=>t.tagName.text==='deprecated')?{deprecated:true}:{}),type:describe(m.type,file)};
    })};
  }
  function named(name,file) {
    const d=declaration(name,file), key=d.name.text, identity=`${d.getSourceFile().fileName}:${key}`;
    if(active.has(identity)) return {kind:'reference',name:key};
    active.add(identity);
    try {
      let value;
      if(d.typeParameters?.length||d.heritageClauses?.length) throw Error(`Unsupported generic/extended type: ${key}`);
      if(ts.isTypeAliasDeclaration(d)) value=describe(d.type,d.getSourceFile());
      else if(ts.isInterfaceDeclaration(d)) value=fields(d.members,d.getSourceFile());
      else value={kind:'enum',members:d.members.map(m=>{
        if(!m.initializer||!ts.isIdentifier(m.name)&&!ts.isStringLiteral(m.name)) throw Error(`Unsupported enum member: ${m.getText()}`);
        return {name:m.name.text,value:literal(m.initializer)};
      })};
      register(key,value); return {kind:'reference',name:key};
    } finally {active.delete(identity);}
  }
  function describe(node,file) {
    const raw=node.getText().replaceAll('\r\n','\n');
    if(primitive.has(raw)) return {kind:raw};
    if(ts.isParenthesizedTypeNode(node)) return describe(node.type,file);
    if(ts.isLiteralTypeNode(node)) return {kind:'literal',value:literal(node.literal)};
    if(ts.isUnionTypeNode(node)) return {kind:'union',types:node.types.map(n=>describe(n,file))};
    if(ts.isArrayTypeNode(node)) return {kind:'array',items:describe(node.elementType,file)};
    if(ts.isFunctionTypeNode(node)) return {kind:'function',signature:raw};
    if(ts.isTypeLiteralNode(node)) return fields(node.members,file);
    if(ts.isIndexedAccessTypeNode(node)) {
      const object=node.objectType.getText();
      if(!native.has(object)||!ts.isLiteralTypeNode(node.indexType)) throw Error(`Unsupported indexed access: ${raw}`);
      return {kind:'native-indexed',object,index:literal(node.indexType.literal)};
    }
    if(ts.isTypeReferenceNode(node)&&ts.isIdentifier(node.typeName)) {
      const name=node.typeName.text,args=node.typeArguments??[];
      if(name==='Array'&&args.length===1) return {kind:'array',items:describe(args[0],file)};
      if(name==='Record'&&args.length===2) return {kind:'record',keys:describe(args[0],file),values:describe(args[1],file)};
      if(native.has(name)&&!args.length) return {kind:'native',name};
      if(args.length) throw Error(`Unsupported generic type: ${raw}`);
      return named(name,file);
    }
    throw Error(`Unsupported type syntax: ${raw}`);
  }
  for(const component of source) {
    const file=ast(component.sourceFile);
    for(const prop of component.members.Prop) {
      const raw=prop.documentation.declaredType;
      if(!raw) throw Error(`Missing declared type: ${component.tag}.${prop.name}`);
      // Parse in a separate AST; named references resolve in the owning file.
      const snippet=ts.createSourceFile('type.ts',`type T = ${raw};`,ts.ScriptTarget.Latest,true);
      if(snippet.parseDiagnostics.length) throw Error(`Invalid declared type: ${raw}`);
      // getText must use the node's own source while imports use the owner.
      const value=describe(snippet.statements[0].type,file);
      if(value.kind==='reference'&&value.name===raw) continue;
      register(raw,value);
    }
  }
  return sorted(types);
}
