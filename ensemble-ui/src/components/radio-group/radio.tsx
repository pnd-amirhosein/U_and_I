import { FieldLabelBridge, nativeFieldAttributes, withoutId } from 'packages/core/utils/helpers/accessibility';
import { radioGroupKey, syncRadioTabStops } from 'packages/core/utils/helpers/radioFocus';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { Component, Prop, h, Host, Element, Event, EventEmitter } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
  tag: 'eui-radio',
  styleUrl: "./radio.scss",
  shadow: false,
})
export class EUIRadio {
  @Element() hostEl!: HTMLElement;

  @Prop({ attribute: "styleValue" }) styleValue?: string;
  @Prop() nativeAttrs?: Record<string, any>;
  /** Allow reading without user modification. */
  @Prop() readonly: boolean = false;

  private get interactionDisabled() {
    return this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
  }

  private get interactionReadonly() {
    return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
  }

  private get interactionLocked() {
    return this.interactionDisabled || this.interactionReadonly;
  }
  @Prop() value!: string;
  @Prop({ mutable: true }) checked: boolean = false;
  @Prop() disabled: boolean = false;

  @Event() selected?: EventEmitter<string>;

  private get groupLocked() {
    const group = this.hostEl.closest?.('eui-radio-group') as (HTMLElement & { disabled?: boolean; readonly?: boolean; nativeAttrs?: Record<string, unknown> }) | null;
    return !!group && (group.disabled || group.readonly || nativeFlag(group.nativeAttrs, 'disabled') || nativeFlag(group.nativeAttrs, 'readonly'));
  }

  private labelBridge = new FieldLabelBridge();
  private inputEl?: HTMLInputElement;

  connectedCallback() { this.syncLabel(); }

  componentDidRender() { this.syncLabel(); }

  private syncLabel() {
    this.labelBridge.sync(this.hostEl, this.inputEl, () => {
      if (!this.interactionDisabled) this.inputEl?.focus();
      if (!this.interactionLocked && !this.groupLocked) this.inputEl?.click();
    });
    const group = this.hostEl.closest?.<HTMLElement>('eui-radio-group');
    if (group) syncRadioTabStops(group);
  }

  disconnectedCallback() { this.labelBridge.clear(); }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'value', 'checked', 'selected']);

    const merged = { ...attrs, ...withoutInteractionFlags(this.nativeAttrs) };
    const semantic = Object.fromEntries(Object.entries(merged).filter(([key]) => key.startsWith('aria-') || ['name', 'title', 'tabindex'].includes(key)));
    const field = nativeFieldAttributes(this.hostEl, semantic, { id: this.nativeAttrs?.id });
    const visual = Object.fromEntries(Object.entries(withoutId(merged)).filter(([key]) => !key.startsWith('aria-') && !['role', 'name', 'title', 'tabindex'].includes(key)));
    return (
      <Host>
        <div
          style={parseStyleString(this.styleValue)}
          {...visual}
          data-eui-readonly={this.interactionReadonly ? "true" : undefined}
          class={{
            ["rdo"]: true,
            ["rdo--selected"]: this.checked,
            ["rdo--disabled"]: this.interactionDisabled
          }}
        >
          <label>

            <input type="radio"
              ref={el => { this.inputEl = el; }}
              {...field}
              checked={this.checked}
              disabled={this.interactionDisabled}
              onClick={event => { if (this.interactionLocked || this.groupLocked) event.preventDefault(); }}
              onKeyDown={event => {
                if ((this.interactionLocked || this.groupLocked) &&
                    [' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
                  event.preventDefault();
                  return;
                }
                const group = this.hostEl.closest?.<HTMLElement>('eui-radio-group');
                if (group && !this.interactionLocked && !this.groupLocked) radioGroupKey(group, event);
              }}
              onChange={event => {
                if (this.interactionLocked || this.groupLocked) {
                  (event.currentTarget as HTMLInputElement).checked = this.checked;
                  return;
                }
                this.selected?.emit(this.value);
              }}
              value={this.value} />

            <span class="content">
              <slot />
            </span>
            <eui-icon key="check-circle" name='check-circle' type='micro' class="icon" aria-hidden="true"></eui-icon>
          </label>
        </div>
      </Host>
    );
  }
}