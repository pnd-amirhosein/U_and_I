import { Component, h, State, Element, Listen, Prop, EventEmitter, Event } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { formatSelectionLabel } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside } from 'packages/core/utils/helpers/events';
import { computePosition, autoUpdate, offset, flip, shift } from '@floating-ui/dom';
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

  @Event() itemSelected?: EventEmitter<any>;

  @State() loading: boolean = false;
  @State() value: string = '';
  @State() suggestions: any[] = [];

  private dropdownClicked = false;
  private readonly positionScope = new CleanupScope();
  private readonly requestScope = new CleanupScope();
  public inputEl?: HTMLElement;
  private dropdownEl: HTMLUListElement | null = null;

  private async onInput(e: InputEvent) {
    if (!this.hostEl.isConnected) return;
    this.value = (e.target as HTMLInputElement).value;

    const signal = this.requestScope.reset();
    if (typeof this.fetchSuggestions !== 'function') {
      console.warn('eui-auto-complete: No fetchSuggestions function provided.');
      this.cleanupDropdown();
      return;
    }

    this.loading = true;
    this.suggestions = [];

    try {
      const results = await this.fetchSuggestions(this.value);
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

  private getSafeDisplay(item: any): string {
    const value = item != null && this.displayField ? item[this.displayField] : undefined;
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
    const signal = this.positionScope.reset();
    this.positionScope.add(autoUpdate(trigger, popup, async () => {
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


  private selectItem(item: any) {
    // 1. Set the input's visual value to the display text (e.g., the title)
    this.value = this.getSafeDisplay(item);

    // 2. Emit the full object for the consumer (Angular parent)
    this.itemSelected?.emit(item);

    // 3. Cleanup the component state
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
  }

  @Listen('document:click', { capture: true })
  handleOutsideClick(ev: Event) {
    if (!isEventInside(ev, this.hostEl, this.dropdownEl)) {
      this.cleanupDropdown();
    }
  }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, [
      'placeholder',
      'fetchSuggestions',
      'displayField',
      'itemSelected',
    ]);

    return (
      <div class="auto-complete"
        style={parseStyleString(this.styleValue)}
      >
        <eui-input
          value={this.value}
          placeholder={this.placeholder}
          onInput={(e: any) => this.onInput(e)}
          onBlur={() => this.handleBlur()}
          {...attrs} {...this.nativeAttrs}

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
