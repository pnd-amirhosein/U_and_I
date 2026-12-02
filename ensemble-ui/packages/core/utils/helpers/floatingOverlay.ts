import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
import { createOverlayPositioner } from './overlayPosition';
import { bindOverlayTheme } from '../../theme/overlayTheme';
import type { CleanupScope } from './lifecycle';

/** Shared Floating UI adapter; components retain ownership of their popup DOM. */
export const positionOverlay = createOverlayPositioner(autoUpdate, (trigger, popup, options) =>
    computePosition(trigger, popup, {
        strategy: 'absolute',
        placement: options.placement,
        middleware: [offset(options.gap), flip(), shift({ padding: options.viewportPadding })],
    }),
    bindOverlayTheme,
);

/** The native input owns focus and inherited tokens; its border wrapper owns geometry. */
export function positionInputOverlay(scope: CleanupScope, input: HTMLElement, popup: HTMLElement, onFirstPosition?: () => void): void {
    const field = input.parentElement;
    const anchor = field?.matches('eui-input > .input-wrapper > .input') ? field : input;
    positionOverlay(scope, input, popup, {}, anchor, onFirstPosition);
}
