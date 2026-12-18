'use client';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { connectField, explicitMode, fieldValue, focusField } from '../shared/field.js';
import type { EuiFieldTag, EuiFieldValues, ExplicitModeTag, FieldCallbacks, FieldHost } from '../shared/field.js';
export type { EuiFieldTag, EuiFieldValues } from '../shared/field.js';

export interface EuiFieldOptions<T extends EuiFieldTag> extends FieldCallbacks<T> {
    value: EuiFieldValues[T];
}
export type EuiFieldProps<T extends EuiFieldTag> = {
    value: EuiFieldValues[T];
    disabled: boolean;
    ref: (element: HTMLElement | null) => void;
} & (T extends ExplicitModeTag ? { valueMode: 'controlled' } : {});
const useCommittedEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Controlled binding for generated EUI React wrappers. Spread fieldProps onto exactly one matching wrapper. */
export function useEuiField<T extends EuiFieldTag>(tag: T, options: EuiFieldOptions<T>) {
    const committed = useRef(options);
    const host = useRef<FieldHost | null>(null);
    const binding = useRef<ReturnType<typeof connectField<T>> | null>(null);
    useCommittedEffect(() => {
        committed.current = options;
        binding.current?.update();
    });
    // React owns ref detach/reattach (including React 19 StrictMode). Returning
    // void works with both React 18 and 19; no duplicate synthetic event bridge.
    const ref = useCallback((element: HTMLElement | null): void => {
        binding.current?.dispose();
        binding.current = null;
        host.current = element;
        if (element) binding.current = connectField(tag, element, () => committed.current);
    }, [tag]);
    const focus = useCallback(() => focusField(host.current), []);
    const fieldProps = {
        value: fieldValue(tag, options.value), disabled: !!options.disabled, ref,
        ...(explicitMode(tag) ? { valueMode: 'controlled' as const } : {}),
    } as EuiFieldProps<T>;
    return { fieldProps, focus };
}
