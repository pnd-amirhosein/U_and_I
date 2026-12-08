import { TextComposition } from 'packages/core/utils/helpers/textEditing';
import { selectionOptions, selectionLabel, searchOptions, selectionMembership } from 'packages/core/utils/helpers/selectionData';
import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { SelectionNavigation, selectionAttributes, selectionStatus, withoutSelectionAttributes, type SelectionAttributes } from 'packages/core/utils/helpers/selectionNavigation';
import { accessibleId, accessibilityLabel, iconAction, withoutId } from 'packages/core/utils/helpers/accessibility';
import { focusNativeControl, nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { AttachInternals, Method, Watch, Component, h, State, Element, Listen, Prop, EventEmitter, Event } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, readInputValue, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionInputOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { deepEqual } from '../../../packages/core/utils/helpers/deep'
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';

/** Edits a collection of selected items with optional suggestions. */
@Component({
    tag: 'eui-chips',
    styleUrl: './chips.scss',
    shadow: false,
    formAssociated: true,
})
export class EUIChips {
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
        syncCompoundForm(this.formInternals, this.hostEl, this.nativeAttrs, this.selectedChips,
            this.required || nativeFlag(this.nativeAttrs, 'required'), this.interactionDisabled,
            this.interactionReadonly, true, this.hostEl.querySelector?.<HTMLElement>('eui-input input'), this.name, this.form);
    }

    formDisabledCallback(disabled: boolean) {
        this.formDisabled = disabled;
        if (disabled) this.interactionChanged();
        this.syncFormValue();
    }

    formResetCallback() {
        if (!this.formReady) return;
        this.selectedChips = this.copySelection(this.controlled ? this.value : this.formInitial);
        this.query = "";
        const input = this.hostEl.querySelector("eui-input");
        if (input) input.value = "";
        this.closePopups();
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
    /** Property path used to derive the display label from an item object. */
    @Prop({ attribute: "displayField" }) displayField?: string;
    /** Hint displayed when the text editor is empty; not a replacement for an accessible label. */
    @Prop() placeholder: string = '';
    /** Available options used to populate and filter the suggestion menu. */
    @Prop() data: any[] = [];
    /** Current suggestion collection, managed and replaced by the component while interacting. */
    @Prop() suggestions: any[] = [];
    /** Accepted selected-item array. Providing it at initialization selects controlled ownership; use a replacement array for updates. */
    @Prop() value?: unknown[];
    /** Initial selected items in uncontrolled mode; subsequent changes are not a reset. */
    @Prop() defaultValue?: unknown[];
    private controlled = false;

    /** Legacy declaration retained for compatibility; the current Chips implementation does not emit it. Subscribe to valueChange for selection changes. */
    @Event() itemSelected?: EventEmitter<any>;
    /** Canonical notification carrying a replacement array of selected items on toggle, effective removal or clear; not the search query. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<unknown[]>;

    @State() fetching: boolean = false;
    @State() query: string = '';
    @State() selectedChips: unknown[] = []
    @State() typingMode: boolean = false;
    @State() isChipsMenuOpen = false; // why state? cuz it is changing "counter" to "active" mode!


    @State() private combobox: SelectionAttributes = { role: 'combobox', 'aria-autocomplete': 'list', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' };
    @State() private resultCount: number | null = null;
    private readonly navigation = new SelectionNavigation(attrs => { this.combobox = attrs; });

    @Listen('keydown')
    handleSelectionKey(event: KeyboardEvent) {
        if (this.interactionLocked || this.searchComposition.drafting || event.target !== this.hostEl.querySelector('eui-input input')) return;
        this.navigation.key(event, () => { this.openCloseDropDownMenu(); }, () => { void this.close(); });
    }

    private chipsClicked = false;
    private isDropdownOpen = false;
    private readonly suggestionsScope = new CleanupScope();
    private readonly menuScope = new CleanupScope();
    public inputEl?: HTMLElement;
    private chipsEl: HTMLUListElement | null = null;
    private chipsMenuEl: HTMLElement | null = null;
    private counterEl?: HTMLSpanElement;
    private suggestionRows: { item: unknown; row: HTMLLIElement }[] = [];
    private selectedMenuRows: { item: unknown; row: HTMLElement }[] = [];

    componentWillLoad() {
        this.controlled = this.value !== undefined;
        this.selectedChips = this.copySelection(this.controlled ? this.value : this.defaultValue);
        this.formInitial = [...this.selectedChips];
        this.formReady = true;
        this.syncFormValue();
    }

    private copySelection(value: unknown): unknown[] {
        return Array.isArray(value) ? [...value] : [];
    }

    @Watch('data')
    @Watch('displayField')
    protected optionsChanged() {
        this.cleanupChips();
        this.suggestions = [];
        this.cleanupChipsMenu(true);
    }

    @Watch('value')
    protected selectionChanged() {
        if (!this.controlled) return;
        this.selectedChips = this.copySelection(this.value);
        this.syncFormValue();
        this.cleanupChips();
        this.cleanupChipsMenu(true);
    }

    @Listen('click')
    handleInputClick(event: Event) {
        if (event.target === this.hostEl.querySelector('eui-input input')) {
            this.typingModeEnabled();
        }
    }

    // make openCloseDropDownMenu an arrow so `this` is preserved
    private openCloseDropDownMenu = (forceClose?: boolean) => {
        if ((this.interactionLocked || this.searchComposition.drafting) && !forceClose) return;
        if (forceClose) this.isDropdownOpen = true;
        if (!this.isDropdownOpen) {
            this.cleanupChipsMenu();
            this.suggestions = selectionOptions(this.data);
            if (this.suggestions.length) {
                this.renderChips();
            } else { this.navigation.clear(); this.resultCount = 0; }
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

    private readonly searchComposition = new TextComposition();

    private startSearchComposition() {
        if (this.interactionLocked || !this.hostEl.isConnected) return;
        this.cleanupChips();
        this.suggestions = [];
        this.searchComposition.start(this.query);
        this.typingMode = true;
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
        this.typingMode = true;
        this.query = value;
        this.suggestions = searchOptions(this.data, this.displayField, this.query);
        if (this.suggestions.length) this.renderChips();
        else { this.cleanupChips(); this.resultCount = 0; }
    }

    private getSafeDisplay(item: unknown): string {
        return selectionLabel(item, this.displayField);
    }

    private renderChips() {
        if (this.interactionLocked) return;
        if (!this.hostEl.isConnected) return;
        if (!this.chipsEl) {
            this.chipsEl = document.createElement('ul');
            this.chipsEl.className = 'suggestion-list eui-chips-suggestions';
            document.body.appendChild(this.chipsEl);
            // use mousedown so clicks on the list don't blur the input before click
            this.chipsEl.addEventListener('mousedown', event => {
                if ((event.target as Element | null)?.closest('li')) { event.preventDefault(); return; }
                this.chipsClicked = true;
            });
        }

        // Refresh items
        this.chipsEl.innerHTML = '';
        const fragment = document.createDocumentFragment();
        this.suggestionRows = [];
        const options: HTMLLIElement[] = [];
        const isSelected = selectionMembership(this.selectedChips);
        this.suggestions.forEach(item => {
            const li = document.createElement('li');
            const itemContext = this.getSafeDisplay(item);
            li.textContent = itemContext;
            const icon = document.createElement('eui-icon');
            icon.type = "mini";
            icon.name = "check"
            icon.setAttribute('aria-hidden', 'true');

            li.appendChild(icon);
            const selected = isSelected(item);
            li.setAttribute('aria-selected', String(selected));
            if (selected) {
                li.classList.add("selected-item")
            }
            li.onclick = () => { if (this.chipsEl?.contains(li)) this.selectItem(li, item); };
            fragment.appendChild(li);
            options.push(li);
            this.suggestionRows.push({ item, row: li });
        });

        this.chipsEl.appendChild(fragment);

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
        this.navigation.attach(this.hostEl, trigger, this.chipsEl, options, true);
        this.resultCount = options.length;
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
            this.chipsMenuEl.id = accessibleId(this.hostEl, 'selected-items');
            this.chipsMenuEl.setAttribute('role', 'group');
            this.chipsMenuEl.setAttribute('aria-label', accessibilityLabel(this.hostEl, 'selectedItems'));
            this.chipsMenuEl.tabIndex = -1;
            this.chipsMenuEl.addEventListener('keydown', event => this.handleSelectedMenuKey(event));
            this.chipsMenuEl.addEventListener('focusout', event => {
                const next = event.relatedTarget as Node | null;
                if (!this.chipsMenuEl || (next && (this.chipsMenuEl.contains(next) || next === this.counterEl))) return;
                this.cleanupChipsMenu();
            });
            document.body.appendChild(this.chipsMenuEl);
        } else {
            this.chipsMenuEl.style.display = "flex"
        }

        this.chipsMenuEl.innerHTML = '';
        this.selectedMenuRows = [];
        this.selectedChips.forEach(chipItem => {
            const contanier = document.createElement("div");
            contanier.classList.add("chip-container");

            const chip = document.createElement("div");
            chip.classList.add("chip");

            const icon = document.createElement('eui-icon');
            icon.type = "solid";
            icon.name = "x-mark"
            const remove = () => { if (this.chipsMenuEl?.contains(contanier) && !contanier.hidden) this.deleteChip(chipItem, contanier); };
            if (!this.interactionReadonly) {
                icon.setAttribute('role', 'button');
                icon.setAttribute('aria-label', `${accessibilityLabel(this.hostEl, 'remove')} ${this.getSafeDisplay(chipItem)}`);
                icon.tabIndex = 0;
                icon.addEventListener('click', remove);
                const action = iconAction('', remove);
                icon.addEventListener('keydown', action.onKeyDown as (event: KeyboardEvent) => void);
                chip.appendChild(icon);
            }

            const content = document.createElement("span");
            content.textContent = this.getSafeDisplay(chipItem);

            chip.appendChild(content);

            contanier.appendChild(chip);

            this.chipsMenuEl?.appendChild(contanier);
            this.selectedMenuRows.push({ item: chipItem, row: contanier });

        })

        const trigger = this.hostEl.querySelector("eui-input input") as HTMLElement | null;

        if (!trigger) {
            this.cleanupChipsMenu();
            return;
        }

        const popup = this.chipsMenuEl;
        if (!popup) return;
        const focusedOnOpen = popup.ownerDocument?.activeElement;
        positionInputOverlay(this.menuScope, trigger, popup, () => {
            // A late measurement must not steal focus from another control.
            if (this.chipsMenuEl === popup && popup.ownerDocument.activeElement === focusedOnOpen)
                (this.menuActions()[0] ?? popup).focus();
        });
    }

    private menuActions(): HTMLElement[] {
        return Array.from(this.chipsMenuEl?.querySelectorAll<HTMLElement>('.chip-container:not([hidden]) eui-icon[role="button"]') ?? []);
    }

    private handleSelectedMenuKey(event: KeyboardEvent) {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.cleanupChipsMenu(true);
        } else if (event.key === 'Tab') {
            const actions = this.menuActions();
            const boundary = event.shiftKey ? actions[0] : actions[actions.length - 1];
            // Return to the trigger before the default Tab step, so the body
            // portal does not create a second, unrelated tab sequence.
            if (!actions.length || event.target === boundary) this.cleanupChipsMenu(true);
        }
    }

    private selectItem(element: HTMLLIElement, item: unknown) {
        if (this.interactionLocked || !this.hostEl.isConnected || this.searchComposition.drafting || item == null) return;
        this.query = '';
        const editor = this.hostEl.querySelector('eui-input');
        if (editor) editor.value = '';
        const selected = this.selectedChips.some(x => deepEqual(x, item));
        const next = selected ? this.selectedChips.filter(x => !deepEqual(x, item)) : [...this.selectedChips, item];
        if (!this.controlled) {
            this.selectedChips = next;
            const rows = this.suggestionRows.filter(entry => deepEqual(entry.item, item)).map(entry => entry.row);
            for (const row of rows.length ? rows : [element]) {
                if (selected) row.classList.remove('selected-item');
                else row.classList.add('selected-item');
                row.setAttribute('aria-selected', String(!selected));
            }
        }
        this.suggestions = [];
        this.syncFormValue();
        this.valueChange?.emit([...next]);
    }

    private cleanupChips() {
        this.searchComposition.cancel();
        this.navigation.clear();
        this.suggestionRows = [];
        this.resultCount = null;
        this.suggestionsScope.clear();
        this.isDropdownOpen = false;
        this.chipsClicked = false;
        if (this.chipsEl) {
            this.chipsEl.remove()
            this.chipsEl = null;
        }
    }

    private cleanupChipsMenu(restoreFocus = false) {
        const popup = this.chipsMenuEl;
        const focused = popup?.ownerDocument?.activeElement;
        const restore = restoreFocus && !!focused && popup!.contains(focused);
        this.menuScope.clear();
        this.chipsMenuEl = null;
        this.selectedMenuRows = [];
        this.isChipsMenuOpen = false;
        popup?.remove();
        if (restore && !this.interactionDisabled) {
            if (this.selectedChips.length && this.counterEl?.isConnected) this.counterEl.focus();
            else void this.setFocus();
        }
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
        this.searchComposition.clear();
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

    @Listen('focusin', { target: 'document' })
    handleOutsideFocus(event: FocusEvent) {
        if ((this.chipsEl || this.chipsMenuEl) && !isEventInside(event, this.hostEl, this.chipsEl, this.chipsMenuEl)) void this.close();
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
        if (this.interactionLocked || !this.hostEl.isConnected) return;
        const next = this.selectedChips.filter(x => !deepEqual(x, chip));
        const changed = next.length !== this.selectedChips.length;
        if (!this.controlled) this.selectedChips = next;
        if (!this.controlled && chipElement && changed) {
            const rows = this.selectedMenuRows.filter(entry => deepEqual(entry.item, chip));
            const removed = rows.length ? rows.map(entry => entry.row) : [chipElement];
            const active = chipElement.ownerDocument?.activeElement;
            const actions = this.menuActions();
            const index = actions.findIndex(action => action === active);
            if (!this.selectedChips.length) this.cleanupChipsMenu(true);
            else {
                if (index >= 0) {
                    const remaining = actions.filter(action => !removed.some(row => row.contains(action)));
                    const nextAction = remaining[Math.min(index, remaining.length - 1)];
                    if (nextAction) nextAction.focus();
                    else this.cleanupChipsMenu(true);
                }
                for (const row of removed) {
                    row.hidden = true;
                    row.style.display = 'none';
                }
            }
        }
        if (this.selectedChips.length === 0) this.cleanupChipsMenu(true);
        this.syncFormValue();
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
        this.syncFormValue();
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
        this.cleanupChipsMenu(true);
        this.typingMode = false;
    }

    componentDidRender() { this.syncFormValue(); }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'disabled', 'readonly', 'loading', ...selectionAttributes,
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
                    data-eui-form-editor="true"
                    data-eui-search-editor="true"
                    value={this.query}
                    placeholder={this.typingMode || !this.selectedChips.length ? this.placeholder : ""}
                    onInput={e => this.onInput(e)}
                    onCompositionstart={e => { if (e.target === this.hostEl.querySelector('eui-input input')) this.startSearchComposition(); }}
                    onCompositionend={e => { if (e.target === this.hostEl.querySelector('eui-input input')) this.finishSearchComposition(e); }}
                    {...{ onBeforeinput: (e: InputEvent) => this.searchComposition.beforeInput(e) }}
                    onBlur={() => this.handleBlur()}
                    showClear={false}
                    {...withoutId(withoutFormAttributes(attrs))} {...withoutId(withoutSelectionAttributes(withoutFormAttributes(withoutInteractionFlags(this.nativeAttrs))))} nativeAttrs={{ id: this.nativeAttrs?.id, ...this.combobox }} {...internalValueChangeListener}
                    {...{ disabled: this.interactionDisabled, readonly: this.interactionReadonly, loading: this.loading || this.fetching }}
                >
                    {!this.typingMode && this.selectedChips.length > 0 && (
                        <span class="chips-cover" slot="icon-end">
                            <span class="chips-box">
                                {this.selectedChips.map(chip => (
                                    <span class="chip-container">
                                        <span class="chip">
                                            {!this.interactionLocked && <eui-icon name="x-mark" type='solid' aria-hidden="true" onClick={() => this.deleteChip(chip)} />}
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
                                {...(!this.interactionDisabled ? iconAction(`${accessibilityLabel(this.hostEl, 'selectedItems')} (${this.selectedChips.length})`, () => this.openCloseChipsMenu()) : { role: 'button', tabindex: -1, 'aria-disabled': 'true' })}
                                aria-expanded={String(this.isChipsMenuOpen)}
                                aria-controls={this.isChipsMenuOpen ? accessibleId(this.hostEl, 'selected-items') : undefined}
                                onClick={() => this.openCloseChipsMenu()}
                            >{this.selectedChips.length}</span>
                        )}
                        <eui-icon
                            name="chevron-down"
                            type="mini"
                            class="menu-opener"
                            role="button"
                            tabindex={-1}
                            aria-label={accessibilityLabel(this.hostEl, 'toggleOptions')}
                            aria-expanded={this.combobox['aria-expanded']}
                            aria-controls={this.combobox['aria-controls']}
                            aria-disabled={this.interactionLocked ? 'true' : undefined}
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => { if (!this.interactionLocked) { void this.setFocus(); this.openCloseDropDownMenu(); } }}
                        ></eui-icon>
                    </span>
                </eui-input>
                <span class="selection-status" role="status" aria-live="polite" aria-atomic="true">{selectionStatus(this.hostEl, this.loading || this.fetching, this.resultCount)}</span>
            </div>
        );
    }
}
