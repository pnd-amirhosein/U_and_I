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
    const attrs = getNativeAttributes(this.hostEl.attributes, ['name', 'type']);

    return this.svg
      ? <div {...attrs} {...this.nativeAttrs} style={parseStyleString(this.styleValue)} class={`icon-wrapper icon-${this.type}`} innerHTML={this.svg}></div>
      : <div class={`icon-wrapper icon-${this.type}`} style={{ color: 'gray', fontSize: '0.8em' }}>Icon not found</div>;
  }
}
