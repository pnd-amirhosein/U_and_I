import { withoutId } from 'packages/core/utils/helpers/accessibility';
import { focusNativeControl, nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { Method, Component, h, State, Element, Listen, Prop, EventEmitter, Event, Watch } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { formatSelectionLabel, toText } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, readInputValue, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionInputOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { deepGet, filterByDisplayField } from '../../../packages/core/utils/helpers/deep'
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
    tag: 'eui-dropdown',
    styleUrl: './dropdown.scss',
    shadow: false,
})
export class EUIDropdown {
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
    /** Selected item; null clears. Set as a DOM property. */
    @Prop() value?: unknown;
    /** Initial uncontrolled selection. */
    @Prop() defaultSelection?: unknown;
    private controlled = false;
    private managedSelection = false;
    @Prop({ attribute: "displayField" }) displayField?: string;
    @Prop() placeholder: string = '';
    @Prop() data: any[] = [];
    @Prop() suggestions: any[] = [];
    @Prop({ attribute: "defaultValue" }) defaultValue: string = ''
    @Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;
    @Prop() compact?: boolean = false

    @Event() itemSelected?: EventEmitter<any>;
    /** User-originated change to the domain value. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<unknown>;

    @State() fetching: boolean = false;
    @State() query: string = '';
    private selectedItem: unknown = null;

    private dropdownClicked = false;
    private isOpen = false;
    private readonly positionScope = new CleanupScope();
    public inputEl?: HTMLElement;
    private dropdownEl: HTMLUListElement | null = null;

    @Watch('defaultValue')
    defaultValueChanged(newValue: string) {
        if (this.managedSelection) return;
        this.query = toText(newValue);
        this.selectedItem = null;
    }

    // make openCloseDropdown an arrow so `this` is preserved
    private openCloseDropdown = (forceClose?: boolean) => {
        if (this.interactionLocked && !forceClose) return;
        if (forceClose) this.isOpen = true;
        if (!this.isOpen) {
            this.suggestions = Array.isArray(this.data) ? this.data : [];
            if (this.suggestions.length) {
                this.renderDropdown();
            }
            this.isOpen = this.dropdownEl !== null;
        } else {
            this.suggestions = []
            this.cleanupDropdown()
            if (this.managedSelection) this.syncSelection(this.selectedItem);
            this.isOpen = false
        }

    }
    private clear(closeOnly = false) {
        if (this.interactionLocked) return;
        const changed = this.selectedItem !== null;
        this.syncSelection(this.controlled ? this.value : null);
        this.suggestions = [];
        if (closeOnly || this.managedSelection) this.cleanupDropdown();
        else this.openCloseDropdown();
        if (changed) this.valueChange?.emit(null);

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
                this.renderDropdown();
            } else {
                this.cleanupDropdown();
            }
        }
    }

    @Watch('displayField')
    protected displayFieldChanged() {
        if (this.managedSelection) this.syncSelection(this.selectedItem);
    }

    @Watch('value')
    protected selectionChanged() {
        if (this.controlled) {
            this.syncSelection(this.value);
            this.suggestions = [];
            this.cleanupDropdown();
        }
    }

    private syncSelection(item: unknown) {
        this.selectedItem = item ?? null;
        this.query = this.selectedItem === null ? '' : this.getSafeDisplay(this.selectedItem);
        const input = this.hostEl.querySelector('eui-input');
        if (input) input.value = this.query;
    }

    private getSafeDisplay(item: unknown): string {
        return formatSelectionLabel(item, this.displayField ? deepGet(item, this.displayField) : []);
    }

    private renderDropdown() {
        if (this.interactionLocked) return;
        if (!this.hostEl.isConnected) return;
        if (!this.dropdownEl) {
            this.dropdownEl = document.createElement('ul');
            this.dropdownEl.className = 'suggestion-list eui-dropdown-suggestions';
            document.body.appendChild(this.dropdownEl);
            // use mousedown so clicks on the list don't blur the input before click
            this.dropdownEl.addEventListener('mousedown', () => {
                this.dropdownClicked = true;
            });
        }

        // Refresh items
        this.dropdownEl.innerHTML = '';
        this.suggestions.forEach(item => {
            const li = document.createElement('li');
            const itemContext = this.getSafeDisplay(item);
            li.textContent = itemContext;
            const icon = document.createElement('eui-icon');
            icon.type = "mini";
            icon.name = "check"
            li.appendChild(icon);
            if (itemContext == this.query) {
                li.classList.add("selected-item")
            }
            li.onclick = () => this.selectItem(item);
            this.dropdownEl!.appendChild(li);
        });

        if (this.suggestions.length === 0) {
            this.cleanupDropdown();
            return;
        }

        this.dropdownEl.style.display = 'block';

        // find the internal input element inside eui-input
        const trigger = this.hostEl.querySelector('eui-input input') as HTMLElement | null;
        if (!trigger) {
            console.warn('eui-dropdown: trigger input not found, cannot position dropdown.');
            this.cleanupDropdown();
            return;
        }
        this.inputEl = trigger;
        this.isOpen = true;

        const popup = this.dropdownEl;
        if (!popup) return;
        positionInputOverlay(this.positionScope, trigger, popup);
    }

    private selectItem(item: unknown) {
        if (this.interactionLocked) return;
        const next = item ?? null;
        const changed = !Object.is(this.selectedItem, next);
        if (!this.controlled) this.syncSelection(next);
        else this.syncSelection(this.value);
        this.itemSelected?.emit(item);
        if (changed) this.valueChange?.emit(next);
        this.suggestions = [];
        this.cleanupDropdown();
    }

    private cleanupDropdown() {
        this.positionScope.clear();
        this.isOpen = false;
        this.dropdownClicked = false;
        if (this.dropdownEl) {
            this.dropdownEl.remove()
            this.dropdownEl = null;
        }
    }

    @Watch('disabled')
    @Watch('readonly')
    @Watch('nativeAttrs')
    protected interactionChanged() {
        if (!this.interactionLocked) return;
        this.cleanupDropdown();
        this.suggestions = [];
        if (this.managedSelection) this.syncSelection(this.selectedItem);
    }

    disconnectedCallback() {
        this.cleanupDropdown();
        this.inputEl = undefined;
    }

    private handleBlur() {
        if (this.dropdownClicked) {
            this.dropdownClicked = false;
            return;
        }
        this.cleanupDropdown();
        if (this.managedSelection) this.syncSelection(this.selectedItem);
    }

    @Listen('click', { target: 'document', capture: true })
    handleOutsideClick(ev: Event) {
        if (isEventInside(ev, this.hostEl, this.dropdownEl)) {
            return;
        }
        this.openCloseDropdown(true);
        if (this.managedSelection) this.syncSelection(this.selectedItem);
    }

    @Listen('clear')
    handleClear() {
        this.clear();
    }

    componentWillLoad() {
        this.controlled = this.value !== undefined;
        this.managedSelection = this.controlled || this.defaultSelection !== undefined;
        if (this.managedSelection) this.syncSelection(this.controlled ? this.value : this.defaultSelection);
        else this.query = toText(this.defaultValue);
    }

    /** Focus the internal text control when enabled. */
    @Method()
    async setFocus(): Promise<void> {
        if (this.interactionDisabled) return;
        focusNativeControl(this.hostEl, this.hostEl.querySelector<HTMLInputElement>('eui-input input'));
    }

