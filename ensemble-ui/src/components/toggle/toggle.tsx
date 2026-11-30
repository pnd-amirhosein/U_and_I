import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import {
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

@Component({
    tag: 'eui-toggle',
    styleUrl: './toggle.scss',
    shadow: false,
})
export class EUIToggle {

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
    @Prop() data: ToggleItem[] = [];
    @Prop({ mutable: true }) value: number = 0;
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: number;
    private controlled = false;
    @Prop() disabled: boolean = false;

    @State() islandX = 0;
    @State() islandWidth = 0;

    @Event() valueChanged!: EventEmitter<number>;
    /** User-originated change to the domain value. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<number>;

    private frameId?: number;

    private resizeObserver?: ResizeObserver;
    private observedElements: HTMLElement[] = [];

    componentWillLoad() {
        this.controlled = this.valueMode === 'controlled';
        if (!this.controlled && this.defaultValue !== undefined) this.value = this.defaultValue;
    }

    componentDidRender() {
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

    private select(index: number) {

        if (this.interactionLocked) return;
        if (!this.data[index] || this.data[index].disabled) return;

        const changed = this.value !== index;
        if (!this.controlled) this.value = index;
        this.moveIsland();
        this.valueChanged.emit(index);
        if (changed) this.valueChange?.emit(index);
    }

    private moveIsland() {
        const items = this.hostEl.querySelectorAll<HTMLElement>('.tgl > .item');
        const selected = items[this.value];
        if (!selected) {
            this.islandWidth = 0;
            return;
        }
        this.islandX = selected.offsetLeft;
        this.islandWidth = selected.offsetWidth;
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'data', 'value', 'valueMode', 'defaultValue', 'valueChange']);

        return (

            <Host>

                <div
                    {...attrs} {...withoutInteractionFlags(this.nativeAttrs)}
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

                    {this.data.map((item, index) => (

                        <div class={{
                                "item": true,
                                "selected": this.value === index,
                                "disabled": item.disabled ?? false
                            }}
                            onClick={() => this.select(index)}>

                            {item.icon && <eui-icon name={item.icon} type="mini" />}
                            <span>{item.text}</span>
                        </div>
                    ))}
                </div>
            </Host>
        );
    }
}