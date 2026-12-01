import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import type { ComponentSize, CheckboxValue } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, State, EventEmitter, Event, Watch, Listen } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { getThemeScheme } from 'packages/core/theme/themeScheme';

@Component({
    tag: 'eui-checkbox',
    styleUrl: './checkbox.scss',
    shadow: true,
})
export class EUICheckbox {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    /** Prevent user interaction. */
    @Prop() disabled: boolean = false;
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
    @Prop({ mutable: true }) value: CheckboxValue = 'null';
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: CheckboxValue;
    private controlled = false;
    @Prop() states: Array<CheckboxValue> = ['null', 'false', 'partial', 'true'];
    @Prop() size: ComponentSize = "md"
    @Prop() mode: "fill" | "outline" = "fill"

    @Event() valueChange!: EventEmitter<'null' | 'false' | 'partial' | 'true'>;

    @State() currentIcon: string = '';

    /** Watch external value changes */
    @Watch('value')
    valueChanged() {
        this.updateIcon();
    }

    /** Update icon based on current value */
    private updateIcon() {
        const defaultIcons = {
            null: '',
            false: 'x-mark',
            partial: 'minus',
            true: 'check',
        };
        this.currentIcon = defaultIcons[this.value];
    }

    /** Cycle to next state on click */
    private toggle = () => {
        if (this.interactionLocked) return;
        const currentIndex = this.states.indexOf(this.value);
        const nextIndex = (currentIndex + 1) % this.states.length;
        const next = this.states[nextIndex];
        if (next === undefined) return;
        if (!this.controlled) this.value = next;

        this.valueChange.emit(next);
        this.updateIcon();

        // Native change event for forms
        this.hostEl.dispatchEvent(
            new CustomEvent('change', { bubbles: true, composed: true })
        );
    };

    connectedCallback() {
        this.syncColorScheme();
    }

    // Shadow CSS cannot select the document root. Mirror explicit modes only;
    // the absent attribute keeps the original OS media-query behavior.
    @Listen('eui:theme-change', { target: 'document' })
    syncColorScheme() {
        const document = this.hostEl.ownerDocument;
        if (!document) return;
        const mode = getThemeScheme(document);
        if (mode === 'system') this.hostEl.removeAttribute('data-eui-checkbox-scheme');
        else this.hostEl.setAttribute('data-eui-checkbox-scheme', mode);
    }

    componentWillLoad() {
        this.controlled = this.valueMode === 'controlled';
        if (!this.controlled && this.defaultValue !== undefined) this.value = this.defaultValue;
        this.updateIcon();
    }

    render() {
        // Grab all native attributes except props we handle
        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'mutable', 'states', 'size', 'mode', 'valueMode', 'defaultValue', 'data-eui-checkbox-scheme']);

        // Map our value to proper aria-checked
        const ariaChecked =
            this.value === 'true' ? 'true' :
                this.value === 'false' ? 'false' :
                    'mixed';

        return (
            <Host>
                <label
                    style={parseStyleString(this.styleValue)}
                    tabindex={this.interactionDisabled ? -1 : 0}
                    aria-disabled={this.interactionDisabled ? "true" : undefined}
                    aria-readonly={this.interactionReadonly ? "true" : undefined}
                    class={{
                        chk: true,
                        [`chk--${this.size}`]: true,
                        [`chk--${this.value}`]: true,
                        [`chk--${this.mode}`]: true,
                    }}
                    role="checkbox"
                    aria-checked={this.value === 'true' ? 'true' : this.value === 'false' ? 'false' : 'mixed'}
                    onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();   // prevent page scrolling on space
                            this.toggle();
                        }
                    }}
                >
                    <input
                        type="checkbox"
                        checked={this.value === 'true'}
                        {...attrs} {...withoutInteractionFlags(this.nativeAttrs)}
                        disabled={this.interactionDisabled}
                        aria-checked={ariaChecked}
                        onClick={event => {
                            if (this.interactionLocked) {
                                event.preventDefault();
                                return;
                            }
                            this.toggle();
                            if (this.controlled) {
                                const input = event.currentTarget as HTMLInputElement;
                                queueMicrotask(() => {
                                    if (this.hostEl.isConnected) input.checked = this.value === 'true';
                                });
                            }
                        }}
                    />
                    <span class="checkbox-custom">
                        {this.currentIcon && <eui-icon name={this.currentIcon} type="solid" />}
                    </span>
                    <slot></slot>
                </label>
            </Host>
        );
    }
}
