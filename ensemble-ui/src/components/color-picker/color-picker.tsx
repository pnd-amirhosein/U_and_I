import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { AttachInternals, Method, Watch, Component, h, Element, Event, EventEmitter, State, Prop } from "@stencil/core";
import { accessibleId, withoutId } from 'packages/core/utils/helpers/accessibility';
import { navigationAction, navigationName, plainKey } from 'packages/core/utils/helpers/navigationAccessibility';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { parseStyleString } from "packages/core/utils/helpers/parseStyle";

/** Selects a color through a configurable picker interface. */
@Component({
    tag: "eui-color-picker",
    styleUrl: "./color-picker.scss",
    shadow: false,
    formAssociated: true,
})
export class EUIColorPicker {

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
        syncCompoundForm(this.formInternals, this.hostEl, this.nativeAttrs, this.previousHex,
            this.required || nativeFlag(this.nativeAttrs, 'required'), this.interactionDisabled,
            this.interactionReadonly, false, this.hostEl.querySelector?.<HTMLElement>('.preview'), this.name, this.form);
    }

    formDisabledCallback(disabled: boolean) {
        this.formDisabled = disabled;
        if (disabled) this.interactionChanged();
        this.syncFormValue();
    }

    formResetCallback() {
        if (!this.formReady) return;
        if (!this.controlled) this.syncColor(this.formInitial as string);
        this.cancelColor(false);
        this.syncFormValue();
    }


    /** Legacy confirmation notification carrying the confirmed hex string, even when unchanged; precedes valueChange when the color differs. */
    @Event() changed!: EventEmitter<string>;
    /** Canonical notification carrying a proposed valid confirmed hex string when it differs; not emitted for editor drafts or cancellation. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<string>;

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
    /** Accepted confirmed hex color. Valid three- or six-digit hex is normalized to uppercase six-digit form; a defined initial value enables controlled ownership. */
    @Prop() value?: string;
    /** Initial confirmed hex color in uncontrolled mode; invalid values leave the existing color unchanged. */
    @Prop() defaultValue?: string;
    private controlled = false;

    /** Picker presentation: compact, standard or full. */
    @Prop() mode: "compact" | "standard" | "full" = "compact"

    @State() private previousHex = "#000000";
    @State() private copyClicked: boolean = false;

    private confirmBtnEl?: HTMLElement;
    private cancelBtnEl?: HTMLElement;
    private colorAreaEl?: HTMLElement;
    private selectorEl?: HTMLElement;
    private hueEl?: HTMLElement;
    private hueSelectorEl?: HTMLElement;
    private hexInputEl?: HTMLEuiInputElement;
    private hue = 0;
    private saturation = 50;
    private brightness = 50;
    private hex = "#000000";
    private popupEl: HTMLDivElement | null = null;
    private saturationEl?: HTMLInputElement;
    private brightnessEl?: HTMLInputElement;
    private returnTarget?: HTMLElement;
    @State() private expanded = false;

    private actionName(en: string, fa: string) { return navigationName(this.hostEl, en, fa); }
    private popupId() { return accessibleId(this.hostEl, 'color-editor'); }

    private readonly positionScope = new CleanupScope();
    private readonly dragScope = new CleanupScope();
    private readonly copyScope = new CleanupScope();
    private readonly popupScope = new CleanupScope();
    private readonly documentScope = new CleanupScope();

    componentWillLoad() {
        this.controlled = this.value !== undefined;
        this.syncColor(this.controlled ? this.value : this.defaultValue);
        this.formInitial = this.previousHex;
        this.formReady = true;
        this.syncFormValue();
    }

    @Watch('value')
    protected valueChanged() {
        if (this.controlled) {
            this.syncColor(this.value);
            this.hidePopup(true);
        }
    }

    private syncColor(value: string | undefined) {
        if (typeof value !== 'string' || !this.isValidHex(value)) return;
        const hex = value.toUpperCase();
        const normalized = hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex;
        if (normalized !== this.previousHex) {
            this.copyScope.clear();
            this.copyClicked = false;
        }
        this.previousHex = normalized;
        this.syncFormValue();
    }

    private confirmColor = () => {
        if (this.interactionLocked || !this.hostEl.isConnected) return;
        const field = this.hexInputEl?.querySelector?.<HTMLInputElement>('input');
        if (field && !this.isValidHex(field.value)) { field.focus(); return; }
        const next = this.hex;
        if (!this.isValidHex(next)) return;
        const changed = this.previousHex !== next;
        if (!this.controlled) this.syncColor(next);
        else this.syncFormValue();
        // Dispose the old editor before calling consumer code: a synchronous
        // listener may update the value or open a replacement editor.
        this.hidePopup(true);
        this.changed.emit(next);
        if (changed) this.valueChange?.emit(next);
    };

    private cancelColor = (restoreFocus = true) => {

        this.hex = this.previousHex.toUpperCase();

        const hsv = this.hexToHsv(this.hex);

        if (hsv) {
            this.hue = hsv.h;
            this.saturation = hsv.s;
            this.brightness = hsv.v;
        }

        this.syncUI();
        this.hidePopup(restoreFocus);
    };

    private async copyToClipboard() {
        if (this.interactionDisabled) return;
        if (!this.hostEl.isConnected) return;
        const signal = this.copyScope.reset();
        this.copyClicked = false;
        const color = this.previousHex;
        try {
            const clipboard = (this.hostEl.ownerDocument?.defaultView?.navigator ?? globalThis.navigator)?.clipboard;
            if (!clipboard) throw new Error('Clipboard unavailable');
            await clipboard.writeText(color);
        } catch (err) {
            if (!signal.aborted) console.error("Failed to copy:", err);
            return;
        }

        if (signal.aborted || !this.hostEl.isConnected || this.interactionDisabled || color !== this.previousHex) return;
        this.copyClicked = true;
        const timer = setTimeout(() => { if (!signal.aborted) this.copyClicked = false; }, 700);
        this.copyScope.add(() => clearTimeout(timer), signal);
    }

    private showPopup(keyboard = false) {
        if (this.interactionLocked) return;
        if (!this.hostEl.isConnected) return;
        const trigger = this.hostEl.querySelector<HTMLElement>(".clp");
        const doc = this.hostEl.ownerDocument;
        if (!trigger?.isConnected || !doc?.body || this.popupEl) return;
        this.returnTarget = this.hostEl.querySelector<HTMLElement>(".preview") ?? trigger;
        this.expanded = true;
        if (!this.popupEl) {
            // Start a fresh draft from the last confirmed color.
            this.hex = this.previousHex;
            const hsv = this.hexToHsv(this.hex);
            if (hsv) {
                this.hue = hsv.h;
                this.saturation = hsv.s;
                this.brightness = hsv.v;
            }
            this.popupEl = doc.createElement("div");
            this.popupEl.className = "color-picker-popup eui-color-picker-popup";
            this.popupEl.id = this.popupId();
            this.popupEl.setAttribute('role', 'dialog');
            this.popupEl.lang = this.hostEl.closest?.('[lang]')?.getAttribute('lang') ?? this.hostEl.ownerDocument?.documentElement.lang ?? '';
            this.popupEl.setAttribute('aria-label', this.actionName('Choose color', 'انتخاب رنگ'));
            this.popupEl.inert = true;
            this.popupEl.setAttribute('aria-hidden', 'true');

            this.popupEl.innerHTML = `
                <div class="color-area" aria-hidden="true">
                    <div class="color-area-white"></div>
                    <div class="color-area-black"></div>
                    <div class="color-selector"></div>
                </div>
                <div class="hue-slider" role="slider" tabindex="0" aria-label="${this.actionName('Hue', 'فام')}" aria-valuemin="0" aria-valuemax="360" aria-orientation="horizontal">
                    <div class="hue-selector" aria-hidden="true"></div>
                </div>
                <div class="color-channel">
                    <label>${this.actionName('Saturation', 'اشباع')} <input class="saturation-input" type="range" min="0" max="100" step="1" /></label>
                    <label>${this.actionName('Brightness', 'روشنایی')} <input class="brightness-input" type="range" min="0" max="100" step="1" /></label>
                </div>
                <eui-input class="hex-input" aria-label="${this.actionName('Hex color code', 'کد رنگ هگز')}" value="${this.hex}" placeHolder="hex code"></eui-input>
                <div class="color-actions">
                    <eui-button type="button" class="confirm" size='sm' variant='primary'>${this.actionName('save', 'ذخیره')}</eui-button>
                    <eui-button type="button" class="cancel" size='sm' mode='text-button' variant='danger'>${this.actionName('cancel', 'لغو')}</eui-button>
                </div>
                `;

            doc.body.appendChild(this.popupEl);

            this.colorAreaEl = this.popupEl.querySelector(".color-area") as HTMLElement;
            this.selectorEl = this.popupEl.querySelector(".color-selector") as HTMLElement;
            this.hueEl = this.popupEl.querySelector(".hue-slider") as HTMLElement;
            this.hueSelectorEl = this.popupEl.querySelector(".hue-selector") as HTMLElement;
            this.hexInputEl = this.popupEl.querySelector(".hex-input") as HTMLEuiInputElement;
            this.confirmBtnEl = this.popupEl.querySelector(".confirm") as HTMLElement;
            this.cancelBtnEl = this.popupEl.querySelector(".cancel") as HTMLElement;

            this.saturationEl = this.popupEl.querySelector<HTMLInputElement>('.saturation-input') ?? undefined;
            this.brightnessEl = this.popupEl.querySelector<HTMLInputElement>('.brightness-input') ?? undefined;
            const signal = this.popupScope.reset();
            const editor = this.popupEl;
            const current = () => !signal.aborted && this.popupEl === editor && editor.isConnected;
            this.confirmBtnEl.addEventListener("click", () => { if (current()) this.confirmColor(); }, { signal });
            this.cancelBtnEl.addEventListener("click", () => { if (current()) this.cancelColor(); }, { signal });

            this.colorAreaEl.addEventListener("mousedown", this.handleColorPick, { signal });
            this.hueEl.addEventListener("mousedown", this.handleHuePick, { signal });
            this.hueEl.addEventListener('keydown', this.handleHueKey, { signal });
            this.saturationEl?.addEventListener('input', () => this.setChannel('saturation', Number(this.saturationEl?.value)), { signal });
            this.brightnessEl?.addEventListener('input', () => this.setChannel('brightness', Number(this.brightnessEl?.value)), { signal });
            this.popupEl.addEventListener('keydown', this.popupKey, { signal });
            this.popupEl.addEventListener('focusout', event => {
                const next = event.relatedTarget as Node | null;
                if (next && this.popupEl && !this.popupEl.contains(next) && !this.hostEl.contains(next)) this.cancelColor(false);
            }, { signal });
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
        positionOverlay(this.positionScope, trigger, popup, { placement: "top", gap: 8, matchWidth: false }, trigger, () => {
            if (this.popupEl !== popup || this.interactionLocked) return;
            popup.inert = false;
            popup.removeAttribute('aria-hidden');
            if (keyboard && popup.ownerDocument.activeElement === this.returnTarget) this.hueEl?.focus();
        });
    }

    private setChannel(channel: 'saturation' | 'brightness', value: number) {
        if (this.interactionLocked || !Number.isFinite(value)) return;
        this[channel] = Math.max(0, Math.min(100, value));
        this.syncUI();
    }

    private handleHueKey = (event: KeyboardEvent) => {
        if (this.interactionLocked || !plainKey(event)) return;
        // Hue follows the physical left-to-right spectrum in both directions.
        const delta = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 :
            event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 :
            event.key === 'PageUp' ? 15 : event.key === 'PageDown' ? -15 : 0;
        if (!delta && event.key !== 'Home' && event.key !== 'End') return;
        event.preventDefault(); event.stopPropagation();
        this.hue = event.key === 'Home' ? 0 : event.key === 'End' ? 360 : Math.max(0, Math.min(360, Math.round(this.hue) + delta));
        this.syncUI();
    };

    private popupKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && plainKey(event)) {
            event.preventDefault(); event.stopPropagation(); this.cancelColor();
        } else if (event.key === 'Tab' && !event.defaultPrevented && this.popupEl) {
            const stops = Array.from(this.popupEl.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex="0"]'))
                .filter(el => el.tabIndex >= 0 && !el.closest('[inert], [hidden]') && el.getClientRects().length > 0);
            if (event.target === (event.shiftKey ? stops[0] : stops[stops.length - 1])) this.cancelColor();
        }
    };

    private triggerKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && plainKey(event) && this.popupEl) {
            event.preventDefault(); event.stopPropagation(); this.cancelColor();
        } else if (event.key === 'Tab' && !event.shiftKey && this.popupEl && !this.popupEl.inert && !event.defaultPrevented) {
            event.preventDefault(); this.hueEl?.focus();
        }
    };

    private handleColorPick = (ev: MouseEvent) => {
        if (this.interactionLocked || ev.button !== 0) return;
        const area = this.colorAreaEl;
        if (!area?.isConnected) return;
        const doc = area.ownerDocument;
        const rect = area.getBoundingClientRect();
        if (![rect.left, rect.top, rect.width, rect.height, ev.clientX, ev.clientY].every(Number.isFinite) || rect.width <= 0 || rect.height <= 0) return;
        const signal = this.dragScope.reset();
        const move = (e: MouseEvent) => {
            if (signal.aborted || this.interactionLocked || this.colorAreaEl !== area || !area.isConnected || !Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
            let x = e.clientX - rect.left;
            let y = e.clientY - rect.top;
            x = Math.max(0, Math.min(x, rect.width));
            y = Math.max(0, Math.min(y, rect.height));

            this.saturation = (x / rect.width) * 100;
            this.brightness = 100 - ((y / rect.height) * 100);

            this.moveSelector(this.saturation, 100 - this.brightness);
            this.updateHex();
        };

        const stop = () => { if (!signal.aborted) this.dragScope.clear(); };
        doc.addEventListener("mousemove", move, { signal });
        doc.addEventListener("mouseup", stop, { signal });
        doc.defaultView?.addEventListener("blur", stop, { signal });
        move(ev);
    };

    private handleHuePick = (ev: MouseEvent) => {
        if (this.interactionLocked || ev.button !== 0) return;
        const area = this.hueEl;
        if (!area?.isConnected) return;
        const doc = area.ownerDocument;
        const rect = area.getBoundingClientRect();
        if (![rect.left, rect.width, ev.clientX].every(Number.isFinite) || rect.width <= 0) return;
        const signal = this.dragScope.reset();
        const move = (e: MouseEvent) => {
            if (signal.aborted || this.interactionLocked || this.hueEl !== area || !area.isConnected || !Number.isFinite(e.clientX)) return;
            let x = e.clientX - rect.left;

            x = Math.max(0, Math.min(x, rect.width));

            const percent = x / rect.width;
            this.hue = percent * 360;

            this.moveHueSelector(percent * 100);
            this.updateHue();
            this.updateHex();
        };

        const stop = () => { if (!signal.aborted) this.dragScope.clear(); };
        doc.addEventListener("mousemove", move, { signal });
        doc.addEventListener("mouseup", stop, { signal });
        doc.defaultView?.addEventListener("blur", stop, { signal });
        move(ev);
    };

    private handleHexInput = (e: Event) => {
        if (this.interactionLocked) return;
        const field = e.target as HTMLInputElement;
        const value = field?.value;
        if (typeof value !== 'string') return;
        if (!this.isValidHex(value)) { field.setAttribute('aria-invalid', 'true'); return; }
        field.removeAttribute('aria-invalid');

        const hsv = this.hexToHsv(value);

        if (!hsv) return;

        this.hue = hsv.h;
        this.saturation = hsv.s;
        this.brightness = hsv.v;

        this.syncUI(false);
    };

    private updateHue() {
        if (this.colorAreaEl)
            this.colorAreaEl.style.background = `hsl(${this.hue},100%,50%)`;
    }

    private updateHex(updateField = true) {
        this.hex = this.hsvToHex(this.hue, this.saturation, this.brightness).toUpperCase();

        if (updateField && this.hexInputEl) {
            this.hexInputEl.value = this.hex;
            this.hexInputEl.querySelector?.('input')?.removeAttribute('aria-invalid');
        }
        if (this.saturationEl) this.saturationEl.value = String(Math.round(this.saturation));
        if (this.brightnessEl) this.brightnessEl.value = String(Math.round(this.brightness));
        this.hueEl?.setAttribute('aria-valuenow', String(Math.round(this.hue)));
    }

    private syncUI(updateField = true) {
        this.moveHueSelector((this.hue / 360) * 100);

        this.moveSelector(this.saturation, 100 - this.brightness);

        this.updateHue();
        this.updateHex(updateField);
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

    private isValidHex(value: string) { return typeof value === 'string' && /^#([0-9A-F]{3}){1,2}$/i.test(value); }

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
        if (!this.isValidHex(hex)) return null;
        hex = hex.replace("#", "");
        if (hex.length === 3) hex = [...hex].map(c => c + c).join('');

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

    private hidePopup(restoreFocus = false) {
        const popup = this.popupEl;
        const target = this.returnTarget;
        const active = popup?.ownerDocument?.activeElement;
        const restore = restoreFocus && !!active && !!popup?.contains(active);
        this.returnTarget = undefined;
        this.expanded = false;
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
        this.saturationEl = undefined;
        this.brightnessEl = undefined;
        if (restore && target?.isConnected && !this.interactionLocked && !target.closest('[inert], [hidden]')) target.focus();
    }

    connectedCallback() {
        this.hostEl.ownerDocument?.addEventListener("click", this.handleDocumentClick, { signal: this.documentScope.reset() });
    }

    private handleDocumentClick = (ev: MouseEvent) => {
        if (!this.popupEl || isEventInside(ev, this.hostEl, this.popupEl)) return;

        this.cancelColor(false);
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

    componentDidRender() { this.syncFormValue(); }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'changed', 'mode', 'value', 'defaultValue', 'valueChange']);

        return (
            <span
                {...withoutId(withoutFormAttributes({ ...attrs, ...withoutInteractionFlags(this.nativeAttrs) }))}
                id={this.nativeAttrs?.id !== this.hostEl.id ? this.nativeAttrs?.id : undefined}
                data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                style={parseStyleString(this.styleValue)}
                class={{
                    clp: true,
                    [`clp--${this.mode}`]: true
                }}>
                <span style={{ "backgroundColor": this.previousHex }} class="preview"
                    {...navigationAction(() => this.expanded ? this.cancelColor() : this.showPopup(true), `${this.actionName('Choose color', 'انتخاب رنگ')}: ${this.previousHex}`, this.interactionLocked)}
                    aria-haspopup="dialog" aria-expanded={String(this.expanded)} aria-controls={this.expanded ? this.popupId() : undefined}
                    onKeyDown={(event: KeyboardEvent) => {
                        this.triggerKey(event);
                        navigationAction(() => this.expanded ? this.cancelColor() : this.showPopup(true), undefined, this.interactionLocked).onKeyDown(event);
                    }}
                    onBlur={(event: FocusEvent) => {
                        const next = event.relatedTarget as Node | null;
                        if (next && this.popupEl && !this.popupEl.contains(next)) this.cancelColor(false);
                    }}
                    onClick={(event: MouseEvent) => { if (!this.interactionLocked) (event.currentTarget as HTMLElement).focus(); this.expanded ? this.cancelColor() : this.showPopup(); }}></span>
                {this.mode != "compact" && <span class="value" {...(this.mode === "full" ? {} : navigationAction(() => void this.copyToClipboard(), `${this.actionName('Copy color', 'کپی رنگ')}: ${this.previousHex}`, this.interactionDisabled))} onClick={() => this.copyToClipboard()}>{this.previousHex}</span>}
                {this.mode == "full" && <span class="copy" {...navigationAction(() => void this.copyToClipboard(), this.actionName('Copy color', 'کپی رنگ'), this.interactionDisabled)} onClick={() => this.copyToClipboard()}>
                    {this.copyClicked ?
                        <eui-icon aria-hidden="true" class="clicked" name='check' type="outline" />
                        :
                        <eui-icon aria-hidden="true" name='square-2-stack-outline' type="outline" />}
                </span>}
            </span>
        );
    }
}