import {
    Component,
    Prop,
    h,
    Host,
    Element,
    State,
    Event,
    EventEmitter,
    Watch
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
    @Prop() data: ToggleItem[] = [];
    @Prop({ mutable: true }) value = 0;
    @Prop() disabled = false;

    @State() islandX = 0;
    @State() islandWidth = 0;

    @Event() valueChanged!: EventEmitter<number>;

    private frameId?: number;

    componentDidLoad() {
        this.moveIsland();
    }

    @Watch("value")
    valueChangedWatcher() {
        this.scheduleMoveIsland();
    }

    @Watch("data")
    dataChangedWatcher() {
        this.scheduleMoveIsland();
    }

    connectedCallback() {
        this.scheduleMoveIsland();
    }

    disconnectedCallback() {
        this.cancelMoveIsland();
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
            this.moveIsland();
        });
    }

    private select(index: number) {

        if (this.disabled) return;
        if (this.data[index]?.disabled) return;

        this.value = index;
        this.moveIsland();
        this.valueChanged.emit(index);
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

        const attrs = getNativeAttributes(this.hostEl.attributes, ['data', 'value', 'disabled']);

        return (

            <Host>

                <div
                    {...attrs} {...this.nativeAttrs}
                    style={parseStyleString(this.styleValue)}
                    class={{
                        "tgl": true,
                        "tgl--disabled": this.disabled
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