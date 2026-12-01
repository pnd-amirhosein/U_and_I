import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
import { createOverlayPositioner } from './overlayPosition';
import { bindOverlayTheme } from '../../theme/overlayTheme';

/** Shared Floating UI adapter; components retain ownership of their popup DOM. */
export const positionOverlay = createOverlayPositioner(autoUpdate, (trigger, popup, options) =>
    computePosition(trigger, popup, {
        strategy: 'absolute',
        placement: options.placement,
        middleware: [offset(options.gap), flip(), shift({ padding: options.viewportPadding })],
    }),
    bindOverlayTheme,
);