    /** Request an empty selection and close the popup. */
    @Method()
    async clearValue(): Promise<void> {
        if (!this.hostEl.isConnected || this.interactionLocked) return;
        this.clear(true);
    }

    /** Open the popup if available; repeated calls leave an open popup unchanged. */
    @Method()
    async open(): Promise<void> {
        if (!this.hostEl.isConnected || this.interactionLocked || this.dropdownEl) return;
        this.openCloseDropdown();
    }

    /** Close the popup and dispose its resources, even when locked. */
    @Method()
    async close(): Promise<void> {
        this.suggestions = [];
        this.cleanupDropdown();
        if (this.managedSelection) this.syncSelection(this.selectedItem);
    }

    render() {

        // Grab all native attributes except props we handle
        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'disabled', 'readonly', 'loading',
            'displayField',
            'placeholder',
            'data',
            'suggestions',
            'defaultValue',
            'noClearButton',
            'itemSelected',
            'value', 'defaultSelection', 'valueChange',
        ]);

        return (
            <div class="dropdown"
                data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                style={parseStyleString(this.styleValue)}
            >
                <eui-input
                    compact={this.compact}
                    value={this.query}
                    placeholder={this.placeholder}
                    onInput={e => this.onInput(e)}
                    onBlur={() => this.handleBlur()}
                    noClearButton={this.noClearButton}
                    {...withoutId(attrs)} {...withoutId(withoutInteractionFlags(this.nativeAttrs))} nativeAttrs={{ id: this.nativeAttrs?.id }} {...internalValueChangeListener}
                    {...{ disabled: this.interactionDisabled, readonly: this.interactionReadonly, loading: this.loading || this.fetching }}
                >
                    <span class="icon-end" slot="icon-end">
                        <eui-icon
                            name="chevron-down"
                            type={this.compact ? "micro" : "mini"}
                            class="menu-opener"
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => this.openCloseDropdown()}
                        ></eui-icon>
                    </span>
                </eui-input>
            </div>
        );
    }
}
