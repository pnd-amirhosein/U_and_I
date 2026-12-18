import { disabledByFieldset, NativeResetBridge } from 'packages/core/utils/helpers/nativeForms';
import { FieldLabelBridge, nativeFieldAttributes, withoutId } from 'packages/core/utils/helpers/accessibility';
import { radioGroupKey, syncRadioTabStops } from 'packages/core/utils/helpers/radioFocus';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { Component, Prop, h, Host, Element, Event, EventEmitter } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/**
 * Displays a selectable radio option, commonly composed inside Radio Group.
 *
 * @slot - Visible radio label inside the native label; avoid nested interactive controls.
 */
@Component({
  tag: 'eui-radio',
  styleUrl: "./radio.scss",
  shadow: false,
})
export class EUIRadio {
  @Element() hostEl!: HTMLElement;

  /** Inline CSS declaration string applied to the component’s rendered element. */
  @Prop({ attribute: "styleValue" }) styleValue?: string;
  /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
  @Prop() nativeAttrs?: Record<string, any>;
  /** Allow reading without user modification. */
  @Prop() readonly: boolean = false;

  private get interactionDisabled() {
    return disabledByFieldset(this.hostEl) || this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
  }

  private get interactionReadonly() {
    return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
  }

  private get interactionLocked() {
    return this.interactionDisabled || this.interactionReadonly;
  }
  /** String domain value identifying the radio option. */
  @Prop() value!: string;
  /** Whether this radio option is selected. */
  @Prop({ mutable: true }) checked: boolean = false;
  /** Prevents user activation and value changes; external property writes remain available. */
  @Prop() disabled: boolean = false;

  /** Native radio change notification carrying this radio value when interaction is permitted; use the group valueChange for group selection. */
  @Event() selected?: EventEmitter<string>;

  private get groupLocked() {
    const group = this.hostEl.closest?.('eui-radio-group') as (HTMLElement & { disabled?: boolean; readonly?: boolean; nativeAttrs?: Record<string, unknown> }) | null;
    return !!group && (group.disabled || group.readonly || nativeFlag(group.nativeAttrs, 'disabled') || nativeFlag(group.nativeAttrs, 'readonly'));
  }

  private labelBridge = new FieldLabelBridge();
  private inputEl?: HTMLInputElement;
  private nativeReset = new NativeResetBridge();
  private initialChecked = false;
  private radioRoot?: Document | ShadowRoot;

  componentWillLoad() { this.initialChecked = this.checked; }

  private syncNativeRadio = () => {
    const input = this.inputEl;
    if (!input?.getRootNode || this.hostEl.closest?.('eui-radio-group')) {
      this.clearNativeRadio();
      return;
    }
    input.defaultChecked = this.initialChecked;
    this.nativeReset.sync(input, () => { this.checked = input.checked; });
    const root = input.getRootNode() as Document | ShadowRoot;
    if (this.radioRoot !== root) {
      this.radioRoot?.removeEventListener('change', this.nativeRadioChange, true);
      root.addEventListener('change', this.nativeRadioChange, true);
      this.radioRoot = root;
    }
  };

  private nativeRadioChange = (event: Event) => {
    const input = this.inputEl;
    const changed = event.target as HTMLInputElement | null;
    if (input?.name && changed?.type === 'radio' && changed.name === input.name && changed.form === input.form) {
      this.checked = input.checked;
    }
  };

  private clearNativeRadio() {
    this.nativeReset.clear();
    this.radioRoot?.removeEventListener('change', this.nativeRadioChange, true);
    this.radioRoot = undefined;
  }

  connectedCallback() { this.syncLabel(); this.syncNativeRadio(); }

  componentDidRender() { this.syncLabel(); this.syncNativeRadio(); }

  private syncLabel() {
    this.labelBridge.sync(this.hostEl, this.inputEl, () => {
      if (!this.interactionDisabled) this.inputEl?.focus();
      if (!this.interactionLocked && !this.groupLocked) this.inputEl?.click();
    });
    const group = this.hostEl.closest?.<HTMLElement>('eui-radio-group');
    if (group) syncRadioTabStops(group);
  }

  disconnectedCallback() { this.labelBridge.clear(); this.clearNativeRadio(); }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'value', 'checked', 'selected']);

    const merged = { ...attrs, ...withoutInteractionFlags(this.nativeAttrs) };
    const semantic = Object.fromEntries(Object.entries(merged).filter(([key]) => key.startsWith('aria-') || ['name', 'title', 'tabindex'].includes(key)));
    const field = nativeFieldAttributes(this.hostEl, semantic, { id: this.nativeAttrs?.id });
    if (this.hostEl.closest?.('eui-radio-group')) delete field.name;
    else {
      if (merged.form !== undefined) field.form = merged.form;
      if (merged.required !== undefined) field.required = merged.required;
    }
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
              disabled={this.disabled || nativeFlag(this.nativeAttrs, 'disabled')}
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
                if (!this.hostEl.closest?.('eui-radio-group')) this.checked = (event.currentTarget as HTMLInputElement).checked;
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