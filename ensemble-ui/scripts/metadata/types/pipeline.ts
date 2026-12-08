import type {
  ManifestEvent,
  ManifestMethod,
  ManifestSlot,
  ManifestPropConfig,
  ManifestPropDocumentation,
  ManifestPropType,
  ManifestToken,
  ManifestStyleContract
} from './manifest';

/** Internal extraction shape. Never shipped. */
export interface RawProp {
  name: string;
  documentation: ManifestPropDocumentation;
  type?: string;
  defaultValue?: string;
  optional: boolean;
  config: ManifestPropConfig;
  decoratorArgs?: string;
}

export interface RawComponent {
  tag: string;
  sourceFile: string;
  events: ManifestEvent[];
  methods: ManifestMethod[];
  slots: ManifestSlot[];
  props: RawProp[];
}

/** Internal normalized shape used between pipeline steps. */
export interface NormalizedProp {
  name: string;
  documentation: ManifestPropDocumentation;
  type: ManifestPropType;
  defaultValue?: string;
  optional: boolean;
  config: ManifestPropConfig;
  decoratorArgs?: string;
}

export interface NormalizedComponent {
  tag: string;
  sourceFile: string;
  events: ManifestEvent[];
  methods: ManifestMethod[];
  slots: ManifestSlot[];
  props: NormalizedProp[];
  tokens?: ManifestToken[];
  styleContract?: ManifestStyleContract;
}
