import { EuiInput as AngularInput } from '@ilecy/ensemble-ui/angular';
import { EuiValueAccessor } from '@ilecy/ensemble-ui/angular/forms';
import { EuiInput, EuiDatepicker } from '@ilecy/ensemble-ui/react';
import { useEuiField as useReactField } from '@ilecy/ensemble-ui/react/forms';
import { EuiInput as VueInput } from '@ilecy/ensemble-ui/vue';
import { useEuiField as useVueField } from '@ilecy/ensemble-ui/vue/forms';
import { h } from 'vue';
declare const angular: AngularInput;
angular.value = 'model';
// @ts-expect-error Angular text input expects a string
angular.value = 12;
export function ReactProfile() {
    const field = useReactField('eui-input', { value: 'model', onChange: value => { const text: string = value; void text; } });
    const date = useReactField('eui-datepicker', { value: new Date(), onChange: value => { const selected: Date | null = value; void selected; } });
    // @ts-expect-error Datepicker model cannot be a string
    useReactField('eui-datepicker', { value: 'bad', onChange: () => {} });
    return <><EuiInput {...field.fieldProps} /><EuiDatepicker {...date.fieldProps} /></>;
}
export function vueProfile() {
    const field = useVueField('eui-input', () => ({ value: 'model', onChange: value => { const text: string = value; void text; } }));
    // @ts-expect-error Slider model cannot be a string
    useVueField('eui-slider', () => ({ value: 'bad', onChange: () => {} }));
    return h(VueInput, { ...field.fieldProps.value, ref: field.ref });
}
void EuiValueAccessor;
