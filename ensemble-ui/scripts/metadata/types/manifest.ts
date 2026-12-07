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

export interface ManifestProp {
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

export interface ManifestComponent {
  /** Present in manifests generated from v0.0.90 onward. Optional for older manifests. */
  discovery?: ComponentDiscovery;
  sourceFile: string;
  props: ManifestProp[];
  tokens: ManifestToken[];
}

export interface EnsembleUIManifest {
  schemaVersion: number;
  components: Record<string, ManifestComponent>;
}
