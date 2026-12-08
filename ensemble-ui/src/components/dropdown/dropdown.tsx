import { TextComposition } from 'packages/core/utils/helpers/textEditing';
import { selectionOptions, selectionLabel, searchOptions } from 'packages/core/utils/helpers/selectionData';
import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { SelectionNavigation, selectionAttributes, selectionStatus, withoutSelectionAttributes, type SelectionAttributes } from 'packages/core/utils/helpers/selectionNavigation';
import { accessibilityLabel, withoutId } from 'packages/core/utils/helpers/accessibility';
import { focusNativeControl, nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { AttachInternals, Method, Component, h, State, Element, Listen, Prop, EventEmitter, Event, Watch } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { toText } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, readInputValue, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionInputOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/** Selects an item from a supplied collection using an editor and popup list. */
@Component({
    tag: 'eui-dropdown',
    styleUrl: './dropdown.scss',
    shadow: false,
    formAssociated: true,
})
export class EUIDropdown {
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
    private formInitialQuery = "";

    @Watch('name')
    @Watch('form')
    @Watch('required')
    @Watch('nativeAttrs')
    @Watch('disabled')
    @Watch('readonly')
    private syncFormValue() {
        syncCompoundForm(this.formInternals, this.hostEl, this.nativeAttrs, this.selectedItem,
            this.required || nativeFlag(this.nativeAttrs, 'required'), this.interactionDisabled,
            this.interactionReadonly, false, this.hostEl.querySelector?.<HTMLElement>('eui-input input'), this.name, this.form);
    }

    formDisabledCallback(disabled: boolean) {
        this.formDisabled = disabled;
        if (disabled) this.interactionChanged();
        this.syncFormValue();
    }

    formResetCallback() {
        if (!this.formReady) return;
        this.syncSelection(this.controlled ? this.value : this.formInitial);
        if (!this.controlled && !this.managedSelection && this.formInitial == null) {
            this.query = this.formInitialQuery;
            const input = this.hostEl.querySelector("eui-input");
            if (input) input.value = this.query;
        }
        this.suggestions = [];
        this.cleanupDropdown();
        this.syncFormValue();
    }


    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Prevent user interaction. */
    @Prop() disabled: boolean = false;
    /** Allow reading without user modification. */
    @Prop() readonly: boolean = false;
    /** Pending work; does not lock editable text/search controls. */
    @Prop() loading: boolean = false;

    private get interactionDisabled() {
        return this.formDisabled || this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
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
    /** Property path used to derive the display label from an item object. */
    @Prop({ attribute: "displayField" }) displayField?: string;
    /** Hint displayed when the text editor is empty; not a replacement for an accessible label. */
    @Prop() placeholder: string = '';
    /** Collection of selectable items used for filtering and selection. */
    @Prop() data: any[] = [];
    /** Current filtered suggestion collection, maintained by the component during interaction. */
    @Prop() suggestions: any[] = [];
    /** Legacy initial or updated display text, ignored in managed selection mode; use defaultSelection for an initial domain item. */
    @Prop({ attribute: "defaultValue" }) defaultValue: string = ''
    /** Hides the editor’s clear action without changing its accepted value. */
    @Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;
    /** Uses the compact visual layout. */
    @Prop() compact?: boolean = false

    /** Legacy selection notification carrying the selected item; emitted before valueChange on selection. Prefer valueChange for model synchronization. */
    @Event() itemSelected?: EventEmitter<any>;
    /** Canonical selection notification carrying the proposed selected item or null on clear, when the domain value differs. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<unknown>;

    @State() fetching: boolean = false;
    @State() query: string = '';
    private selectedItem: unknown = null;

    @State() private combobox: SelectionAttributes = { role: 'combobox', 'aria-autocomplete': 'list', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' };
    @State() private resultCount: number | null = null;
    private readonly navigation = new SelectionNavigation(attrs => { this.combobox = attrs; });

    @Listen('keydown')
    handleSelectionKey(event: KeyboardEvent) {
        if (this.interactionLocked || this.searchComposition.drafting || event.target !== this.hostEl.querySelector('eui-input input')) return;
        this.navigation.key(event, () => { this.openCloseDropdown(); }, () => { void this.close(); });
    }

    private dropdownClicked = false;
    private isOpen = false;
    private readonly positionScope = new CleanupScope();
    public inputEl?: HTMLElement;
    private dropdownEl: HTMLUListElement | null = null;

    @Watch('defaultValue')
    defaultValueChanged(newValue: string) {
        if (this.managedSelection) return;
        this.optionsChanged();
        this.query = toText(newValue);
        this.selectedItem = null;
        this.syncFormValue();
    }

    // make openCloseDropdown an arrow so `this` is preserved
    private openCloseDropdown = (forceClose?: boolean) => {
        if ((this.interactionLocked || this.searchComposition.drafting) && !forceClose) return;
        if (forceClose) this.isOpen = true;
        if (!this.isOpen) {
            this.suggestions = selectionOptions(this.data);
            if (this.suggestions.length) {
                this.renderDropdown();
            } else { this.navigation.clear(); this.resultCount = 0; }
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

    private readonly searchComposition = new TextComposition();

    private startSearchComposition() {
        if (this.interactionLocked || !this.hostEl.isConnected) return;
        this.cleanupDropdown();
        this.suggestions = [];
        this.searchComposition.start(this.query);
    }

    private restoreSearchEditor(event: Event) {
        const target = event.target as HTMLInputElement | null;
        const editor = this.hostEl.querySelector('eui-input');
        if (editor) editor.value = this.query;
        if (target && typeof target.value === 'string') target.value = this.query;
    }

    private finishSearchComposition(event: Event) {
        if (!this.searchComposition.pending) return;
        const value = readInputValue(event);
        if (value === undefined) { this.searchComposition.clear(); return; }
        if (this.interactionLocked || !this.hostEl.isConnected) this.searchComposition.cancel();
        if (this.searchComposition.finish(value)) void this.applyQuery(value);
        else this.restoreSearchEditor(event);
    }

    @Listen('focusin')
    protected searchFocusChanged(event: FocusEvent) {
        if (event.target === this.hostEl.querySelector('eui-input input') && !this.searchComposition.drafting) this.searchComposition.clear();
    }

    private async onInput(e: Event) {
        if (this.interactionLocked || !this.hostEl.isConnected) return;
        const value = readInputValue(e);
        if (value === undefined) return;
        const composing = (e as InputEvent).isComposing === true;
        if (composing && !this.searchComposition.pending) this.startSearchComposition();
        const action = this.searchComposition.input(value, composing, this.query);
        if (action === 'draft') return;
        if (action === 'ignore') { this.restoreSearchEditor(e); return; }
        await this.applyQuery(value);
    }

    private async applyQuery(value: string) {
        if (this.interactionLocked || !this.hostEl.isConnected) return;
        this.query = value;
        this.suggestions = searchOptions(this.data, this.displayField, this.query);
        if (this.suggestions.length) this.renderDropdown();
        else { this.cleanupDropdown(); this.resultCount = 0; }
    }

    @Watch('data')
    protected optionsChanged() {
        this.cleanupDropdown();
        this.suggestions = [];
    }

    @Watch('displayField')
    protected displayFieldChanged() {
        this.optionsChanged();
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
        this.syncFormValue();
        this.query = this.selectedItem === null ? '' : this.getSafeDisplay(this.selectedItem);
        const input = this.hostEl.querySelector('eui-input');
        if (input) input.value = this.query;
    }

    private getSafeDisplay(item: unknown): string {
        return selectionLabel(item, this.displayField);
    }

    private renderDropdown() {
        if (this.interactionLocked) return;
        if (!this.hostEl.isConnected) return;
        if (!this.dropdownEl) {
            this.dropdownEl = document.createElement('ul');
            this.dropdownEl.className = 'suggestion-list eui-dropdown-suggestions';
            document.body.appendChild(this.dropdownEl);
            // use mousedown so clicks on the list don't blur the input before click
            this.dropdownEl.addEventListener('mousedown', event => {
                if ((event.target as Element | null)?.closest('li')) { event.preventDefault(); return; }
                this.dropdownClicked = true;
            });
        }

        // Refresh items
        this.dropdownEl.innerHTML = '';
        const fragment = document.createDocumentFragment();
        const options: HTMLLIElement[] = [];
        const selectedIndex = this.suggestions.findIndex(item => this.selectedItem !== null && Object.is(this.selectedItem, item));
        this.suggestions.forEach((item, index) => {
            const li = document.createElement('li');
            const itemContext = this.getSafeDisplay(item);
            li.textContent = itemContext;
            const icon = document.createElement('eui-icon');
            icon.type = "mini";
            icon.name = "check"
            icon.setAttribute('aria-hidden', 'true');
            li.appendChild(icon);
            const selected = index === selectedIndex;
            li.setAttribute('aria-selected', String(selected));
            if (selected) {
                li.classList.add("selected-item")
            }
            li.onclick = () => { if (this.dropdownEl?.contains(li)) this.selectItem(item); };
            fragment.appendChild(li);
            options.push(li);
        });

        this.dropdownEl.appendChild(fragment);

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
        this.navigation.attach(this.hostEl, trigger, this.dropdownEl, options);
        this.resultCount = options.length;
        this.isOpen = true;

        const popup = this.dropdownEl;
        if (!popup) return;
        positionInputOverlay(this.positionScope, trigger, popup);
    }

    private selectItem(item: unknown) {
        if (this.interactionLocked || !this.hostEl.isConnected || this.searchComposition.drafting) return;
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
        this.searchComposition.cancel();
        this.navigation.clear();
        this.resultCount = null;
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
        this.searchComposition.clear();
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

    @Listen('focusin', { target: 'document' })
    handleOutsideFocus(event: FocusEvent) {
        if ((this.dropdownEl) && !isEventInside(event, this.hostEl, this.dropdownEl)) void this.close();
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
        this.formInitial = this.selectedItem;
        this.formReady = true;
        this.formInitialQuery = this.query;
        this.syncFormValue();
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

    componentDidRender() { this.syncFormValue(); }

    render() {

        // Grab all native attributes except props we handle
        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'disabled', 'readonly', 'loading', ...selectionAttributes,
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
                    data-eui-form-editor="true"
                    data-eui-search-editor="true"
                    compact={this.compact}
                    value={this.query}
                    placeholder={this.placeholder}
                    onInput={e => this.onInput(e)}
                    onCompositionstart={e => { if (e.target === this.hostEl.querySelector('eui-input input')) this.startSearchComposition(); }}
                    onCompositionend={e => { if (e.target === this.hostEl.querySelector('eui-input input')) this.finishSearchComposition(e); }}
                    {...{ onBeforeinput: (e: InputEvent) => this.searchComposition.beforeInput(e) }}
                    onBlur={() => this.handleBlur()}
                    noClearButton={this.noClearButton}
                    {...withoutId(withoutFormAttributes(attrs))} {...withoutId(withoutSelectionAttributes(withoutFormAttributes(withoutInteractionFlags(this.nativeAttrs))))} nativeAttrs={{ id: this.nativeAttrs?.id, ...this.combobox }} {...internalValueChangeListener}
                    {...{ disabled: this.interactionDisabled, readonly: this.interactionReadonly, loading: this.loading || this.fetching }}
                >
                    <span class="icon-end" slot="icon-end">
                        <eui-icon
                            name="chevron-down"
                            type={this.compact ? "micro" : "mini"}
                            class="menu-opener"
                            role="button"
                            tabindex={-1}
                            aria-label={accessibilityLabel(this.hostEl, 'toggleOptions')}
                            aria-expanded={this.combobox['aria-expanded']}
                            aria-controls={this.combobox['aria-controls']}
                            aria-disabled={this.interactionLocked ? 'true' : undefined}
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => { if (!this.interactionLocked) { void this.setFocus(); this.openCloseDropdown(); } }}
                        ></eui-icon>
                    </span>
                </eui-input>
                <span class="selection-status" role="status" aria-live="polite" aria-atomic="true">{selectionStatus(this.hostEl, this.loading || this.fetching, this.resultCount)}</span>
            </div>
        );
    }
}
