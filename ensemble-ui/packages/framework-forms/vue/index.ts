import { computed, getCurrentScope, onScopeDispose, watch } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { connectField, explicitMode, fieldValue, focusField } from '../shared/field.js';
import type { EuiFieldTag, EuiFieldValues, ExplicitModeTag, FieldCallbacks, FieldHost } from '../shared/field.js';
export type { EuiFieldTag, EuiFieldValues } from '../shared/field.js';

export interface EuiFieldOptions<T extends EuiFieldTag> extends FieldCallbacks<T> {
    value: EuiFieldValues[T];
}
export type EuiFieldProps<T extends EuiFieldTag> = {
    value: EuiFieldValues[T];
    disabled: boolean;
} & (T extends ExplicitModeTag ? { valueMode: 'controlled' } : {});

/** Call in setup; pass a getter so the model and callbacks remain reactive. */
export function useEuiField<T extends EuiFieldTag>(tag: T, options: () => EuiFieldOptions<T>) {
    if (!getCurrentScope()) throw new Error('useEuiField must be called within a Vue setup or effect scope');
    let host: FieldHost | null = null;
    let binding: ReturnType<typeof connectField<T>> | null = null;
    let disposed = false;
    const detach = () => { binding?.dispose(); binding = null; host = null; };
    const ref = (element: Element | ComponentPublicInstance | null): void => {
        if (disposed) return;
        // Generated Vue wrappers render a single native custom element. Native
        // template refs also work. Do not retain the Vue component proxy.
        const candidate = element && ('$el' in element ? element.$el : element);
        if (candidate === host) return;
        detach();
        if (element === null) return;
        if (!candidate || candidate.nodeType !== 1 || candidate.localName !== tag) {
            throw new Error(`EUI Vue field ref expected ${tag} as its root element`);
        }
        binding = connectField(tag, candidate as FieldHost, options);
        host = candidate as FieldHost;
    };
    const fieldProps = computed<EuiFieldProps<T>>(() => {
        const current = options();
        return {
            value: fieldValue(tag, current.value), disabled: !!current.disabled,
            ...(explicitMode(tag) ? { valueMode: 'controlled' as const } : {}),
        } as EuiFieldProps<T>;
    });
    watch(() => !!options().disabled, () => binding?.update(), { flush: 'post' });
    onScopeDispose(() => { disposed = true; detach(); });
    const focus = async () => { if (!disposed && !options().disabled) await focusField(host); };
    return { fieldProps, ref, focus };
}
