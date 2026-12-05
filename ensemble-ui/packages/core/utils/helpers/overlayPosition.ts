import type { Placement } from '@floating-ui/dom';
import type { CleanupScope } from './lifecycle';

export interface OverlayPositionOptions {
    placement?: Placement;
    gap?: number;
    viewportPadding?: number;
    matchWidth?: boolean;
}

type Observe = (trigger: HTMLElement, popup: HTMLElement, update: () => void) => () => void;
type Measure = (trigger: HTMLElement, popup: HTMLElement, options: Required<OverlayPositionOptions>) => Promise<{ x: number; y: number }>;

/** Own positioning updates within the caller's existing popup lifetime. */
export function createOverlayPositioner(
    observe: Observe,
    measure: Measure,
    prepare?: (scope: CleanupScope, trigger: HTMLElement, popup: HTMLElement, update: () => void) => void,
) {
    return function positionOverlay(
        scope: CleanupScope,
        trigger: HTMLElement,
        popup: HTMLElement,
        options: OverlayPositionOptions = {},
        anchor: HTMLElement = trigger,
        onFirstPosition?: () => void,
    ): void {
        const settings = {
            placement: options.placement ?? 'bottom-start',
            gap: options.gap ?? 6,
            viewportPadding: options.viewportPadding ?? 8,
            matchWidth: options.matchWidth ?? true,
        } satisfies Required<OverlayPositionOptions>;
        const signal = scope.reset();
        let latest = 0;
        let positioned = false;
        const active = () => !signal.aborted && trigger.isConnected && anchor.isConnected && popup.isConnected;

        // Establish the actual layout before Floating UI measures it.
        popup.style.position = 'absolute';
        popup.style.zIndex = '9999';
        if (popup.style.visibility !== 'visible') popup.style.visibility = 'hidden';

        const update = async () => {
            const request = ++latest;
            if (!active()) {
                // A detached anchor must not leave a visible orphan popup.
                if (!signal.aborted && popup.isConnected) popup.style.visibility = 'hidden';
                return;
            }
            if (settings.matchWidth) popup.style.width = `${anchor.offsetWidth}px`;
            try {
                const { x, y } = await measure(anchor, popup, settings);
                if (signal.aborted || request !== latest) return;
                if (!active()) {
                    if (popup.isConnected) popup.style.visibility = 'hidden';
                    return;
                }
                if (!Number.isFinite(x) || !Number.isFinite(y)) return;
                Object.assign(popup.style, {
                    left: `${x}px`,
                    top: `${y}px`,
                    visibility: 'visible',
                });
                if (!positioned) {
                    positioned = true;
                    onFirstPosition?.();
                }
            } catch (error) {
                if (active() && request === latest) console.warn('EUI: overlay positioning failed.', error);
            }
        };

        // Geometry may belong to the full visible field; keep native input theme inheritance.
        if (!active()) { popup.style.visibility = 'hidden'; return; }
        try {
            prepare?.(scope, trigger, popup, update);
            if (!signal.aborted) scope.add(observe(anchor, popup, update), signal);
        } catch (error) {
            // A setup failure must not retain partially registered theme or
            // observer resources, nor allow an already-started measure to win.
            if (!signal.aborted) {
                popup.style.visibility = 'hidden';
                try { scope.clear(); } catch (cleanupError) { console.warn('EUI: overlay cleanup failed.', cleanupError); }
                console.warn('EUI: overlay setup failed.', error);
            }
        }
    };
}
