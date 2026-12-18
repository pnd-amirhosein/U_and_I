'use client';

import { createComponent as createStencilComponent } from '@stencil/react-output-target/runtime';

// Stencil's generated wrappers normally register eagerly while the module is
// evaluated. A light-DOM server host can then render before React hydrates it.
// Keep the upstream props/events/class handling, but register on the host's
// committed ref, before the upstream wrapper's layout effects assign props.
export function createComponent({ defineCustomElement, ...options }) {
    if (typeof defineCustomElement !== 'function') {
        throw new Error(`Missing registration callback: ${options.tagName}`);
    }
    const React = options.react;
    const Wrapped = createStencilComponent({
        ...options,
        defineCustomElement: () => {},
    });
    const Component = React.forwardRef((props, ref) => {
        const attach = React.useCallback(node => {
            if (node !== null) defineCustomElement();
            // Match the upstream wrapper's React 18/19 ref forwarding behavior.
            if (typeof ref === 'function') ref(node);
            else if (ref != null) ref.current = node;
        }, [ref]);
        return React.createElement(Wrapped, { ...props, ref: attach });
    });
    Component.displayName = Wrapped.displayName ?? options.tagName;
    return Component;
}
