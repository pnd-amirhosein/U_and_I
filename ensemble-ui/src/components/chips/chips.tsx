import { Component, h, State, Element, Listen, Prop, EventEmitter, Event } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { formatSelectionLabel } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside } from 'packages/core/utils/helpers/events';
import { computePosition, autoUpdate, offset, flip, shift } from '@floating-ui/dom';
import { deepEqual, deepGet } from '../../../packages/core/utils/helpers/deep'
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
    @Prop({ attribute: "displayField" }) displayField?: string;
    @Prop() placeholder: string = '';
    @Prop() data: any[] = [];
    @Prop() suggestions: any[] = [];

    @Event() itemSelected?: EventEmitter<any>;

    @State() loading: boolean = false;
    @State() value: string = '';
    @State() selectedChips: any[] = []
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

    @Listen('click')
    handleInputClick(event: Event) {
        if (event.target === this.hostEl.querySelector('eui-input input')) {
            this.typingModeEnabled();
        }
    }

    // make openCloseDropDownMenu an arrow so `this` is preserved
    private openCloseDropDownMenu = (forceClose?: boolean) => {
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
        this.value = ''
        this.suggestions = [];
        this.openCloseDropDownMenu();

    }

    private async onInput(e: InputEvent) {
        this.value = (e.target as HTMLInputElement).value;
        this.suggestions = [];
        this.loading = true;

        try {
            if (this.displayField) {
                const q = this.value.toLowerCase();
                const candidates = Array.isArray(this.data) ? this.data : [];
                this.suggestions = candidates.filter(item => {
                    const values = deepGet(item, this.displayField!);
                    if (Array.isArray(values)) {
                        return values.some(v => String(v).toLowerCase().includes(q));
                    }
                    if (values !== undefined && values !== null) {
                        return String(values).toLowerCase().includes(q);
                    }
                    return false;
                });
            } else {
                console.error('Error fetching suggestions: please add display field!');
            }
        } catch (error) {
            console.error('Error fetching suggestions:', error);
            this.suggestions = [];
        } finally {
            this.loading = false;
            if (this.suggestions.length > 0) {
                this.renderChips();
            } else {
                this.cleanupChips();
            }
        }
    }

    private getSafeDisplay(item: any): string {
        return formatSelectionLabel(item, this.displayField ? deepGet(item, this.displayField) : []);
    }

    private renderChips() {
        if (!this.hostEl.isConnected) return;
        if (!this.chipsEl) {
            this.chipsEl = document.createElement('ul');
            this.chipsEl.className = 'suggestion-list';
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

        // start floating-ui auto update
        const popup = this.chipsEl;
        if (!popup) return;
        const signal = this.suggestionsScope.reset();
        this.suggestionsScope.add(autoUpdate(trigger, popup, async () => {
            if (signal.aborted) return;
            const { x, y } = await computePosition(trigger, popup, {
                placement: 'bottom-start',
                middleware: [offset(6), flip(), shift({ padding: 8 })],
            });
            if (signal.aborted) return;

            Object.assign(popup.style, {
                position: 'absolute',
                left: `${x}px`,
                top: `${y}px`,
                width: `${trigger.offsetWidth}px`,
                zIndex: '9999',
                visibility: 'visible',
                opacity: '1',
            });
        }), signal);
    }

    private renderChipsMenu = () => {


        if (!this.hostEl.isConnected || this.selectedChips.length == 0) return;

        if (this.isChipsMenuOpen)
            this.openCloseChipsMenu(true);

        this.isChipsMenuOpen = true;

        if (!this.chipsMenuEl) {
            this.chipsMenuEl = document.createElement('div');
            this.chipsMenuEl.classList.add("chips-menu");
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
            chip.appendChild(icon);

            const content = document.createElement("span");
            content.textContent = this.getSafeDisplay(chipItem);

            chip.appendChild(icon);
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
        const signal = this.menuScope.reset();
        this.menuScope.add(autoUpdate(trigger, popup, async () => {
            if (signal.aborted) return;
            const { x, y } = await computePosition(trigger, popup, {
                placement: 'bottom-start',
                middleware: [offset(6), flip(), shift({ padding: 8 })],
            });
            if (signal.aborted) return;

            Object.assign(popup.style, {
                position: 'absolute',
                left: `${x}px`,
                top: `${y}px`,
                width: `${trigger.offsetWidth}px`,
                zIndex: '9999',
                visibility: 'visible',
                opacity: '1',
            });
        }), signal);
    }

    private selectItem(element: HTMLLIElement, item: any) {
        // this.value = this.getSafeDisplay(item);
        // this.itemSelected?.emit(item);
        this.value = "";
        if (!this.selectedChips.some(x => deepEqual(x, item))) {

            this.selectedChips = [...this.selectedChips, item];
            element.classList.add("selected-item");
        }
        else {
            element.classList.remove("selected-item");
            this.selectedChips = this.selectedChips.filter(x => !deepEqual(x, item))
        }

        this.suggestions = [];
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
        this.typingMode = true;

    }

    deleteChip = (chip: any, chipElement?: HTMLElement) => {
        this.selectedChips = this.selectedChips.filter(x => !deepEqual(x, chip));
        if (this.selectedChips.length == 0) {
            this.openCloseChipsMenu(true)
        }
        if (chipElement) {
            chipElement.style.display = "none"
        }
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'displayField',
            'placeholder',
            'data',
            'suggestions',
            'itemSelected',
        ]);

        return (
            <div class="chips"
                style={parseStyleString(this.styleValue)}
            >
                <span class="chips-cover">
                    <div class="chips-box">
                        {!this.typingMode && this.selectedChips.map(chip =>
                        (
                            <div class="chip-container">
                                <div class={"chip"}>
                                    <eui-icon name="x-mark" type='solid' onClick={() => this.deleteChip(chip)} />
                                    <span>{this.getSafeDisplay(chip)}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                    {this.selectedChips.length > 0 &&
                        <span
                            ref={el => { this.counterEl = el; }}
                            class={classNames("counter", this.isChipsMenuOpen && "active")}
                            onClick={() => this.openCloseChipsMenu()}
                        >{this.selectedChips.length}</span>}
                </span>
                <eui-input
                    value={this.value}
                    placeholder={this.placeholder}
                    onInput={(e: any) => this.onInput(e)}
                    onBlur={() => this.handleBlur()}
                    showClear={false}
                    {...attrs} {...this.nativeAttrs}
                >
                    <span class="icon-end" slot="icon-end">
                        {this.loading && (
                            <eui-icon
                                name="third-spinner"
                                type="mini"
                                class="rotate"
                            ></eui-icon>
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
