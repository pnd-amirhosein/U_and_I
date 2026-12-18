import { displayText, isDisplayRecord } from 'packages/core/utils/helpers/presentation';
import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { withoutId, accessibilityLabel } from 'packages/core/utils/helpers/accessibility';
import { choiceKeyIndex, isRtl } from 'packages/core/utils/helpers/keyboard';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import {
    AttachInternals,
    Watch,
    Component,
    Prop,
    h,
    Host,
    Element,
    State,
    Event,
    EventEmitter
} from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';

import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

export interface ToggleItem {
    text: string;
    icon?: string;
    disabled?: boolean;
}

/** Selects an option from a supplied set using its index value. */
@Component({
    tag: 'eui-toggle',
    styleUrl: './toggle.scss',
    shadow: false,
    formAssociated: true,
})
export class EUIToggle {

    @Element() hostEl!: HTMLElement;
    /** Native form ownership; the editor itself never submits a query. */
    @Prop({ reflect: true }) name?: string;
    /** ID of the associated native form, allowing association outside the form element. */
    @Prop({ reflect: true }) form?: string;
    /** Enables the component’s native required-value constraint; the accepted domain value determines validity. */
    @Prop({ reflect: true }) required: boolean = false;
    @AttachInternals() formInternals!: ElementInternals;
    @State() private formDisabled = false;
    private formInitial: unknown;
    private formReady = false;


    @Watch('value')
    @Watch('data')
    @Watch('name')
    @Watch('form')
    @Watch('required')
    @Watch('nativeAttrs')
    @Watch('disabled')
    @Watch('readonly')
    private syncFormValue() {
        syncCompoundForm(this.formInternals, this.hostEl, this.nativeAttrs, this.itemAt(this.value) ? this.value : null,
            this.required || nativeFlag(this.nativeAttrs, 'required'), this.interactionDisabled,
            this.interactionReadonly, false, this.hostEl.querySelector?.<HTMLElement>('[role="radio"][tabindex="0"]'), this.name, this.form);
    }

    formDisabledCallback(disabled: boolean) {
        this.formDisabled = disabled;
        this.syncFormValue();
    }

    formResetCallback() {
        if (!this.formReady) return;
        if (!this.controlled) this.value = this.formInitial as number;
        this.scheduleMoveIsland();
        this.syncFormValue();
    }


    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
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
    /** Ordered toggle options with text and optional icon and disabled flag. */
    @Prop() data: ToggleItem[] = [];
    /** Accepted zero-based index into the supplied options; explicit controlled valueMode makes changes requests. */
    @Prop({ mutable: true }) value: number = 0;
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: number;
    private controlled = false;
    /** Prevents user activation and value changes; external property writes remain available. */
    @Prop() disabled: boolean = false;

    @State() islandX = 0;
    @State() islandWidth = 0;

