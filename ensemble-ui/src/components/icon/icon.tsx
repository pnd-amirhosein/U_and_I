import { Component, Element, h, Prop, State, Watch } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { lookupIcon } from '../../../packages/icons/lookup';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { inheritIconPaint } from './iconPaint';

/** Displays an icon by name and artwork variant from the EUI icon registry. */
@Component({ tag: 'eui-icon', shadow: false, styleUrl: "./icon.scss" })
export class EUIIcon {
  @Element() hostEl!: HTMLElement;

  /** Inline CSS declaration string applied to the component’s rendered element. */
  @Prop({ attribute: "styleValue" }) styleValue?: string;
  /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
  @Prop() nativeAttrs?: Record<string, any>;
  /** Name of the artwork in the EUI icon registry. */
  @Prop() name: string = '';
  /** Icon artwork variant: solid, outline, mini or micro. */
  @Prop() type: 'solid' | 'outline' | 'mini' | 'micro' = 'micro';

  @State() svg: string = '';
  @State() pending = false;

  private revision = 0;
  private connected = true;
  private initialized = false;

  connectedCallback() {
    this.connected = true;
    if (this.initialized) void this.updateSvg();
  }

  disconnectedCallback() {
    this.connected = false;
    this.revision++;
  }

  componentWillLoad() {
    this.initialized = true;
    return this.updateSvg();
  }

  @Watch('name')
  @Watch('type')
  nameOrTypeChanged() {
    if (this.connected) void this.updateSvg();
  }

  private get effectiveType(): EUIIcon['type'] {
    return ['solid', 'outline', 'mini', 'micro'].includes(this.type) ? this.type : 'micro';
  }

  private updateSvg(): void | Promise<void> {
    const revision = ++this.revision;
    const type = this.effectiveType;
    const name = typeof this.name === 'string' ? this.name : '';
    const accept = (svg: string) => {
      if (!this.connected || revision !== this.revision) return;
      this.svg = inheritIconPaint(svg, name, type);
      this.pending = false;
    };
    const result = lookupIcon(type, name);
    if (typeof result === 'string') {
      accept(result);
      return;
    }
    // Never paint a previous name/type or the missing-icon message while loading.
    this.svg = '';
    this.pending = true;
    return result.then(accept, () => accept(''));
  }

  render() {
    // Grab all native attributes except props we handle
    const attrs = getNativeAttributes(this.hostEl.attributes, ['name', 'type', 'id', 'role', 'tabindex']);
    // Host semantics belong to the custom element, not a second focusable SVG wrapper.
    for (const key of Object.keys(attrs)) if (key.startsWith('aria-')) delete attrs[key];
    const hostRole = this.hostEl.getAttribute('role');
    const artworkOnly = hostRole === 'button' || hostRole === 'img' || this.hostEl.getAttribute('aria-hidden') === 'true';
    const native = Object.fromEntries(Object.entries(this.nativeAttrs ?? {}).filter(([key, value]) =>
      !(key === 'id' && value === this.hostEl.id) && !(artworkOnly && (key === 'role' || key === 'tabindex' || key === 'tabIndex' || key.startsWith('aria-')))));
    const artwork = artworkOnly ? { 'aria-hidden': 'true' } : {};

    return this.svg || this.pending
      ? <div {...attrs} {...native} {...artwork} style={parseStyleString(this.styleValue)} class={`icon-wrapper icon-${this.effectiveType}`} innerHTML={this.svg}></div>
      : <div {...attrs} {...native} {...artwork} class={`icon-wrapper icon-${this.effectiveType}`} style={{ ...parseStyleString(this.styleValue), color: 'gray', fontSize: '0.8em' }}>Icon not found</div>;
  }
}
