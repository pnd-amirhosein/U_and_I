import { accessibilityLabel, withoutId } from 'packages/core/utils/helpers/accessibility';
import { Component, Element, Host, Prop, Watch, h } from "@stencil/core";
import { clampNumber, normalizeRatio } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from "packages/core/utils/helpers/parseStyle";

const KNOB_PATH =
    "M15.3 56.7C10.7 54.5 1.5 46.38 1.5 31.5C1.5 12.9 15.3 1.5 31.5 1.5C47.7 1.5 61.5 12.9 61.5 31.5C61.5 46.38 52.3 54.5 47.7 56.7";

/** Displays a numeric value within a circular range indicator. */
@Component({
    tag: "eui-knob",
    styleUrl: "./knob.scss",
    shadow: false
})
export class EUIKnob {

    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Numeric value displayed within the min/max range; this is a display-only indicator. */
    @Prop() value: number = 75;
    /** Lower bound of the displayed numeric range. */
    @Prop() min: number = 0;
    /** Upper bound of the displayed numeric range. */
    @Prop() max: number = 100;
    /** Displays the numeric indicator with a percent presentation. */
    @Prop() isPercent: boolean = false;

    private progressPath?: SVGPathElement;
    private measuredPath?: SVGPathElement;
    private pathLength = 0;
    private currentPercent = 0;
    private animationRevision = 0;
    private cancelFrame?: () => void;

    private get range() {
        const valid = Number.isFinite(this.min) && Number.isFinite(this.max) && this.max > this.min && Number.isFinite(this.max - this.min);
        const min = valid ? this.min : 0;
        const max = valid ? this.max : 100;
        const now = valid ? clampNumber(this.value, min, max) : min;
        return { min, max, now, percent: normalizeRatio(now, min, max) };
    }

    componentDidLoad() { this.ensurePath(); }
    componentDidRender() { this.ensurePath(); }
    connectedCallback() { this.ensurePath(); }
    disconnectedCallback() {
        this.stopAnimation();
        this.measuredPath = undefined;
        this.pathLength = 0;
    }

    @Watch("value")
    @Watch("min")
    @Watch("max")
    protected onValueChanged() {
        if (!this.hostEl.isConnected) return;
        if (this.ensurePath()) this.animateProgress();
    }

    /** Measure on first render, replacement or recovery from unavailable SVG geometry. */
    private ensurePath(): boolean {
        const path = this.progressPath;
        if (!this.hostEl.isConnected || !path) {
            if (this.measuredPath) this.stopAnimation();
            this.measuredPath = undefined;
            this.pathLength = 0;
            return false;
        }
        if (this.measuredPath === path && this.pathLength > 0) return true;
        this.stopAnimation();
        this.measuredPath = undefined;
        this.pathLength = 0;
        let length = 0;
        try { length = path.getTotalLength(); } catch { /* retry on the next render */ }
        if (!Number.isFinite(length) || length <= 0) {
            path.style.strokeOpacity = '0';
            return false;
        }
        this.measuredPath = path;
        this.pathLength = length;
        this.currentPercent = this.range.percent;
        this.updateStroke();
        return true;
    }

    private stopAnimation() {
        ++this.animationRevision;
        this.cancelFrame?.();
        this.cancelFrame = undefined;
    }

    private updateStroke() {
        const path = this.measuredPath;
        if (!path) return;
        const drawn = this.pathLength * this.currentPercent;
        path.style.strokeDasharray = `${drawn} ${this.pathLength}`;
        // A round line cap can otherwise show a colored dot at exactly zero.
        path.style.strokeOpacity = this.currentPercent === 0 ? '0' : '';
    }

    private animateProgress() {
        this.stopAnimation();
        const revision = this.animationRevision;
        const path = this.measuredPath;
        const target = this.range.percent;
        const view = this.hostEl.ownerDocument?.defaultView;
        const animate = () => {
            if (revision !== this.animationRevision || !this.hostEl.isConnected || this.progressPath !== path) return;
            this.cancelFrame = undefined;
            const diff = target - this.currentPercent;
            if (!view?.requestAnimationFrame || view.matchMedia?.("(prefers-reduced-motion: reduce)").matches || Math.abs(diff) < 0.001) {
                this.currentPercent = target;
                this.updateStroke();
                return;
            }
            this.currentPercent += diff * 0.15;
            this.updateStroke();
            const id = view.requestAnimationFrame(animate);
            this.cancelFrame = () => view.cancelAnimationFrame(id);
        };
        animate();
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['value', 'min', 'max', 'isPercent']);

        const { min, max, now } = this.range;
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
                    <path ref={el => this.progressPath = el as SVGPathElement | undefined} class="progress" d={KNOB_PATH} />
                </svg>
                <span {...visual} aria-hidden="true" style={parseStyleString(this.styleValue)}
                    class="value">{now + (this.isPercent ? "%" : "")}</span>
            </Host>
        );
    }
}