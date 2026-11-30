import { Component, h, State, Element, Listen, Prop, EventEmitter, Event, Watch } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { formatSelectionLabel, toText } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside } from 'packages/core/utils/helpers/events';
import { computePosition, autoUpdate, offset, flip, shift } from '@floating-ui/dom';
import { deepGet } from '../../../packages/core/utils/helpers/deep'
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
    @Prop({ attribute: "displayField" }) displayField?: string;
    @Prop() placeholder: string = '';
    @Prop() data: any[] = [];
    @Prop() suggestions: any[] = [];
    @Prop({ attribute: "defaultValue" }) defaultValue: string = ''
    @Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;
    @Prop() compact?: boolean = false

    @Event() itemSelected?: EventEmitter<any>;

    @State() loading: boolean = false;
    @State() value: string = '';

    private dropdownClicked = false;
    private isOpen = false;
    private readonly positionScope = new CleanupScope();
    public inputEl?: HTMLElement;
    private dropdownEl: HTMLUListElement | null = null;

    @Watch('defaultValue')
    defaultValueChanged(newValue: string) {
        this.value = toText(newValue);
    }

    // make openCloseDropdown an arrow so `this` is preserved
    private openCloseDropdown = (forceClose?: boolean) => {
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
            this.isOpen = false
        }

    }
    private clear() {
        this.value = ''
        this.suggestions = [];
        this.openCloseDropdown();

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
                this.renderDropdown();
            } else {
                this.cleanupDropdown();
            }
        }
    }

    private getSafeDisplay(item: any): string {
        return formatSelectionLabel(item, this.displayField ? deepGet(item, this.displayField) : []);
    }

    private renderDropdown() {
        if (!this.hostEl.isConnected) return;
        if (!this.dropdownEl) {
            this.dropdownEl = document.createElement('ul');
            this.dropdownEl.className = 'suggestion-list';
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
            if (itemContext == this.value) {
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

        // start floating-ui auto update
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
        this.value = this.getSafeDisplay(item);
        this.itemSelected?.emit(item);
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
    }

    @Listen('click', { target: 'document', capture: true })
    handleOutsideClick(ev: Event) {
        if (isEventInside(ev, this.hostEl, this.dropdownEl)) {
            return;
        }
        this.openCloseDropdown(true);
    }

    @Listen('clear')
    handleClear() {
        this.clear();
    }

    componentWillLoad() {
        this.value = toText(this.defaultValue);
    }

    render() {

        // Grab all native attributes except props we handle
        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'displayField',
            'placeholder',
            'data',
            'suggestions',
            'defaultValue',
            'noClearButton',
            'itemSelected',
        ]);

        return (
            <div class="dropdown"
                style={parseStyleString(this.styleValue)}
            >
                <eui-input
                    compact={this.compact}
                    value={this.value}
                    placeholder={this.placeholder}
                    onInput={(e: any) => this.onInput(e)}
                    onBlur={() => this.handleBlur()}
                    noClearButton={this.noClearButton}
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
