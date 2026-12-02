import { Component, Element, h, Prop, State, Watch } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { icons } from '../../../packages/icons';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { inheritIconPaint } from './iconPaint';

@Component({ tag: 'eui-icon', shadow: false, styleUrl: "./icon.scss" })
export class EUIIcon {
  @Element() hostEl!: HTMLElement;

  @Prop({ attribute: "styleValue" }) styleValue?: string;
  @Prop() nativeAttrs?: Record<string, any>;
  @Prop() name: string = '';
  @Prop() type: 'solid' | 'outline' | 'mini' | 'micro' = 'micro';

  @State() svg: string = '';

  componentWillLoad() {
    this.updateSvg();
  }

  @Watch('name')
  @Watch('type')
  nameOrTypeChanged() {
    this.updateSvg();
  }

  private updateSvg() {
    const key = `${this.type}/${this.name}`;
    this.svg = inheritIconPaint(icons[key] || '', this.name, this.type);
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

    return this.svg
      ? <div {...attrs} {...native} {...artwork} style={parseStyleString(this.styleValue)} class={`icon-wrapper icon-${this.type}`} innerHTML={this.svg}></div>
      : <div {...artwork} class={`icon-wrapper icon-${this.type}`} style={{ color: 'gray', fontSize: '0.8em' }}>Icon not found</div>;
  }
}
