import { Watch, Component, h, State, Element, Listen, Prop, EventEmitter, Event } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { readField } from 'packages/core/utils/helpers/deep';
import { formatSelectionLabel } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, readInputValue, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
  tag: 'eui-auto-complete',
  styleUrl: './autocomplete.scss',
  shadow: false,
})
export class EUIAutoComplete {
  @Element() hostEl!: HTMLElement;

  @Prop() placeholder: string = '';
  @Prop({ attribute: "fetchSuggestions" }) fetchSuggestions?: (query: string) => Promise<any[]>;
  @Prop({ attribute: "displayField" }) displayField?: string;
  @Prop({ attribute: "styleValue" }) styleValue?: string;
  @Prop() nativeAttrs?: Record<string, any>;
  /** Selected item; null clears. Set as a DOM property. */
  @Prop() value?: unknown;
  /** Initial uncontrolled selection. */
  @Prop() defaultValue?: unknown;
  private controlled = false;
  private managedSelection = false;

  @Event() itemSelected?: EventEmitter<any>;
  /** User-originated change to the domain value. */
  @Event({ bubbles: true, composed: true, cancelable: false })
  valueChange?: EventEmitter<unknown>;

  @State() loading: boolean = false;
  @State() query: string = '';
  private selectedItem: unknown = null;
  @State() suggestions: unknown[] = [];

  private dropdownClicked = false;
  private readonly positionScope = new CleanupScope();
  private readonly requestScope = new CleanupScope();
  public inputEl?: HTMLElement;
  private dropdownEl: HTMLUListElement | null = null;

  componentWillLoad() {
    this.controlled = this.value !== undefined;
    this.managedSelection = this.controlled || this.defaultValue !== undefined;
    if (this.managedSelection) this.syncSelection(this.controlled ? this.value : this.defaultValue);
  }

  private async onInput(e: Event) {
    if (!this.hostEl.isConnected) return;
    const value = readInputValue(e);
    if (value === undefined) return;
    this.query = value;

    const signal = this.requestScope.reset();
    if (typeof this.fetchSuggestions !== 'function') {
      console.warn('eui-auto-complete: No fetchSuggestions function provided.');
      this.cleanupDropdown();
      return;
    }

    this.loading = true;
    this.suggestions = [];

    try {
      const results = await this.fetchSuggestions(this.query);
      if (signal.aborted || !this.hostEl.isConnected) return;
      this.suggestions = Array.isArray(results) ? results : [];
    } catch (error) {
      if (signal.aborted || !this.hostEl.isConnected) return;
      console.error('Error fetching suggestions:', error);
      this.suggestions = [];
    } finally {
      if (!signal.aborted && this.hostEl.isConnected) {
        this.loading = false;
        if (this.suggestions.length > 0) this.renderDropdown();
        else this.cleanupDropdown();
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
    const value = this.displayField ? readField(item, this.displayField) : undefined;
    return formatSelectionLabel(item, [value]);
  }

  private renderDropdown() {
    if (!this.dropdownEl) {
      this.dropdownEl = document.createElement('ul');
      this.dropdownEl.className = 'suggestion-list';
      document.body.appendChild(this.dropdownEl);
      this.dropdownEl.addEventListener('mousedown', () => {
        this.dropdownClicked = true;
      });
    }

    // Refresh items
    this.dropdownEl.innerHTML = '';
    this.suggestions.forEach(item => {
      const li = document.createElement('li');
      li.textContent = this.getSafeDisplay(item);
      li.onclick = () => this.selectItem(item);
      this.dropdownEl!.appendChild(li);
    });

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

    const popup = this.dropdownEl;
    if (!popup) return;
    positionOverlay(this.positionScope, trigger, popup);
  }


  private selectItem(item: unknown) {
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
    this.requestScope.clear();
    this.positionScope.clear();
    this.loading = false;
    this.dropdownClicked = false;
    if (this.dropdownEl) {
      this.dropdownEl.remove()
      this.dropdownEl = null;
    }
  }

  disconnectedCallback() {
    this.cleanupDropdown();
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

  @Listen('clear')
  handleClear() {
    const changed = this.selectedItem !== null;
    this.syncSelection(this.controlled ? this.value : null);
    this.suggestions = [];
    this.cleanupDropdown();
    if (changed) this.valueChange?.emit(null);
  }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, [
      'placeholder',
      'fetchSuggestions',
      'displayField',
      'itemSelected',
      'value', 'defaultValue', 'valueChange',
    ]);

    return (
      <div class="auto-complete"
        style={parseStyleString(this.styleValue)}
      >
        <eui-input
          value={this.query}
          placeholder={this.placeholder}
          onInput={e => this.onInput(e)}
          onBlur={() => this.handleBlur()}
          {...attrs} {...this.nativeAttrs} {...internalValueChangeListener}

        >
          <span class="icon-end" slot='icon-end'>
            {this.loading && (
              <eui-icon
                name="third-spinner"
                type="mini"
                class="rotate"
              ></eui-icon>
            )}
          </span>
        </eui-input>
      </div>
    );
  }
}
