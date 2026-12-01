import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { Method, Watch, Component, h, Element, Event, EventEmitter, State, Prop } from "@stencil/core";
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { parseStyleString } from "packages/core/utils/helpers/parseStyle";

@Component({
    tag: "eui-color-picker",
    styleUrl: "./color-picker.scss",
    shadow: false,
})
export class EUIColorPicker {

    @Element() hostEl!: HTMLElement;

    @Event() changed!: EventEmitter<string>;
    /** User-originated change to the domain value. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<string>;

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
    @Prop() value?: string;
    @Prop() defaultValue?: string;
    private controlled = false;

    @Prop() mode: "compact" | "standard" | "full" = "compact"

    @State() private previousHex = "#000000";
    @State() private copyClicked: boolean = false;

    private confirmBtnEl?: HTMLButtonElement;
    private cancelBtnEl?: HTMLButtonElement;
    private colorAreaEl?: HTMLElement;
    private selectorEl?: HTMLElement;
    private hueEl?: HTMLElement;
    private hueSelectorEl?: HTMLElement;
    private hexInputEl?: HTMLInputElement;
    private hue = 0;
    private saturation = 50;
    private brightness = 50;
    private hex = "#000000";
    private popupEl: HTMLDivElement | null = null;

    private readonly positionScope = new CleanupScope();
    private readonly dragScope = new CleanupScope();
    private readonly copyScope = new CleanupScope();
    private readonly popupScope = new CleanupScope();
    private readonly documentScope = new CleanupScope();

    componentWillLoad() {
        this.controlled = this.value !== undefined;
        this.syncColor(this.controlled ? this.value : this.defaultValue);
    }

    @Watch('value')
    protected valueChanged() {
        if (this.controlled) {
            this.syncColor(this.value);
            this.hidePopup();
        }
    }

    private syncColor(value: string | undefined) {
        if (typeof value !== 'string' || !this.isValidHex(value)) return;
        const hex = value.toUpperCase();
        this.previousHex = hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex;
    }

    private confirmColor = () => {
        if (this.interactionLocked) return;
        const next = this.hex;
        const changed = this.previousHex !== next;
        this.changed.emit(this.hex);
        if (!this.controlled) this.previousHex = next;
        this.hidePopup();
        if (changed) this.valueChange?.emit(next);
    };

    private cancelColor = () => {

        this.hex = this.previousHex.toUpperCase();

        const hsv = this.hexToHsv(this.hex);

        if (hsv) {
            this.hue = hsv.h;
            this.saturation = hsv.s;
            this.brightness = hsv.v;
        }

        this.syncUI();
        this.hidePopup();
    };

    private async copyToClipboard() {
        if (this.interactionDisabled) return;
        if (!this.hostEl.isConnected) return;
        const signal = this.copyScope.reset();
        this.copyClicked = true;

        try { await navigator.clipboard.writeText(this.previousHex); }
        catch (err) { console.error("Failed to copy:", err); }

        if (signal.aborted || !this.hostEl.isConnected) return;
        const timer = setTimeout(() => { this.copyClicked = false; }, 700);
        this.copyScope.add(() => clearTimeout(timer), signal);
    }

    private showPopup() {
        if (this.interactionLocked) return;
        if (!this.hostEl.isConnected) return;
        const trigger = this.hostEl.querySelector<HTMLElement>(".clp");
        if (!trigger) return;
        if (!this.popupEl) {
            // Start a fresh draft from the last confirmed color.
            this.hex = this.previousHex;
            const hsv = this.hexToHsv(this.hex);
            if (hsv) {
                this.hue = hsv.h;
                this.saturation = hsv.s;
                this.brightness = hsv.v;
            }
            this.popupEl = document.createElement("div");
            this.popupEl.className = "color-picker-popup eui-color-picker-popup";

            this.popupEl.innerHTML = `
                <div class="color-area">
                    <div class="color-area-white"></div>
                    <div class="color-area-black"></div>
                    <div class="color-selector"></div>
                </div>
                <div class="hue-slider">
                    <div class="hue-selector"></div>
                </div>
                <eui-input class="hex-input" value="${this.hex}" placeHolder="hex code"></eui-input>
                <div class="color-actions">
                    <eui-button class="confirm" size='sm' variant='primary'>save</eui-button>
                    <eui-button class="cancel" size='sm' mode='text-button' variant='danger'>cancel</eui-button>
                </div>
                `;

            document.body.appendChild(this.popupEl);

            this.colorAreaEl = this.popupEl.querySelector(".color-area") as HTMLElement;
            this.selectorEl = this.popupEl.querySelector(".color-selector") as HTMLElement;
            this.hueEl = this.popupEl.querySelector(".hue-slider") as HTMLElement;
            this.hueSelectorEl = this.popupEl.querySelector(".hue-selector") as HTMLElement;
            this.hexInputEl = this.popupEl.querySelector(".hex-input") as HTMLInputElement;
            this.confirmBtnEl = this.popupEl.querySelector(".confirm") as HTMLButtonElement;
            this.cancelBtnEl = this.popupEl.querySelector(".cancel") as HTMLButtonElement;

            const signal = this.popupScope.reset();
            this.confirmBtnEl.addEventListener("click", this.confirmColor, { signal });
            this.cancelBtnEl.addEventListener("click", this.cancelColor, { signal });

            this.colorAreaEl.addEventListener("mousedown", this.handleColorPick, { signal });
            this.hueEl.addEventListener("mousedown", this.handleHuePick, { signal });
            this.hexInputEl.addEventListener("input", this.handleHexInput, { signal });
            this.hexInputEl.addEventListener("valueChange", internalValueChangeListener.onValueChange, { signal });

        }

        this.popupEl.style.display = "block";
        this.popupEl.style.visibility = "hidden";

        // Re-apply the current color state whenever the popup opens.
        // The popup is recreated after closing, so the selector elements
        // need their positions/background/value initialized each time.
        this.syncUI();

        const popup = this.popupEl;
        positionOverlay(this.positionScope, trigger, popup, { placement: "top", gap: 8, matchWidth: false });
    }

    private handleColorPick = (ev: MouseEvent) => {
        if (this.interactionLocked) return;
        if (!this.colorAreaEl) return;

        const rect = this.colorAreaEl.getBoundingClientRect();

        const move = (e: MouseEvent) => {
            if (this.interactionLocked) return;
            let x = e.clientX - rect.left;
            let y = e.clientY - rect.top;
            x = Math.max(0, Math.min(x, rect.width));
            y = Math.max(0, Math.min(y, rect.height));

            this.saturation = (x / rect.width) * 100;
            this.brightness = 100 - ((y / rect.height) * 100);

            this.moveSelector(this.saturation, 100 - this.brightness);
            this.updateHex();
        };

        const signal = this.dragScope.reset();
        const stop = () => this.dragScope.clear();
        document.addEventListener("mousemove", move, { signal });
        document.addEventListener("mouseup", stop, { signal });
        window.addEventListener("blur", stop, { signal });
        move(ev);
    };

    private handleHuePick = (ev: MouseEvent) => {
        if (this.interactionLocked) return;
        if (!this.hueEl) return;

        const rect = this.hueEl.getBoundingClientRect();

        const move = (e: MouseEvent) => {
            if (this.interactionLocked) return;
            let x = e.clientX - rect.left;

            x = Math.max(0, Math.min(x, rect.width));

            const percent = x / rect.width;
            this.hue = percent * 360;

            this.moveHueSelector(percent * 100);
            this.updateHue();
            this.updateHex();
        };

        const signal = this.dragScope.reset();
        const stop = () => this.dragScope.clear();
        document.addEventListener("mousemove", move, { signal });
        document.addEventListener("mouseup", stop, { signal });
        window.addEventListener("blur", stop, { signal });
        move(ev);
    };

    private handleHexInput = (e: Event) => {
        if (this.interactionLocked) return;
        const value = (e.target as HTMLInputElement).value;

        if (!this.isValidHex(value)) return;

        this.hex = value.toUpperCase();
        const hsv = this.hexToHsv(value);

        if (!hsv) return;

        this.hue = hsv.h;
        this.saturation = hsv.s;
        this.brightness = hsv.v;

        this.syncUI();
    };

    private updateHue() {
        if (this.colorAreaEl)
            this.colorAreaEl.style.background = `hsl(${this.hue},100%,50%)`;
    }

    private updateHex() {
        this.hex = this.hsvToHex(this.hue, this.saturation, this.brightness).toUpperCase();

        if (this.hexInputEl)
            this.hexInputEl.value = this.hex;
    }

    private syncUI() {
        this.moveHueSelector((this.hue / 360) * 100);

        this.moveSelector(this.saturation, 100 - this.brightness);

        this.updateHue();
        this.updateHex();
    }

    private moveSelector(x: number, y: number) {
        if (!this.selectorEl) return;

        this.selectorEl.style.left = `${x}%`;

        this.selectorEl.style.top = `${y}%`;
    }

    private moveHueSelector(x: number) {
        if (this.hueSelectorEl)
            this.hueSelectorEl.style.left = `${x}%`;
    }

    private isValidHex(value: string) { return /^#([0-9A-F]{3}){1,2}$/i.test(value); }

    private hsvToHex(h: number, s: number, v: number) {

        s /= 100;
        v /= 100;

        const c = v * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = v - c;

        let r = 0, g = 0, b = 0;

        if (h < 60) [r, g, b] = [c, x, 0];
        else if (h < 120) [r, g, b] = [x, c, 0];
        else if (h < 180) [r, g, b] = [0, c, x];
        else if (h < 240) [r, g, b] = [0, x, c];
        else if (h < 300) [r, g, b] = [x, 0, c];
        else[r, g, b] = [c, 0, x];

        return "#" + [r, g, b].map(i => Math.round((i + m) * 255).toString(16).padStart(2, "0")).join("");
    }

    private hexToHsv(hex: string): { h: number; s: number; v: number } | null {
        hex = hex.replace("#", "");

        if (hex.length !== 6)
            return null;

        const r = parseInt(hex.substring(0, 2), 16) / 255;
        const g = parseInt(hex.substring(2, 4), 16) / 255;
        const b = parseInt(hex.substring(4, 6), 16) / 255;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const delta = max - min;

        let h = 0;

        if (delta !== 0) {
            if (max === r) h = 60 * (((g - b) / delta) % 6);

            else if (max === g) h = 60 * (((b - r) / delta) + 2);

            else h = 60 * (((r - g) / delta) + 4);
        }

        if (h < 0) h += 360;

        const s = max === 0 ? 0 : delta / max;
        const v = max;

        return { h, s: s * 100, v: v * 100 };
    }

    private hidePopup() {
        this.positionScope.clear();
        this.dragScope.clear();
        this.popupScope.clear();
        this.popupEl?.remove();
        this.popupEl = null;
        this.colorAreaEl = undefined;
        this.selectorEl = undefined;
        this.hueEl = undefined;
        this.hueSelectorEl = undefined;
        this.hexInputEl = undefined;
        this.confirmBtnEl = undefined;
        this.cancelBtnEl = undefined;
    }

    connectedCallback() {
        document.addEventListener("click", this.handleDocumentClick, { signal: this.documentScope.reset() });
    }

    private handleDocumentClick = (ev: MouseEvent) => {
        if (!this.popupEl || isEventInside(ev, this.hostEl, this.popupEl)) return;

        this.hex = this.previousHex.toUpperCase();
        this.hidePopup();
    }

    @Watch('disabled')
    @Watch('readonly')
    @Watch('nativeAttrs')
    protected interactionChanged() {
        if (this.interactionLocked) {
            this.hex = this.previousHex;
            this.hidePopup();
        }
        if (this.interactionDisabled) {
            this.copyScope.clear();
            this.copyClicked = false;
        }
    }

    disconnectedCallback() {
        this.documentScope.clear();
        this.copyScope.clear();
        this.copyClicked = false;
        this.hidePopup();
    }

    /** Open the editor using the last confirmed color. */
    @Method()
    async open(): Promise<void> {
        if (!this.hostEl.isConnected || this.interactionLocked || this.popupEl) return;
        this.showPopup();
    }

    /** Close the editor and discard its unconfirmed draft. */
    @Method()
    async close(): Promise<void> {
        this.cancelColor();
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'changed', 'mode', 'value', 'defaultValue', 'valueChange']);

        return (
            <span
                {...attrs}
                {...withoutInteractionFlags(this.nativeAttrs)}
                data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                style={parseStyleString(this.styleValue)}
                class={{
                    clp: true,
                    [`clp--${this.mode}`]: true
                }}>
                <span style={{ "backgroundColor": this.previousHex }} class="preview" onClick={() => this.showPopup()}></span>
                {this.mode != "compact" && <span class="value" onClick={() => this.copyToClipboard()}>{this.previousHex}</span>}
                {this.mode == "full" && <span class="copy" onClick={() => this.copyToClipboard()}>
                    {this.copyClicked ?
                        <eui-icon class="clicked" name='check' type="outline" />
                        :
                        <eui-icon name='square-2-stack-outline' type="outline" />}
                </span>}
            </span>
        );
    }
}