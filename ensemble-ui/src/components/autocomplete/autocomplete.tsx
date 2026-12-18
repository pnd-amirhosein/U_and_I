import { TextComposition } from 'packages/core/utils/helpers/textEditing';
import { selectionOptions, selectionLabel } from 'packages/core/utils/helpers/selectionData';
import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { SelectionNavigation, selectionAttributes, selectionStatus, withoutSelectionAttributes, type SelectionAttributes } from 'packages/core/utils/helpers/selectionNavigation';
import { withoutId } from 'packages/core/utils/helpers/accessibility';
import { focusNativeControl, nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { AttachInternals, Method, Watch, Component, h, State, Element, Listen, Prop, EventEmitter, Event } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, readInputValue, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionInputOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/** Suggests matching items as the user types, with application-provided asynchronous suggestions. */
@Component({
  tag: 'eui-auto-complete',
  styleUrl: './autocomplete.scss',
  shadow: false,
    formAssociated: true,
})
export class EUIAutoComplete {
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
        this.suggestions = [];
        this.cleanupDropdown();
        this.syncFormValue();
    }


  /** Hint displayed when the text editor is empty; not a replacement for an accessible label. */
  @Prop() placeholder: string = '';
  /** Asynchronous callback receiving the typed query and returning matching items; obsolete responses are ignored. */
  @Prop({ attribute: "fetchSuggestions" }) fetchSuggestions?: (query: string) => Promise<any[]>;
  /** Property path used to derive the display label from an item object. */
  @Prop({ attribute: "displayField" }) displayField?: string;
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
  @Prop() defaultValue?: unknown;
  private controlled = false;
  private managedSelection = false;

  /** Legacy selection notification carrying the selected item; emitted before valueChange on selection. Prefer valueChange for model synchronization. */
  @Event() itemSelected?: EventEmitter<any>;
  /** Canonical selection notification carrying the proposed selected item or null on clear, when the domain value differs; query text is not the selection. Controlled ownership makes this a request rather than an automatic model write. */
  @Event({ bubbles: true, composed: true, cancelable: false })
  valueChange?: EventEmitter<unknown>;

  @State() fetching: boolean = false;
  @State() query: string = '';
  private selectedItem: unknown = null;
  @State() suggestions: unknown[] = [];

  @State() private combobox: SelectionAttributes = { role: 'combobox', 'aria-autocomplete': 'list', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' };
  @State() private resultCount: number | null = null;
  private readonly navigation = new SelectionNavigation(attrs => { this.combobox = attrs; });

  @Listen('keydown')
  handleSelectionKey(event: KeyboardEvent) {
    if (this.interactionLocked || this.searchComposition.drafting || event.target !== this.hostEl.querySelector('eui-input input')) return;
    this.navigation.key(event, () => { void this.open(); }, () => { void this.close(); }, this.fetching);
  }

  private dropdownClicked = false;
  private readonly positionScope = new CleanupScope();
  private readonly requestScope = new CleanupScope();
  public inputEl?: HTMLElement;
  private dropdownEl: HTMLUListElement | null = null;

  componentWillLoad() {
    this.controlled = this.value !== undefined;
    this.managedSelection = this.controlled || this.defaultValue !== undefined;
    if (this.managedSelection) this.syncSelection(this.controlled ? this.value : this.defaultValue);
        this.formInitial = this.selectedItem;
        this.formReady = true;
        this.syncFormValue();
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
      await this.loadSuggestions();
  }

  private async loadSuggestions(keepKeyboardIntent = false) {
    this.navigation.clear(keepKeyboardIntent);
    this.dropdownClicked = false;
    this.positionScope.clear();
    this.dropdownEl?.remove();
    this.dropdownEl = null;
    this.resultCount = null;
    const signal = this.requestScope.reset();
    if (typeof this.fetchSuggestions !== 'function') {
      console.warn('eui-auto-complete: No fetchSuggestions function provided.');
      this.cleanupDropdown();
      this.resultCount = 0;
      return;
    }

    this.fetching = true;
    this.suggestions = [];

    try {
      const results = await this.fetchSuggestions(this.query);
      if (signal.aborted || this.interactionLocked || !this.hostEl.isConnected) return;
      this.suggestions = selectionOptions(results);
    } catch (error) {
      if (signal.aborted || this.interactionLocked || !this.hostEl.isConnected) return;
      console.error('Error fetching suggestions:', error);
      this.suggestions = [];
    } finally {
      if (!signal.aborted && !this.interactionLocked && this.hostEl.isConnected) {
        this.fetching = false;
        if (this.suggestions.length > 0) this.renderDropdown();
        else { this.cleanupDropdown(); this.resultCount = 0; }
      }
    }
  }

  @Watch('fetchSuggestions')
  protected providerChanged() {
    this.cleanupDropdown();
    this.suggestions = [];
  }

  @Watch('displayField')
  protected displayFieldChanged() {
    this.providerChanged();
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
    return selectionLabel(item, this.displayField, true);
  }

  private renderDropdown() {
      if (this.interactionLocked) return;
    if (!this.dropdownEl) {
      this.dropdownEl = document.createElement('ul');
      this.dropdownEl.className = 'suggestion-list eui-autocomplete-suggestions';
      document.body.appendChild(this.dropdownEl);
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
      li.textContent = this.getSafeDisplay(item);
      li.setAttribute('aria-selected', String(index === selectedIndex));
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

    const trigger = this.hostEl.querySelector('eui-input input') as HTMLElement | null;
    if (!trigger) {
      this.cleanupDropdown();
      return;
    }
    this.inputEl = trigger;
    this.navigation.attach(this.hostEl, trigger, this.dropdownEl, options);
    this.resultCount = options.length;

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
    this.requestScope.clear();
    this.positionScope.clear();
    this.fetching = false;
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
    this.suggestions = [];
  }

  private handleBlur() {
    if (this.dropdownClicked) {
      this.dropdownClicked = false;
      return;
    }
    this.cleanupDropdown();
    if (this.managedSelection) this.syncSelection(this.selectedItem);
  }

  @Listen('document:click', { capture: true })
  handleOutsideClick(ev: Event) {
    if (!isEventInside(ev, this.hostEl, this.dropdownEl)) {
      this.cleanupDropdown();
      if (this.managedSelection) this.syncSelection(this.selectedItem);
    }
  }

  @Listen('focusin', { target: 'document' })
  handleOutsideFocus(event: FocusEvent) {
      if ((this.dropdownEl || this.fetching) && !isEventInside(event, this.hostEl, this.dropdownEl)) void this.close();
  }

  @Listen('clear')
  handleClear() {
      if (this.interactionLocked) return;
    const changed = this.selectedItem !== null;
    this.syncSelection(this.controlled ? this.value : null);
    this.suggestions = [];
    this.cleanupDropdown();
    if (changed) this.valueChange?.emit(null);
  }

  /** Focus the internal text control when enabled. */
  @Method()
  async setFocus(): Promise<void> {
    if (this.interactionDisabled) return;
    focusNativeControl(this.hostEl, this.hostEl.querySelector<HTMLInputElement>('eui-input input'));
  }

  /** Request an empty selection and cancel outstanding suggestion work. */
  @Method()
  async clearValue(): Promise<void> {
    if (!this.hostEl.isConnected || this.interactionLocked) return;
    this.handleClear();
  }

  /** Fetch suggestions for the current query unless already open or fetching. */
  @Method()
  async open(): Promise<void> {
    if (!this.hostEl.isConnected || this.interactionLocked || this.searchComposition.drafting || this.dropdownEl || this.fetching) return;
    await this.loadSuggestions(true);
  }

  /** Close suggestions and invalidate any pending fetch. */
  @Method()
  async close(): Promise<void> {
    this.suggestions = [];
    this.cleanupDropdown();
    if (this.managedSelection) this.syncSelection(this.selectedItem);
  }

    componentDidRender() { this.syncFormValue(); }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, [
      'disabled', 'readonly', 'loading', ...selectionAttributes,
      'placeholder',
      'fetchSuggestions',
      'displayField',
      'itemSelected',
      'value', 'defaultValue', 'valueChange',
    ]);

    return (
      <div class="auto-complete"
        data-eui-disabled={this.interactionDisabled ? "true" : undefined}
        data-eui-readonly={this.interactionReadonly ? "true" : undefined}
        style={parseStyleString(this.styleValue)}
      >
        <eui-input
          data-eui-form-editor="true"
          data-eui-search-editor="true"
          value={this.query}
          placeholder={this.placeholder}
          onInput={e => this.onInput(e)}
          onCompositionstart={e => { if (e.target === this.hostEl.querySelector('eui-input input')) this.startSearchComposition(); }}
          onCompositionend={e => { if (e.target === this.hostEl.querySelector('eui-input input')) this.finishSearchComposition(e); }}
          {...{ onBeforeinput: (e: InputEvent) => this.searchComposition.beforeInput(e) }}
          onBlur={() => this.handleBlur()}
          {...withoutId(withoutFormAttributes(attrs))} {...withoutId(withoutSelectionAttributes(withoutFormAttributes(withoutInteractionFlags(this.nativeAttrs))))} nativeAttrs={{ id: this.nativeAttrs?.id, ...this.combobox }} {...internalValueChangeListener}
          {...{ disabled: this.interactionDisabled, readonly: this.interactionReadonly, loading: this.loading || this.fetching }}

        >
        </eui-input>
      <span class="selection-status" role="status" aria-live="polite" aria-atomic="true">{selectionStatus(this.hostEl, this.loading || this.fetching, this.resultCount)}</span>
      </div>
    );
  }
}
