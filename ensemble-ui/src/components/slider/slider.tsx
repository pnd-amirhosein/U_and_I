import type { ComponentSize } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, State, Watch, Event, EventEmitter } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { clampNumber, normalizeRatio } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
    tag: 'eui-slider',
    styleUrl: "./slider.scss",
    shadow: false,
})
export class EUISlider {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() size: ComponentSize = "md";
    @Prop() value: number = 0;

    @Event() change!: EventEmitter<number>;

    @State() value_state: number = 0
    @State() dragging: boolean = false;

    private readonly dragScope = new CleanupScope();

    componentWillLoad() {
        this.syncValue();
    }

    @Watch("value")
    syncValue() {
        this.value_state = this.clamp(this.value);
    }

    clamp(v: number) {
        return clampNumber(v, 0, 1);
    }

    updateValueFromEvent(ev: MouseEvent) {
        const bar = this.hostEl.querySelector(".sld") as HTMLElement;
        if (!bar) return;

        const rect = bar.getBoundingClientRect();
        if (!Number.isFinite(rect.width) || rect.width <= 0 || !Number.isFinite(ev.clientX)) return;
        const percent = normalizeRatio(ev.clientX - rect.left, 0, rect.width);

        this.value_state = percent;        

        this.change.emit(Number(percent.toFixed(2)));
    }

    onMouseDown = (ev: MouseEvent) => {
        if (!this.hostEl.isConnected) return;
        const signal = this.dragScope.reset();
        this.dragging = true;
        window.addEventListener("mousemove", this.onMouseMove, { signal });
        window.addEventListener("mouseup", this.onMouseUp, { signal });
        window.addEventListener("blur", this.onMouseUp, { signal });
        this.updateValueFromEvent(ev);
    }

    onMouseMove = (ev: MouseEvent) => {
        if (this.dragging) this.updateValueFromEvent(ev);
    }

    onMouseUp = () => {
        this.dragging = false;
        this.dragScope.clear();
    }

    disconnectedCallback() {
        this.onMouseUp();
    }

    render() {
        const attrs = getNativeAttributes(this.hostEl.attributes, ['size', 'value', 'valueChange']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        sld: true,
                        [`sld--${this.size}`]: true,
                        'sld--bar': true
                    }}
                    onMouseDown={this.onMouseDown}
                >
                    <div
                        class="sld--value"
                        style={{ width: this.value_state * 100 + "%" }}
                    ></div>
                </div>
            </Host>
        );
    }
}
