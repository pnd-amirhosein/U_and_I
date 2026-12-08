import {
    Component,
    Prop,
    h,
    Host,
    Element,
    Event,
    EventEmitter,
    Watch,
    State
} from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';

import { withoutId } from 'packages/core/utils/helpers/accessibility';
import { navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/** Displays a notification with configurable visibility, duration and dismissal. */
@Component({
    tag: 'eui-snackbar',
    styleUrl: './snackbar.scss',
    shadow: false,
})
export class EUISnackbar {

    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: 'styleValue' }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;

    /** Shows the manual dismissal action when true. */
    @Prop() dismiss: boolean = false;

    /** Semantic notification color and default icon treatment. */
    @Prop()
    variant: 'danger' | 'success' | 'warning' | 'neutral' | 'info' = 'info';

    /** Optional notification heading. */
    @Prop() header?: string;
    /** Optional icon name overriding the notification’s variant artwork. */
    @Prop() icon?: string;

    /** Notification message text. */
    @Prop()
    message: string = 'Placeholder for message';

    /** Automatic dismissal delay in milliseconds; nonpositive or nonfinite values disable the timer. */
    @Prop({ attribute: 'awakeTime' })
    awakeTime: number = 1000;

    /** Application-owned visibility flag; dismissal requests do not assign this property. */
    @Prop()
    open: boolean = false;

    /** Dismissal request from the close action or elapsed timer, emitted without a detail argument at most once per open cycle; the consumer owns open. */
    @Event()
    dismissing!: EventEmitter<void>;

    private timeoutId?: ReturnType<typeof setTimeout>;
    private timerRevision = 0;
    private loaded = false;
    private hovered = false;
    private focused = false;
    private requested = false;
    private returnTarget?: HTMLElement;
    @State() private announcementsReady = false;

    @Watch('open')
    handleOpen(value: boolean) {
        this.clearTimer();
        this.requested = false;
        if (!value) {
            this.hovered = false;
            this.focused = false;
            this.restoreFocus();
            return;
        }
        this.startTimer();
    }

    @Watch('awakeTime')
    timingChanged() { this.startTimer(); }

    componentWillLoad() {
        this.loaded = true;
        this.handleOpen(this.open);
    }

    componentDidLoad() { this.announcementsReady = true; }

    connectedCallback() {
        if (this.loaded) this.handleOpen(this.open);
    }

    private startTimer() {
        this.clearTimer();
        if (!this.open || !this.hostEl.isConnected || this.requested || this.hovered || this.focused ||
            !Number.isFinite(this.awakeTime) || this.awakeTime <= 0) return;
        const revision = this.timerRevision;
        // Browser timers use a signed 32-bit delay. Avoid an overflowing delay
        // being interpreted as an almost immediate dismissal.
        this.timeoutId = setTimeout(() => {
            if (revision !== this.timerRevision) return;
            this.timeoutId = undefined;
            this.handleDismiss();
        }, Math.min(this.awakeTime, 2_147_483_647));
    }

    private handleDismiss = () => {
        if (!this.open || this.requested || !this.hostEl.isConnected) return;
        this.clearTimer();
        this.requested = true;
        this.dismissing.emit();
    };

    private handleFocusIn = (event: FocusEvent) => {
        if (!this.open || !this.hostEl.isConnected) return;
        if (!this.focused) {
            const previous = event.relatedTarget as HTMLElement | null;
            this.returnTarget = previous && !this.hostEl.contains(previous) ? previous : undefined;
        }
        this.focused = true;
        this.clearTimer();
    };

    private handleFocusOut = (event: FocusEvent) => {
        if (event.relatedTarget && this.hostEl.contains(event.relatedTarget as Node)) return;
        this.focused = false;
        this.returnTarget = undefined;
        this.startTimer();
    };

    private restoreFocus() {
        const active = this.hostEl.ownerDocument?.activeElement as HTMLElement | null;
        const target = this.returnTarget;
        this.returnTarget = undefined;
        if (active && this.hostEl.contains(active)) {
            if (target?.isConnected && !target.closest('[inert], [hidden]') && !target.matches(':disabled')) target.focus();
            else active.blur();
        }
    }

    private clearTimer() {
        this.timerRevision++;
        if (this.timeoutId !== undefined) {
            clearTimeout(this.timeoutId);
            this.timeoutId = undefined;
        }
    }

    disconnectedCallback() {
        this.clearTimer();
        this.returnTarget = undefined;
        this.hovered = false;
        this.focused = false;
    }

    // --------------------------------------------------
    // RENDER
    // --------------------------------------------------

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'dismiss',
            'variant',
            'header',
            'icon',
            'message',
            'awakeTime',
            'open',
        ]);

        const variant = (['danger', 'success', 'warning', 'neutral', 'info'] as const).includes(this.variant) ? this.variant : 'info';
        const announcement = this.open && this.announcementsReady ? [this.header, this.message].filter(Boolean).join('. ') : '';
        return (
            <Host>
                <div class="snck-announcement" role="status" aria-atomic="true">{variant !== 'danger' ? announcement : ''}</div>
                <div class="snck-announcement" role="alert" aria-atomic="true">{variant === 'danger' ? announcement : ''}</div>

                <div
                    style={parseStyleString(this.styleValue)}

                    {...withoutId({ ...attrs, ...this.nativeAttrs })}
                    id={this.nativeAttrs?.id !== this.hostEl.id ? this.nativeAttrs?.id : undefined}
                    inert={!this.open ? true : undefined}
                    aria-hidden={!this.open ? 'true' : undefined}
                    onMouseEnter={() => { if (this.open && this.hostEl.isConnected) { this.hovered = true; this.clearTimer(); } }}
                    onMouseLeave={() => { this.hovered = false; this.startTimer(); }}
                    onFocusin={this.handleFocusIn}
                    onFocusout={this.handleFocusOut}

                    class={{
                        snck: true,
                        [`snck--${variant}`]: true,
                        'snck--visible': this.open
                    }}
                >

                    <div class="content">

                        <div class="icon" aria-hidden="true">

                            {(() => {

                                let icon = this.icon;

                                if (!icon) {

                                    switch (variant) {

                                        case 'info':
                                            icon = 'information-circle';
                                            break;

                                        case 'danger':
                                            icon = 'x-mark';
                                            break;

                                        case 'success':
                                            icon = 'check';
                                            break;

                                        case 'warning':
                                            icon = 'exclamation-triangle';
                                            break;

                                        default:
                                            break;
                                    }
                                }

                                return (
                                    <span class="icon-container">
                                        <eui-icon
                                            name={icon}
                                            type="outline"
                                            class="hydrated"
                                        />
                                    </span>
                                );

                            })()}

                        </div>

                        <div class="text">

                            {this.header && (
                                <div class="header">
                                    {this.header}
                                </div>
                            )}

                            <div class="message">
                                {this.message}
                            </div>

                        </div>

                    </div>

                    <div class="dismiss">

                        {this.dismiss && (
                            <eui-button
                                mode="text-button"
                                variant={variant}
                                onClick={this.handleDismiss}
                            >
                                {navigationName(this.hostEl, 'dismiss', 'بستن')}
                            </eui-button>
                        )}

                    </div>

                </div>

            </Host>
        );
    }
}