import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { accessibilityLabel, withoutId } from 'packages/core/utils/helpers/accessibility';
import { isRtl } from 'packages/core/utils/helpers/keyboard';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import type { ComponentSize } from 'packages/core/utils/helpers/types';
import { AttachInternals, Component, Prop, h, Host, Element, State, Watch, Event, EventEmitter } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { clampNumber } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/** Edits a numeric ratio through a slider track and thumb. */
@Component({
    tag: 'eui-slider',
    styleUrl: "./slider.scss",
    shadow: false,
    formAssociated: true,
})
export class EUISlider {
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


    @Watch('name')
    @Watch('form')
    @Watch('required')
    @Watch('nativeAttrs')
    @Watch('disabled')
    @Watch('readonly')
    private syncFormValue() {
        syncCompoundForm(this.formInternals, this.hostEl, this.nativeAttrs, Number(this.value_state.toFixed(2)),
            this.required || nativeFlag(this.nativeAttrs, 'required'), this.interactionDisabled,
            this.interactionReadonly, false, this.hostEl.querySelector?.<HTMLElement>('[role="slider"]'), this.name, this.form);
    }

    formDisabledCallback(disabled: boolean) {
        this.formDisabled = disabled;
        if (disabled) this.interactionChanged();
        this.syncFormValue();
    }

