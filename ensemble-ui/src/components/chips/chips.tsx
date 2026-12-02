import { withoutId } from 'packages/core/utils/helpers/accessibility';
import { focusNativeControl, nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { Method, Watch, Component, h, State, Element, Listen, Prop, EventEmitter, Event } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { formatSelectionLabel } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, readInputValue, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionInputOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { deepEqual, deepGet, filterByDisplayField } from '../../../packages/core/utils/helpers/deep'
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';

@Component({
    tag: 'eui-chips',
    styleUrl: './chips.scss',
    shadow: false,
})
export class EUIChips {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    /** Prevent user interaction. */
    @Prop() disabled: boolean = false;
    /** Allow reading without user modification. */
    @Prop() readonly: boolean = false;
    /** Pending work; does not lock editable text/search controls. */
    @Prop() loading: boolean = false;

    private get interactionDisabled() {
        return this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
    }

    private get interactionReadonly() {
        return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
    }

    private get interactionLocked() {
        return this.interactionDisabled || this.interactionReadonly;
    }
    @Prop({ attribute: "displayField" }) displayField?: string;
    @Prop() placeholder: string = '';
    @Prop() data: any[] = [];
    @Prop() suggestions: any[] = [];
    @Prop() value?: unknown[];
    @Prop() defaultValue?: unknown[];
    private controlled = false;

    @Event() itemSelected?: EventEmitter<any>;
    /** User-originated change to the domain value. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<unknown[]>;

    @State() fetching: boolean = false;
    @State() query: string = '';
    @State() selectedChips: unknown[] = []
    @State() typingMode: boolean = false;
    @State() isChipsMenuOpen = false; // why state? cuz it is changing "counter" to "active" mode!


    private chipsClicked = false;
    private isDropdownOpen = false;
    private readonly suggestionsScope = new CleanupScope();
    private readonly menuScope = new CleanupScope();
    public inputEl?: HTMLElement;
    private chipsEl: HTMLUListElement | null = null;
    private chipsMenuEl: HTMLElement | null = null;
    private counterEl?: HTMLSpanElement;

    componentWillLoad() {
        this.controlled = this.value !== undefined;
        this.selectedChips = this.copySelection(this.controlled ? this.value : this.defaultValue);
    }

    private copySelection(value: unknown): unknown[] {
        return Array.isArray(value) ? [...value] : [];
    }

    @Watch('value')
    protected selectionChanged() {
        if (!this.controlled) return;
        this.selectedChips = this.copySelection(this.value);
        this.cleanupChips();
        this.cleanupChipsMenu();
    }

    @Listen('click')
    handleInputClick(event: Event) {
        if (event.target === this.hostEl.querySelector('eui-input input')) {
            this.typingModeEnabled();
        }
    }

    // make openCloseDropDownMenu an arrow so `this` is preserved
    private openCloseDropDownMenu = (forceClose?: boolean) => {
        if (this.interactionLocked && !forceClose) return;
        if (forceClose) this.isDropdownOpen = true;
        if (!this.isDropdownOpen) {
            this.suggestions = Array.isArray(this.data) ? this.data : [];
            if (this.suggestions.length) {
                this.renderChips();
            }
            this.isDropdownOpen = this.chipsEl !== null;
        } else {
            this.suggestions = []
            this.cleanupChips()
            this.isDropdownOpen = false
        }

    }
    private openCloseChipsMenu = (forceClose: boolean = false) => {
        if (this.interactionDisabled && !forceClose) return;
        if (forceClose) this.isChipsMenuOpen = true;
        if (!this.isChipsMenuOpen) {

            this.openCloseDropDownMenu(true);
            this.renderChipsMenu();
            this.isChipsMenuOpen = this.chipsMenuEl !== null;
        } else {
            this.cleanupChipsMenu();
        }

    }

    private clear() {
        if (this.interactionLocked) return;
        this.query = ''
        this.suggestions = [];
        this.openCloseDropDownMenu();

    }

    private async onInput(e: Event) {
        if (this.interactionLocked) return;
        const value = readInputValue(e);
        if (value === undefined) return;
        this.query = value;
        this.suggestions = [];
        this.fetching = true;

        try {
            const field = this.displayField;
            if (field) {
                this.suggestions = filterByDisplayField(this.data, field, this.query);
            } else {
                console.error('Error fetching suggestions: please add display field!');
            }
        } catch (error) {
            console.error('Error fetching suggestions:', error);
            this.suggestions = [];
        } finally {
            this.fetching = false;
            if (this.suggestions.length > 0) {
                this.renderChips();
            } else {
                this.cleanupChips();
            }
        }
    }

    private getSafeDisplay(item: unknown): string {
        return formatSelectionLabel(item, this.displayField ? deepGet(item, this.displayField) : []);
    }

    private renderChips() {
        if (this.interactionLocked) return;
        if (!this.hostEl.isConnected) return;
        if (!this.chipsEl) {
            this.chipsEl = document.createElement('ul');
            this.chipsEl.className = 'suggestion-list eui-chips-suggestions';
            document.body.appendChild(this.chipsEl);
            // use mousedown so clicks on the list don't blur the input before click
            this.chipsEl.addEventListener('mousedown', () => {
                this.chipsClicked = true;
            });
        }

        // Refresh items
        this.chipsEl.innerHTML = '';
        this.suggestions.forEach(item => {
            const li = document.createElement('li');
            const itemContext = this.getSafeDisplay(item);
            li.textContent = itemContext;
            const icon = document.createElement('eui-icon');
            icon.type = "mini";
            icon.name = "check"

            li.appendChild(icon);
            if (this.selectedChips.some(x => deepEqual(x, item))) {
                li.classList.add("selected-item")
            }
            li.onclick = () => this.selectItem(li, item);
            this.chipsEl!.appendChild(li);
        });

        if (this.suggestions.length === 0) {
            this.cleanupChips();
            return;
        }

        this.chipsEl.style.display = 'block';

        // find the internal input element inside eui-input
        const trigger = this.hostEl.querySelector('eui-input input') as HTMLElement | null;
        if (!trigger) {
            console.warn('eui-chips: trigger input not found, cannot position chips.');
            this.cleanupChips();
            return;
        }
        this.inputEl = trigger;
        this.isDropdownOpen = true;

        const popup = this.chipsEl;
        if (!popup) return;
        positionInputOverlay(this.suggestionsScope, trigger, popup);
    }

    private renderChipsMenu = () => {


        if (this.interactionDisabled || !this.hostEl.isConnected || this.selectedChips.length == 0) return;

        if (this.isChipsMenuOpen)
            this.openCloseChipsMenu(true);

        this.isChipsMenuOpen = true;

        if (!this.chipsMenuEl) {
            this.chipsMenuEl = document.createElement('div');
            this.chipsMenuEl.classList.add("chips-menu", "eui-chips-selected-menu");
            document.body.appendChild(this.chipsMenuEl);
        } else {
            this.chipsMenuEl.style.display = "flex"
        }

        this.chipsMenuEl.innerHTML = '';
        this.selectedChips.forEach(chipItem => {
            const contanier = document.createElement("div");
            contanier.classList.add("chip-container");

            const chip = document.createElement("div");
            chip.classList.add("chip");

            const icon = document.createElement('eui-icon');
            icon.type = "mini";
            icon.name = "x-mark"
            icon.addEventListener("click", () => this.deleteChip(chipItem, contanier))
            if (!this.interactionReadonly) chip.appendChild(icon);

            const content = document.createElement("span");
            content.textContent = this.getSafeDisplay(chipItem);

            chip.appendChild(content);

            contanier.appendChild(chip);

            this.chipsMenuEl?.appendChild(contanier);

        })

        const trigger = this.hostEl.querySelector("eui-input input") as HTMLElement | null;

        if (!trigger) {
            this.cleanupChipsMenu();
            return;
        }

        const popup = this.chipsMenuEl;
        if (!popup) return;
        positionInputOverlay(this.menuScope, trigger, popup);
    }

    private selectItem(element: HTMLLIElement, item: unknown) {
        if (this.interactionLocked) return;
        this.query = '';
        const selected = this.selectedChips.some(x => deepEqual(x, item));
        const next = selected ? this.selectedChips.filter(x => !deepEqual(x, item)) : [...this.selectedChips, item];
        if (!this.controlled) {
            this.selectedChips = next;
            if (selected) element.classList.remove('selected-item');
            else element.classList.add('selected-item');
        }
        this.suggestions = [];
        this.valueChange?.emit([...next]);
    }

    private cleanupChips() {
        this.suggestionsScope.clear();
        this.isDropdownOpen = false;
        this.chipsClicked = false;
        if (this.chipsEl) {
            this.chipsEl.remove()
            this.chipsEl = null;
        }
    }

    private cleanupChipsMenu() {
        this.menuScope.clear();
        this.chipsMenuEl?.remove();
        this.chipsMenuEl = null;
        this.isChipsMenuOpen = false;
    }

    @Watch('disabled')
    @Watch('readonly')
    @Watch('nativeAttrs')
    protected interactionChanged() {
        if (!this.interactionLocked) return;
        this.cleanupChips();
        this.suggestions = [];
        this.cleanupChipsMenu();
        this.typingMode = false;
    }

    disconnectedCallback() {
        this.cleanupChips();
        this.cleanupChipsMenu();
        this.inputEl = undefined;
        this.typingMode = false;
    }

    private handleBlur() {
        this.typingMode = false;
        if (this.chipsClicked) {
            this.chipsClicked = false;
            return;
        }
        this.cleanupChips();
    }

    @Listen('click', { target: 'document', capture: true })
    handleOutsideClick(ev: Event) {
        const clickedInsideChips = isEventInside(ev, this.hostEl, this.chipsEl);
        const clickedInsideChipsMenu = isEventInside(ev, this.chipsMenuEl, this.counterEl);

        if (!clickedInsideChips) {
            this.openCloseDropDownMenu(true);
        }

        if (!clickedInsideChipsMenu) {
            this.openCloseChipsMenu(true);
        }
    }

    @Listen('clear')
    handleClear() {
        this.clear();
    }

    typingModeEnabled() {
        if (this.interactionLocked) return;
        this.typingMode = true;

    }

    deleteChip = (chip: unknown, chipElement?: HTMLElement) => {
        if (this.interactionLocked) return;
        const next = this.selectedChips.filter(x => !deepEqual(x, chip));
        const changed = next.length !== this.selectedChips.length;
        if (!this.controlled) this.selectedChips = next;
        if (this.selectedChips.length == 0) {
            this.openCloseChipsMenu(true)
        }
        if (!this.controlled && chipElement) {
            chipElement.style.display = "none"
        }
        if (changed) this.valueChange?.emit([...next]);
    }

    /** Focus the search input when enabled. */
    @Method()
    async setFocus(): Promise<void> {
        if (this.interactionDisabled) return;
        focusNativeControl(this.hostEl, this.hostEl.querySelector<HTMLInputElement>('eui-input input'));
    }

    /** Request an empty selection array, not merely an empty search query. */
    @Method()
    async clearValue(): Promise<void> {
        if (!this.hostEl.isConnected || this.interactionLocked) return;
        const changed = this.selectedChips.length > 0;
        if (!this.controlled) this.selectedChips = [];
        this.query = '';
        const input = this.hostEl.querySelector('eui-input');
        if (input) input.value = '';
        this.closePopups();
        if (changed) this.valueChange?.emit([]);
    }

    /** Open the suggestions list (not the selected-items counter menu). */
    @Method()
    async open(): Promise<void> {
        if (!this.hostEl.isConnected || this.interactionLocked || this.chipsEl) return;
        this.cleanupChipsMenu();
        this.openCloseDropDownMenu();
    }

    /** Close both owned popups without changing the selection. */
    @Method()
    async close(): Promise<void> {
        this.closePopups();
    }

    private closePopups() {
        this.suggestions = [];
        this.cleanupChips();
        this.cleanupChipsMenu();
        this.typingMode = false;
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'disabled', 'readonly', 'loading',
            'displayField',
            'placeholder',
            'data',
            'suggestions',
            'itemSelected',
            'value', 'defaultValue', 'valueChange',
        ]);

        return (
            <div class="chips"
                data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                style={parseStyleString(this.styleValue)}
            >
                <eui-input
                    value={this.query}
                    placeholder={this.typingMode || !this.selectedChips.length ? this.placeholder : ""}
                    onInput={e => this.onInput(e)}
                    onBlur={() => this.handleBlur()}
                    showClear={false}
                    {...withoutId(attrs)} {...withoutId(withoutInteractionFlags(this.nativeAttrs))} nativeAttrs={{ id: this.nativeAttrs?.id }} {...internalValueChangeListener}
                    {...{ disabled: this.interactionDisabled, readonly: this.interactionReadonly, loading: this.loading || this.fetching }}
                >
                    {!this.typingMode && this.selectedChips.length > 0 && (
                        <span class="chips-cover" slot="icon-end">
                            <span class="chips-box">
                                {this.selectedChips.map(chip => (
                                    <span class="chip-container">
                                        <span class="chip">
                                            {!this.interactionLocked && <eui-icon name="x-mark" type='solid' onClick={() => this.deleteChip(chip)} />}
                                            <span>{this.getSafeDisplay(chip)}</span>
                                        </span>
                                    </span>
                                ))}
                            </span>
                        </span>
                    )}
                    <span class="icon-end" slot="icon-end">
                        {this.selectedChips.length > 0 && (
                            <span
                                ref={el => { this.counterEl = el; }}
                                class={classNames("counter", this.isChipsMenuOpen && "active")}
                                onClick={() => this.openCloseChipsMenu()}
                            >{this.selectedChips.length}</span>
                        )}
                        <eui-icon
                            name="chevron-down"
                            type="mini"
                            class="menu-opener"
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => this.openCloseDropDownMenu()}
                        ></eui-icon>
                    </span>
                </eui-input>
            </div>
        );
    }
}
