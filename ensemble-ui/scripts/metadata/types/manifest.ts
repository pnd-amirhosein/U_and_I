/** Public metadata contract shipped with Ensemble UI. */

export type NormalizedPropType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'bigint'
  | 'symbol'
  | 'array'
  | 'object'
  | 'function'
  | 'union'
  | 'custom'
  | 'unknown';

export interface ManifestPropType {
  normalized: NormalizedPropType;
  raw: string;
}

export interface ManifestPropConfig {
  attribute?: string;
  mutable?: boolean;
  reflect?: boolean;
}

/** Source documentation, not evaluated runtime defaults or a full type-checker result. */
export interface ManifestPropDocumentation {
  description: string;
  declaredType: string | null;
  defaultKind: 'none' | 'literal' | 'expression';
  deprecated: boolean;
}

export interface ManifestProp {
  /** Present from v0.0.91; optional for older manifests. */
  documentation?: ManifestPropDocumentation;
  name: string;
  type: ManifestPropType;
  defaultValue?: string;
  optional: boolean;
  config: ManifestPropConfig;
}

export interface ManifestToken {
  name: string;
  value?: string;
}

/** Canonical definitions; semantic/component defaults resolve locally at each use. */
export type ManifestTokenDefinition =
  | { layer: 'primitive'; description: string; value: string }
  | { layer: 'semantic'; description: string; lightPrimitive: string; darkPrimitive: string }
  | { layer: 'component'; description: string; ownerDirectory: string; fallback: string; lightPrimitive: string; darkPrimitive: string }
  | { layer: 'external'; description: string };

export interface ManifestStyleContract {
  /** Literal Stencil stylesheet associations, relative to the library root. */
  styles: string[];
  /** References outside the generated definitions; local declarations are not public hooks. */
  unregistered: { name: string; kind: 'external' | 'local' | 'unknown'; allOccurrencesHaveFallback: boolean }[];
}

export type ComponentCategory = 'actions' | 'forms' | 'navigation' | 'date-time' | 'data-display' | 'layout' | 'feedback';

export interface ComponentDiscovery {
  title: string;
  category: ComponentCategory;
  description: string;
  role: 'primary' | 'supporting';
  keywords: string[];
  /** Primary entry point for a supporting component. Not an import restriction. */
  parentTag?: string;
}

/** Source event declaration; null detailType means no explicit generic argument. */
export interface ManifestEvent {
  name: string;
  event: string;
  detailType: string | null;
  bubbles: boolean;
  composed: boolean;
  cancelable: boolean;
  description: string;
  deprecated: boolean;
}

/** Source method signature; parameters are declaration text, not evaluated defaults. */
export interface ManifestMethod {
  name: string;
  signature: string;
  parameters: string[];
  returnType: string | null;
  async: boolean;
  description: string;
  deprecated: boolean;
}

/** Literal JSX slot; an empty name denotes the default slot. */
export interface ManifestSlot {
  name: string;
  description: string;
}

/** Authored framework usage snippet; static reference, not a compiled consumer. */
export interface ManifestExample {
  framework: 'native' | 'react' | 'angular' | 'vue';
  title: string;
  description: string;
  code: string;
}

export interface ManifestComponent {
  /** Present from v0.0.95; supporting components have an empty array. */
  examples?: ManifestExample[];
  /** Present from v0.0.94; static source inventory, not computed CSS. */
  styleContract?: ManifestStyleContract;
  /** Present from v0.0.93; optional for older manifests. */
  slots?: ManifestSlot[];
  /** Present from v0.0.92; optional for older manifests. */
  events?: ManifestEvent[];
  methods?: ManifestMethod[];
  /** Present in manifests generated from v0.0.90 onward. Optional for older manifests. */
  discovery?: ComponentDiscovery;
  sourceFile: string;
  props: ManifestProp[];
  tokens: ManifestToken[];
}

/** Bounded source type descriptor, not a runtime validator. */
export type ManifestTypeDescriptor =
  | { kind: 'string' | 'number' | 'boolean' | 'bigint' | 'symbol' | 'any' | 'unknown' | 'never' | 'void' | 'undefined' | 'null' }
  | { kind: 'literal'; value: string | number | boolean | null }
  | { kind: 'union'; types: ManifestTypeDescriptor[] }
  | { kind: 'array'; items: ManifestTypeDescriptor }
  | { kind: 'object'; fields?: { name: string; optional?: boolean; readonly?: boolean; deprecated?: boolean; type: ManifestTypeDescriptor }[] }
  | { kind: 'record'; keys: ManifestTypeDescriptor; values: ManifestTypeDescriptor }
  | { kind: 'reference'; name: string }
  | { kind: 'enum'; members: { name: string; value: string | number | boolean | null }[] }
  | { kind: 'native'; name: string }
  | { kind: 'native-indexed'; object: string; index: string | number | boolean | null }
  | { kind: 'function'; signature: string };

/** Authored source recipe. Property strings are source text, never eval input. */
export interface ManifestRecipeNode {
  tag: string;
  props?: Record<string, string>;
  attrs?: Record<string, string>;
  text?: string;
  children?: ManifestRecipeNode[];
}
export interface ManifestInteractiveReference {
  recipe: { title: string; notes: string; node: ManifestRecipeNode; event?: { name: string; action: 'log' | 'accept' | 'close'; prop?: string } };
  /** Curated hints for a sample editor, not full runtime validation. */
  controls: { name: string; kind: 'boolean' | 'string' | 'number' | 'select' | 'date' | 'json' | 'color'; choices?: string[] }[];
  slotTextPaths: { path: number[]; slot: string }[];
}

export interface EnsembleUIManifest {
  schemaVersion: number;
  /** Additive schema-1 fields from v0.0.98. */
  packageVersion?: string;
  typeCatalog?: Record<string, ManifestTypeDescriptor>;
  interactive?: Record<string, ManifestInteractiveReference>;
  /** Present from v0.0.94; includes supported external overrides. */
  tokenCatalog?: Record<string, ManifestTokenDefinition>;
  components: Record<string, ManifestComponent>;
}
