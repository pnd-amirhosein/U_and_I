import {
    Component,
    Prop,
    h,
    Host,
    Element,
    Event,
    EventEmitter,
    Watch
} from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';

import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
    tag: 'eui-snackbar',
    styleUrl: './snackbar.scss',
    shadow: false,
})
export class EUISnackbar {

    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: 'styleValue' }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;

    @Prop() dismiss: boolean = false;

    @Prop()
    variant: 'danger' | 'success' | 'warning' | 'neutral' | 'info' = 'info';

    @Prop() header?: string;
    @Prop() icon?: string;

    @Prop()
    message: string = 'Placeholder for message';

    @Prop({ attribute: 'awakeTime' })
    awakeTime: number = 1000;

    @Prop()
    open: boolean = false;

    @Event()
    dismissing!: EventEmitter<void>;

    private timeoutId?: ReturnType<typeof setTimeout>;
    private loaded = false;

    // --------------------------------------------------
    // OPEN CHANGED
    // --------------------------------------------------

    @Watch('open')
    handleOpen(value: boolean) {

        // Always kill previous timer
        this.clearTimer();

        // If snackbar closed, we're done
        if (!value || !this.hostEl.isConnected) {
            return;
        }

        // No automatic dismissal
        if (!this.awakeTime) {
            return;
        }

        // Start new timer
        this.timeoutId = setTimeout(() => {

            // Tell the parent:
            // "Hey, please close me."
            this.timeoutId = undefined;
            this.dismissing.emit();

        }, this.awakeTime);
    }

    // --------------------------------------------------
    // INITIAL LOAD
    // --------------------------------------------------

    componentWillLoad() {
        this.loaded = true;
        this.handleOpen(this.open);
    }

    connectedCallback() {
        if (this.loaded) this.handleOpen(this.open);
    }

    // --------------------------------------------------
    // MANUAL DISMISS
    // --------------------------------------------------

    private handleDismiss = () => {

        this.clearTimer();

        this.dismissing.emit();
    };

    // --------------------------------------------------
    // TIMER CLEANUP
    // --------------------------------------------------

    private clearTimer() {

        if (this.timeoutId !== undefined) {
            clearTimeout(this.timeoutId);
            this.timeoutId = undefined;
        }
    }

    disconnectedCallback() {
        this.clearTimer();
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

        return (
            <Host>

                <div
                    style={parseStyleString(this.styleValue)}

                    {...attrs}
                    {...this.nativeAttrs}

                    class={{
                        snck: true,
                        [`snck--${this.variant}`]: true,
                        'snck--visible': this.open
                    }}
                >

                    <div class="content">

                        <div class="icon">

                            {(() => {

                                let icon = this.icon;

                                if (!icon) {

                                    switch (this.variant) {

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
                                variant={this.variant}
                                onClick={this.handleDismiss}
                            >
                                dismiss
                            </eui-button>
                        )}

                    </div>

                </div>

            </Host>
        );
    }
}