    formResetCallback() {
        if (!this.formReady) return;
        if (!this.controlled) this.value_state = this.formInitial as number;
        this.onMouseUp();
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
    /** Visual size on the shared sm, md and lg scale. */
    @Prop() size: ComponentSize = "md";
    /** Accepted numeric ratio from 0 to 1; explicit controlled valueMode makes user changes requests. */
    @Prop() value: number = 0;
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: number;
    private controlled = false;

    /** Legacy numeric ratio notification rounded to two decimal places on a permitted value request; precedes valueChange when the rounded ratio differs. */
    @Event() change!: EventEmitter<number>;
    /** Canonical notification carrying the proposed ratio rounded to two decimal places when it differs from the accepted rounded value. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<number>;

    @State() value_state: number = 0
    @State() dragging: boolean = false;

    private readonly dragScope = new CleanupScope();

    componentWillLoad() {
        this.controlled = this.valueMode === 'controlled';
        this.value_state = this.clamp(!this.controlled && this.defaultValue !== undefined ? this.defaultValue : this.value);
        this.formInitial = this.value_state;
        this.formReady = true;
        this.syncFormValue();
    }

    @Watch("value")
    syncValue() {
        this.value_state = this.clamp(this.value);
        this.syncFormValue();
    }

    clamp(v: number) {
        return clampNumber(v, 0, 1);
    }

    updateValueFromEvent(ev: MouseEvent) {
        if (!this.hostEl.isConnected || this.interactionLocked) return;
        const bar = this.hostEl.querySelector(".sld") as HTMLElement;
        if (!bar) return;

        const rect = bar.getBoundingClientRect();
        if (!Number.isFinite(rect.left) || !Number.isFinite(rect.width) || rect.width <= 0 || !Number.isFinite(ev.clientX)) return;
        // Flex starts at the inline start; pointer coordinates remain physical.
        const rtl = this.hostEl.ownerDocument?.defaultView?.getComputedStyle(bar).direction === 'rtl';
        const distance = ev.clientX - rect.left;
        const ratio = Math.min(1, Math.max(0, distance / rect.width));
        const percent = rtl ? 1 - ratio : ratio;

        this.requestValue(percent);
    }

    private requestValue(percent: number) {
        const previous = Number(this.value_state.toFixed(2));
        const next = Number(percent.toFixed(2));
        if (!this.controlled) this.value_state = percent;

        this.syncFormValue();
        this.change.emit(next);
        if (next !== previous) this.valueChange?.emit(next);
    }

    private onKeyDown = (event: KeyboardEvent) => {
        const rtl = isRtl(event.currentTarget as HTMLElement);
        const step = event.key === 'ArrowRight' ? (rtl ? -1 : 1) : event.key === 'ArrowLeft' ? (rtl ? 1 : -1) :
            event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 :
            event.key === 'PageUp' ? 10 : event.key === 'PageDown' ? -10 : 0;
        if (!step && event.key !== 'Home' && event.key !== 'End') return;
        event.preventDefault();
        if (!this.hostEl.isConnected || this.interactionLocked) return;
        // Step from the same two-decimal domain used by events and native forms.
        const accepted = Math.round(Number(this.value_state.toFixed(2)) * 100);
        const value = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : this.clamp((accepted + step) / 100);
        this.requestValue(value);
    };

    private onPointerDown = (ev: PointerEvent) => {
        if (!this.hostEl.isConnected || this.interactionLocked || this.dragging || ev.button !== 0 || !ev.isPrimary) return;
        const bar = this.hostEl.querySelector<HTMLElement>('.sld');
        const view = this.hostEl.ownerDocument?.defaultView;
        if (!bar || !view || !Number.isFinite(ev.clientX)) return;
        const rect = bar.getBoundingClientRect();
        if (!Number.isFinite(rect.left) || !Number.isFinite(rect.width) || rect.width <= 0) return;
        bar.focus({ preventScroll: true });
        // Focus listeners may synchronously disable or disconnect the control.
        if (!this.hostEl.isConnected || this.interactionLocked || this.dragging || !bar.isConnected ||
            this.hostEl.querySelector('.sld') !== bar) return;
        const signal = this.dragScope.reset();
        const pointerId = ev.pointerId;
        this.dragging = true;
        const owns = (event: PointerEvent) => !signal.aborted && event.pointerId === pointerId;
        const finish = (event: PointerEvent) => { if (owns(event)) this.onMouseUp(); };
        view.addEventListener('pointermove', event => {
            if (!owns(event)) return;
            if (!bar.isConnected || this.hostEl.querySelector('.sld') !== bar) { this.onMouseUp(); return; }
            if (event.pointerType === 'mouse' && !(event.buttons & 1)) { this.onMouseUp(); return; }
            this.updateValueFromEvent(event);
        }, { signal, capture: true });
        view.addEventListener('pointerup', finish, { signal, capture: true });
        view.addEventListener('pointercancel', finish, { signal, capture: true });
        view.addEventListener('blur', () => { if (!signal.aborted) this.onMouseUp(); }, { signal });
        bar.addEventListener('lostpointercapture', event => { if (event.target === bar) finish(event); }, { signal });
        // Capture is optional (e.g. synthetic events may not have an active pointer).
        try { bar.setPointerCapture(pointerId); } catch { /* window listeners still own the drag */ }
        this.dragScope.add(() => {
            try { if (bar.hasPointerCapture(pointerId)) bar.releasePointerCapture(pointerId); } catch { /* detached or already released */ }
        }, signal);
        this.updateValueFromEvent(ev);
    }

    onMouseUp = () => {
        this.dragging = false;
        this.dragScope.clear();
    }

    @Watch('disabled')
    @Watch('readonly')
    @Watch('nativeAttrs')
    protected interactionChanged() {
        if (this.interactionLocked) this.onMouseUp();
    }

    disconnectedCallback() {
        this.onMouseUp();
    }

    componentDidRender() { this.syncFormValue(); }

    render() {
        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'size', 'value', 'valueMode', 'defaultValue', 'valueChange']);

        const field = withoutId(withoutFormAttributes({ ...attrs, ...withoutInteractionFlags(this.nativeAttrs) }));
        if (typeof this.nativeAttrs?.id === 'string' && this.nativeAttrs.id !== this.hostEl.id) field.id = this.nativeAttrs.id;
        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...field}
                    role="slider"
                    tabindex={this.interactionDisabled ? -1 : (field.tabindex as number | string | undefined) ?? 0}
                    aria-label={field['aria-label'] as string ?? (field['aria-labelledby'] ? undefined : accessibilityLabel(this.hostEl, 'measurement'))}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Number((this.value_state * 100).toFixed(2))}
                    aria-disabled={this.interactionDisabled ? 'true' : undefined}
                    aria-readonly={this.interactionReadonly ? 'true' : undefined}
                    onKeyDown={this.onKeyDown}
                    data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                    data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                    class={{
                        sld: true,
                        [`sld--${this.size}`]: true,
                        'sld--bar': true
                    }}
                    onPointerDown={this.onPointerDown}
                >
                    <div class="sld--track">
                        <div
                            class="sld--value"
                            style={{ width: this.value_state * 100 + "%" }}
                        ></div>
                    </div>
                </div>
            </Host>
        );
    }
}
