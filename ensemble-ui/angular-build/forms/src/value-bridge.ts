/** Handwritten Angular adapter infrastructure. The Stencil core is not Angular-aware. */
export const formTags = [
  'eui-input', 'eui-textarea', 'eui-checkbox', 'eui-radio-group', 'eui-slider', 'eui-toggle',
  'eui-dropdown', 'eui-auto-complete', 'eui-chips', 'eui-datepicker', 'eui-color-picker',
] as const;

export type FormTag = typeof formTags[number];
export type ValueHost = HTMLElement & { value?: unknown; valueMode?: string; disabled?: boolean };
const explicitOwnership = new Set<FormTag>([
  'eui-input', 'eui-textarea', 'eui-checkbox', 'eui-radio-group', 'eui-slider', 'eui-toggle',
]);

/** Empty view defaults are deliberate; domain values are not stringified as FormData. */
export function viewValue(tag: FormTag, value: unknown): unknown {
  switch (tag) {
    case 'eui-input': case 'eui-textarea': return value == null ? '' : String(value);
    case 'eui-checkbox':
      return value === 'true' || value === 'false' || value === 'partial' ? value : 'null';
    case 'eui-radio-group': return typeof value === 'string' ? value : null;
    case 'eui-slider': return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
    case 'eui-toggle': return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
    case 'eui-chips': return Array.isArray(value) ? [...value] : [];
    case 'eui-datepicker': return value instanceof Date && Number.isFinite(value.getTime()) ? new Date(value.getTime()) : null;
    case 'eui-color-picker': {
      if (typeof value !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) return '#000000';
      const hex = value.toUpperCase();
      return hex.length === 4 ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex;
    }
    default: return value ?? null;
  }
}

/** A field and its aria-controls-linked detached editor are one focus boundary. */
export function ownsFocus(host: HTMLElement, target: EventTarget | null): boolean {
  if (!target || typeof (target as Node).nodeType !== 'number') return false;
  const node = target as Node;
  if (host === node || host.contains(node)) return true;
  const triggers = [host, ...Array.from(host.querySelectorAll<HTMLElement>('[aria-controls]'))];
  return triggers.some(trigger => {
    if (trigger.getAttribute('aria-expanded') === 'false') return false;
    const ids = trigger.getAttribute('aria-controls')?.trim().split(/\s+/) ?? [];
    return ids.some(id => !!id && !!host.ownerDocument.getElementById(id)?.contains(node));
  });
}

export class ValueBridge {
  private change: (value: unknown) => void = () => {};
  private touched: () => void = () => {};
  private focused = false;
  private disposed = false;
  private disabled = false;
  private blurPending = false;
  private writing = false;
  private readonly tag: FormTag;
  private readonly document: Document;

  constructor(private readonly host: ValueHost, private readonly insideZone: (fn: () => void) => void) {
    this.tag = host.localName as FormTag;
    this.document = host.ownerDocument;
    // Angular's ngModel can write after initial render. Establish ownership before
    // Stencil's first load, including an explicit empty selection for inferred modes.
    if (explicitOwnership.has(this.tag)) host.valueMode = 'controlled';
    this.writeValue(null);
    host.addEventListener('valueChange', this.onValue);
    this.document?.addEventListener('focusin', this.onFocusIn, true);
    this.document?.addEventListener('focusout', this.onFocusOut, true);
  }

  writeValue(value: unknown): void {
    this.writing = true;
    try { this.host.value = viewValue(this.tag, value); }
    finally { this.writing = false; }
  }

  registerOnChange(fn: (value: unknown) => void): void { this.change = fn; }
  registerOnTouched(fn: () => void): void { this.touched = fn; }
  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    if (disabled) this.focused = false;
    this.host.disabled = disabled;
  }

  private onValue = (event: Event): void => {
    // Nested eui-inputs and legacy events must never update a compound form model.
    if (this.disposed || this.disabled || this.writing || event.target !== this.host ||
        (event.composedPath?.()[0] ?? event.target) !== this.host) return;
    const value = (event as CustomEvent<unknown>).detail;
    if (value === undefined) return;
    this.insideZone(() => {
      // Angular's view-to-model pipeline intentionally does NOT call writeValue.
      // Accept the user draft locally even with updateOn: 'blur' or 'submit'.
      this.writeValue(value);
      this.change(value);
    });
  };

  private onFocusIn = (event: FocusEvent): void => {
    if (this.disposed || this.disabled) return;
    if (ownsFocus(this.host, event.target)) this.focused = true;
    else if (this.focused) this.scheduleBlur();
  };

  private onFocusOut = (): void => {
    if (this.focused && !this.disabled) this.scheduleBlur();
  };

  private scheduleBlur(): void {
    if (this.blurPending) return;
    this.blurPending = true;
    // Popup confirmation can close/restore focus before emitting valueChange.
    // Let synchronous change events and focus transfers finish first.
    queueMicrotask(() => {
      this.blurPending = false;
      if (this.disposed || this.disabled || !this.focused || ownsFocus(this.host, this.document.activeElement)) return;
      this.focused = false;
      this.insideZone(() => this.touched());
    });
  }

  destroy(): void {
    this.disposed = true;
    this.host.removeEventListener('valueChange', this.onValue);
    this.document?.removeEventListener('focusin', this.onFocusIn, true);
    this.document?.removeEventListener('focusout', this.onFocusOut, true);
    this.change = () => {};
    this.touched = () => {};
  }
}
