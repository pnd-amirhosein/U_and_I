import { visualVariant } from 'packages/core/utils/helpers/presentation';
import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { FieldLabelBridge, withoutId } from 'packages/core/utils/helpers/accessibility';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import type { ComponentSize, CheckboxValue } from 'packages/core/utils/helpers/types';
import { AttachInternals, Component, Prop, h, Host, Element, State, EventEmitter, Event, Watch, Listen } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { getThemeScheme } from 'packages/core/theme/themeScheme';

/**
 * Cycles through configurable checkbox states for selection and form input.
 *
 * @slot - Visible checkbox label inside the native label; avoid nested interactive controls.
 */
@Component({
    tag: 'eui-checkbox',
    styleUrl: './checkbox.scss',
    shadow: true,
    formAssociated: true,
})
export class EUICheckbox {
    @Element() hostEl!: HTMLElement;
    /** Native form ownership; the editor itself never submits a query. */
    @Prop({ reflect: true }) name?: string;
    /** ID of the associated native form, allowing association outside the form element. */
    @Prop({ reflect: true }) form?: string;
    /** Requires the accepted checkbox state to be the string true for native form validity. */
    @Prop({ reflect: true }) required: boolean = false;
    @AttachInternals() formInternals!: ElementInternals;
    @State() private formDisabled = false;
    private formInitial: unknown;
    private formReady = false;


    @Watch('name')
    @Watch('form')
    @Watch('required')
    @Watch('nativeAttrs')
    @Watch('disabled')
    @Watch('readonly')
    private syncFormValue() {
        syncCompoundForm(this.formInternals, this.hostEl, this.nativeAttrs, this.value === "true" ? "true" : null,
            this.required || nativeFlag(this.nativeAttrs, 'required'), this.interactionDisabled,
            this.interactionReadonly, false, this.labelEl, this.name, this.form);
    }

    formDisabledCallback(disabled: boolean) {
        this.formDisabled = disabled;
        this.syncFormValue();
    }

    formResetCallback() {
        if (!this.formReady) return;
        if (!this.controlled) this.value = this.formInitial as CheckboxValue;
        this.updateIcon();
        this.syncFormValue();
    }


    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Prevent user interaction. */
    @Prop() disabled: boolean = false;
    /** Allow reading without user modification. */
    @Prop() readonly: boolean = false;

    private get interactionDisabled() {
        return this.formDisabled || this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
    }

    private get interactionReadonly() {
        return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
    }

    private get interactionLocked() {
        return this.interactionDisabled || this.interactionReadonly;
    }
    /** Accepted checkbox state, one of the strings null, false, partial or true; not a JavaScript boolean or null. */
    @Prop({ mutable: true }) value: CheckboxValue = 'null';
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: CheckboxValue;
    private controlled = false;
    /** Ordered cycle of supported checkbox states; invalid or duplicate entries are normalized. */
    @Prop() states: Array<CheckboxValue> = ['null', 'false', 'partial', 'true'];
    /** Visual size on the shared sm, md and lg scale. */
    @Prop() size: ComponentSize = "md"
    /** Filled or outlined checkbox appearance. */
    @Prop() mode: "fill" | "outline" = "fill"

    /** Canonical state-cycle notification carrying one of the four string states, not a boolean or null. Emitted on a permitted cycle before the separate native-style change event; in controlled mode it is a request. */
    @Event() valueChange!: EventEmitter<'null' | 'false' | 'partial' | 'true'>;

    @State() currentIcon: string = '';

    /** Watch external value changes */
    @Watch('value')
    valueChanged() {
        this.updateIcon();
        this.syncFormValue();
    }

    private get effectiveValue(): CheckboxValue {
        return visualVariant(this.value, ['null', 'false', 'partial', 'true'], 'null');
    }

    /** Update icon based on current value */
    private updateIcon() {
        const defaultIcons = {
            null: '',
            false: 'x-mark',
            partial: 'minus',
            true: 'check',
        };
        this.currentIcon = defaultIcons[this.effectiveValue];
    }

    /** Cycle to next state on click */
    private toggle = () => {
        if (this.interactionLocked) return;
        const states = Array.isArray(this.states) ? [...new Set(this.states.filter(state =>
            state === 'null' || state === 'false' || state === 'partial' || state === 'true'))] : [];
        const currentIndex = states.indexOf(this.value);
        const nextIndex = (currentIndex + 1) % states.length;
        const next = states[nextIndex];
        if (next === undefined) return;
        if (!this.controlled) this.value = next;

        this.syncFormValue();
        this.valueChange.emit(next);
        this.updateIcon();

        // Native change event for forms
        this.hostEl.dispatchEvent(
            new CustomEvent('change', { bubbles: true, composed: true })
        );
    };

    private labelBridge = new FieldLabelBridge();
    private labelEl?: HTMLLabelElement;

    connectedCallback() {
        this.syncColorScheme();
        this.syncLabel();
    }

    componentDidRender() {
        this.syncFormValue();
        this.syncLabel();
    }

    disconnectedCallback() {
        this.labelBridge.clear();
    }

    private syncLabel() {
        this.labelBridge.sync(this.hostEl, this.labelEl, () => {
            if (this.interactionDisabled) return;
            this.labelEl?.focus();
            this.toggle();
        }, true);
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
        this.formInitial = this.value;
        this.formReady = true;
        this.syncFormValue();
    }

    render() {
        // Grab all native attributes except props we handle
        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'mutable', 'states', 'size', 'mode', 'valueMode', 'defaultValue', 'data-eui-checkbox-scheme']);

        const merged = withoutId(withoutFormAttributes({ ...attrs, ...withoutInteractionFlags(this.nativeAttrs) }));
        const semantics = Object.fromEntries(Object.entries(merged).filter(([key]) => key.startsWith('aria-') || key === 'title' || key === 'tabindex'));
        const native = Object.fromEntries(Object.entries(merged).filter(([key]) => !key.startsWith('aria-') && !['role', 'tabindex', 'title'].includes(key)));

        // Map our value to proper aria-checked
        const ariaChecked =
            this.value === 'true' ? 'true' :
                this.value === 'false' ? 'false' :
                    'mixed';

        return (
            <Host>
                <label
                    ref={el => { this.labelEl = el; }}
                    {...semantics}
                    style={parseStyleString(this.styleValue)}
                    tabindex={this.interactionDisabled ? -1 : (semantics.tabindex as number | string | undefined) ?? 0}
                    aria-disabled={this.interactionDisabled ? "true" : undefined}
                    aria-readonly={this.interactionReadonly ? "true" : undefined}
                    class={{
                        chk: true,
                        [`chk--${visualVariant(this.size, ['sm', 'md', 'lg'], 'md')}`]: true,
                        [`chk--${this.effectiveValue}`]: true,
                        [`chk--${visualVariant(this.mode, ['fill', 'outline'], 'fill')}`]: true,
                    }}
                    role="checkbox"
                    aria-checked={ariaChecked}
                    onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();   // prevent page scrolling on space
                            if (!e.repeat) this.toggle();
                        }
                    }}
                >
                    <input
                        type="checkbox"
                        checked={this.value === 'true'}
                        {...native}
                        tabindex={-1}
                        aria-hidden="true"
                        disabled={this.interactionDisabled}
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
                        {this.currentIcon && <eui-icon name={this.currentIcon} type="solid" aria-hidden="true" />}
                    </span>
                    <slot></slot>
                </label>
            </Host>
        );
    }
}
