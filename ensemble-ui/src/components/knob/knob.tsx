import { accessibilityLabel, withoutId } from 'packages/core/utils/helpers/accessibility';
import { Component, Element, Host, Prop, Watch, h } from "@stencil/core";
import { normalizeRatio } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from "packages/core/utils/helpers/parseStyle";

const KNOB_PATH =
    "M15.3 56.7C10.7 54.5 1.5 46.38 1.5 31.5C1.5 12.9 15.3 1.5 31.5 1.5C47.7 1.5 61.5 12.9 61.5 31.5C61.5 46.38 52.3 54.5 47.7 56.7";

@Component({
    tag: "eui-knob",
    styleUrl: "./knob.scss",
    shadow: false
})
export class EUIKnob {

    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() value: number = 75;
    @Prop() min: number = 0;
    @Prop() max: number = 100;
    @Prop() isPercent: boolean = false;

    private progressPath!: SVGPathElement;
    private pathLength = 0;
    private currentPercent = 0;
    private animationId = 0;

    private get percent() {
        return normalizeRatio(this.value, this.min, this.max);
    }

    componentDidLoad() {
        this.pathLength = this.progressPath.getTotalLength();
        this.currentPercent = this.percent;
        this.updateStroke()
    }

    connectedCallback() {
        if (this.progressPath && this.pathLength > 0) {
            this.currentPercent = this.percent;
            this.updateStroke();
        }
    }

    disconnectedCallback() {
        cancelAnimationFrame(this.animationId);
    }

    @Watch("value")
    @Watch("min")
    @Watch("max")
    protected onValueChanged() {
        if (this.hostEl.isConnected && this.progressPath && this.pathLength > 0) this.animateProgress();
    }

    private updateStroke() {
        const drawn = this.pathLength * this.currentPercent;
        this.progressPath.style.strokeDasharray = `${drawn} ${this.pathLength}`;
    }

    private animateProgress() {

        cancelAnimationFrame(this.animationId);

        const target = this.percent;

        const animate = () => {

            if (this.hostEl.ownerDocument?.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
                this.currentPercent = target;
                this.updateStroke();
                return;
            }

            const diff = target - this.currentPercent;

            if (Math.abs(diff) < 0.001) {
                this.currentPercent = target;
                this.updateStroke();
                return;
            }

            this.currentPercent += diff * 0.15;
            this.updateStroke();
            this.animationId = requestAnimationFrame(animate);

        };

        animate();
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['value', 'min', 'max', 'isPercent']);

        const validRange = Number.isFinite(this.min) && Number.isFinite(this.max) && this.max > this.min && Number.isFinite(this.max - this.min);
        const min = validRange ? this.min : 0;
        const max = validRange ? this.max : 100;
        const now = min + this.percent * (max - min);
        const merged = { ...attrs, ...this.nativeAttrs };
        const semantic = Object.fromEntries(Object.entries(merged).filter(([key]) => key.startsWith('aria-')));
        const visual = Object.fromEntries(Object.entries(withoutId(merged)).filter(([key]) => !key.startsWith('aria-') && key !== 'role' && key !== 'tabindex'));
        if (typeof this.nativeAttrs?.id === 'string' && this.nativeAttrs.id !== this.hostEl.id) visual.id = this.nativeAttrs.id;
        return (
            <Host {...semantic} role="meter"
                aria-label={semantic['aria-label'] ?? (semantic['aria-labelledby'] ? undefined : accessibilityLabel(this.hostEl, 'measurement'))}
                aria-valuemin={min} aria-valuemax={max} aria-valuenow={now}
                aria-valuetext={semantic['aria-valuetext'] ?? (this.isPercent ? `${now}%` : undefined)}>
                <svg aria-hidden="true" viewBox="-4 -4 71 67">
                    <path class="track" d={KNOB_PATH} />
                    <path ref={el => this.progressPath = el as SVGPathElement} class="progress" d={KNOB_PATH} />
                </svg>
                <span {...visual} aria-hidden="true" style={parseStyleString(this.styleValue)}
                    class="value">{this.value + (this.isPercent ? "%" : "")}</span>
            </Host>
        );
    }
}