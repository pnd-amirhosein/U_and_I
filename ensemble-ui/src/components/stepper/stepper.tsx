import { navigationAction, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import type { Orientation } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, State, Event, EventEmitter } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';
import { numberToWords } from 'packages/core/utils/helpers/numberToText'

/** Displays and selects steps in an ordered workflow. */
@Component({
    tag: 'eui-stepper',
    styleUrl: "./stepper.scss",
    shadow: false,
})
export class EUIStepper {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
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
    /** Horizontal or vertical layout axis. */
    @Prop() orientation: Orientation = "horizontal";
    /** Ordered step labels; the step count can represent the completed state. */
    @Prop() steps: string[] = [];
    /**
     * Legacy zero-based step index; the canonical value takes precedence when supplied.
     * @deprecated Use value for the zero-based current step.
     */
    @Prop() currentStep: number = 0;
    /** Zero-based current step; steps.length represents completion. */
    @Prop() value?: number;
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: number;
    private selfManaged = false;
    @State() private localValue = 0;

    @State() localSteps: string[] = [];

    /** Legacy valid step activation carrying a zero-based index; precedes valueChange when the selected index differs. */
    @Event() stepSelect!: EventEmitter<number>;
    /** Canonical notification carrying the proposed zero-based step index when it differs. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<number>;

    componentWillLoad() {
        this.selfManaged = this.valueMode === 'uncontrolled' ||
            (this.valueMode !== 'controlled' && this.value === undefined && this.defaultValue !== undefined);
        if (this.selfManaged) this.localValue = this.defaultValue ?? this.value ?? this.currentStep;
    }

    private stepList(): string[] {
        return Array.isArray(this.steps) ? Array.from(this.steps, item => typeof item === 'string' ? item : '') : [];
    }

    private acceptedStep(count: number): number {
        const requested = this.selfManaged ? this.localValue : this.value ?? this.currentStep;
        return Number.isFinite(requested) ? Math.min(count, Math.max(0, Math.trunc(requested))) : 0;
    }

    render() {
        const steps = this.stepList();
        // Keep the historical state member but avoid writing a fresh array on every render.
        if (this.localSteps.length !== steps.length || steps.some((item, i) => item !== this.localSteps[i])) this.localSteps = steps;
        const currentStep = this.acceptedStep(steps.length);
        const source = this.steps;

        // Preserve the legacy property's existing normalization behavior.
        if (!this.selfManaged && this.valueMode !== 'controlled' && this.value === undefined && currentStep !== this.currentStep && !Number.isNaN(currentStep)) {
            this.currentStep = currentStep;
        }

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'disabled', 'readonly',
            'orientation',
            'steps',
            'currentStep',
            'value', 'valueMode', 'defaultValue',
            'stepSelect',
            'valueChange',
        ]);

        const select = (i: number) => {
            if (this.interactionLocked || source !== this.steps || !Number.isSafeInteger(i) || i < 0 || i >= steps.length) return;
            const live = this.stepList();
            if (i >= live.length || live[i] !== steps[i]) return;
            const changed = i !== this.acceptedStep(live.length);
            if (this.selfManaged) this.localValue = i;
            this.stepSelect?.emit(i);
            if (changed) this.valueChange?.emit(i);
        };
        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...withoutInteractionFlags(this.nativeAttrs)}
                    role="group" aria-label={this.nativeAttrs?.['aria-label'] ?? attrs['aria-label'] ?? navigationName(this.hostEl, 'Steps', 'مراحل')}
                    data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                    data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                    class={{
                        stp: true,
                        [`stp--${this.orientation}`]: true,
                    }}
                >
                    {this.localSteps &&
                        this.localSteps.map((item, i) => (
                            // currentStep is zero based (start from 0!)
                            <div class="step">
                                <span class={classNames("top", currentStep == (i + 1) ? "in-progress" : (currentStep <= (i) ? "pending" : "done"))}>
                                    {(i) < currentStep ?
                                        (<span class="checkbox-icon">
                                            <eui-icon name='check-circle' />
                                        </span>) :
                                        (i) == currentStep ?
                                            (<span class="in-progress"><span class="inner"></span></span>) :
                                            (<span class="pending"></span>)}
                                </span>
                                <span class="bottom-wrapper">
                                    <span class="bottom"
                                        {...navigationAction(() => select(i), `${i + 1}. ${item}, ${currentStep === i ? navigationName(this.hostEl, 'In progress', 'در حال انجام') : currentStep > i ? navigationName(this.hostEl, 'Completed', 'تکمیل شده') : navigationName(this.hostEl, 'Pending', 'در انتظار')}`, this.interactionLocked, !this.interactionDisabled)}
                                        aria-current={currentStep === i ? 'step' : undefined} onClick={() => select(i)}>
                                        <span class="step-counter">step {numberToWords(i)}</span>
                                        <span class="title">{item}</span>
                                        <span>
                                            <eui-badge type="text"
                                                color={currentStep == (i) ? "primary" :
                                                    (currentStep <= (i) ? "pending" : "success")}>
                                                {currentStep == (i) ? "In progress" : (currentStep < (i) ? "Pending" : "Completed")}
                                            </eui-badge>
                                        </span>
                                    </span>
                                </span>
                            </div>
                        ))}
                </div>
            </Host>
        );
    }
}