    /** Legacy enabled item activation carrying a zero-based index; precedes valueChange when the selected index differs. */
    @Event() valueChanged!: EventEmitter<number>;
    /** Canonical notification carrying the proposed zero-based enabled item index when it differs. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<number>;

    private frameId?: number;

    private resizeObserver?: ResizeObserver;
    private observedElements: HTMLElement[] = [];

    componentWillLoad() {
        this.controlled = this.valueMode === 'controlled';
        if (!this.controlled && this.defaultValue !== undefined) this.value = this.defaultValue;
        this.formInitial = this.value;
        this.formReady = true;
        this.syncFormValue();
    }

    componentDidRender() {
        this.syncFormValue();
        this.scheduleMoveIsland();
    }

    connectedCallback() {
        this.scheduleMoveIsland();
    }

    disconnectedCallback() {
        this.cancelMoveIsland();
        this.resizeObserver?.disconnect();
        this.resizeObserver = undefined;
        this.observedElements = [];
    }

    private cancelMoveIsland() {
        if (this.frameId !== undefined) cancelAnimationFrame(this.frameId);
        this.frameId = undefined;
    }

    private scheduleMoveIsland() {
        this.cancelMoveIsland();
        if (!this.hostEl.isConnected) return;
        this.frameId = requestAnimationFrame(() => {
            this.frameId = undefined;
            if (!this.hostEl.isConnected) return;
            this.observeLayout();
            this.moveIsland();
        });
    }

    private observeLayout() {
        if (typeof ResizeObserver === 'undefined') return;
        const track = this.hostEl.querySelector<HTMLElement>('.tgl');
        const elements = track ? [track, ...Array.from(track.querySelectorAll<HTMLElement>(':scope > .item'))] : [];
        if (elements.length === this.observedElements.length &&
            elements.every((element, index) => element === this.observedElements[index])) return;

        this.resizeObserver ??= new ResizeObserver(() => this.scheduleMoveIsland());
        this.resizeObserver.disconnect();
        for (const element of elements) this.resizeObserver.observe(element);
        this.observedElements = elements;
    }

    private itemAt(index: number): ToggleItem | undefined {
        if (!Array.isArray(this.data) || !Number.isInteger(index) || index < 0) return undefined;
        const item = this.data[index];
        return isDisplayRecord(item) ? item : undefined;
    }

    private items() {
        return Array.isArray(this.data) ? this.data.flatMap((_, index) => {
            const item = this.itemAt(index);
            return item ? [{ item, index }] : [];
        }) : [];
    }

    private select(index: number, expected?: ToggleItem) {

        if (this.interactionLocked) return;
        const item = this.itemAt(index);
        if (!item || item.disabled || (expected && item !== expected)) return;

        const changed = this.value !== index;
        if (!this.controlled) this.value = index;
        this.moveIsland();
        this.syncFormValue();
        this.valueChanged.emit(index);
        if (changed) this.valueChange?.emit(index);
    }

    private onItemKey(event: KeyboardEvent, index: number, expected?: ToggleItem) {
        const item = this.itemAt(index);
        if (!item || item.disabled || (expected && expected !== item)) return;
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) this.select(index);
            return;
        }
        const enabled = this.items().filter(({ item }) => !item.disabled).map(({ index }) => index);
        const next = choiceKeyIndex(event.key, index, enabled, isRtl(event.currentTarget as HTMLElement));
        if (next === undefined) return;
        event.preventDefault();
        if (this.interactionLocked) return;
        this.select(next);
        const position = this.items().findIndex(({ index }) => index === next);
        this.hostEl.querySelectorAll<HTMLElement>('.tgl > .item')[position]?.focus?.();
    }

    private moveIsland() {
        const items = this.hostEl.querySelectorAll<HTMLElement>('.tgl > .item');
        const selected = items[this.items().findIndex(({ index }) => index === this.value)];
        if (!selected) {
            this.islandWidth = 0;
            return;
        }
        this.islandX = selected.offsetLeft;
        this.islandWidth = selected.offsetWidth;
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'data', 'value', 'valueMode', 'defaultValue', 'valueChange']);

        const field = withoutId(withoutFormAttributes({ ...attrs, ...withoutInteractionFlags(this.nativeAttrs) }));
        if (typeof this.nativeAttrs?.id === 'string' && this.nativeAttrs.id !== this.hostEl.id) field.id = this.nativeAttrs.id;
        const items = this.items();
        const selected = this.itemAt(this.value);
        const tabIndex = selected && !selected.disabled ? this.value : items.find(({ item }) => !item.disabled)?.index;
        return (

            <Host>

                <div
                    {...Object.fromEntries(Object.entries(field).filter(([key]) => key !== 'tabindex'))}
                    role="radiogroup"
                    aria-label={field['aria-label'] as string ?? (field['aria-labelledby'] ? undefined : accessibilityLabel(this.hostEl, 'choice'))}
                    aria-disabled={this.interactionDisabled ? 'true' : undefined}
                    aria-readonly={this.interactionReadonly ? 'true' : undefined}
                    data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                    data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                    style={parseStyleString(this.styleValue)}
                    class={{
                        "tgl": true,
                        "tgl--disabled": this.interactionDisabled
                    }}
                >

                    <div
                        class="island"
                        style={{
                            transform: `translateX(${this.islandX}px)`,
                            width: `${this.islandWidth}px`
                        }}
                    />

                    {items.map(({ item, index }) => (

                        <div class={{
                                "item": true,
                                "selected": this.value === index,
                                "disabled": item.disabled ?? false
                            }}
                            role="radio"
                            aria-checked={this.value === index ? 'true' : 'false'}
                            aria-disabled={this.interactionDisabled || item.disabled ? 'true' : undefined}
                            tabindex={!this.interactionDisabled && index === tabIndex ? (field.tabindex as number | string | undefined) ?? 0 : -1}
                            onKeyDown={(event: KeyboardEvent) => this.onItemKey(event, index, item)}
                            onClick={() => this.select(index, item)}>

                            {typeof item.icon === 'string' && item.icon && <eui-icon name={item.icon} type="mini" aria-hidden="true" />}
                            <span>{displayText(item.text)}</span>
                        </div>
                    ))}
                </div>
            </Host>
        );
    }
}