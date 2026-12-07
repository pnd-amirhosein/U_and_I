import { type Components, type CalendarEventType, type CheckboxValue, type EuiInputCustomEvent } from 'ensemble-ui';
import { EuiInput, defineCustomElement } from 'ensemble-ui/components/eui-input.js';
import { defineCustomElement as defineButton } from 'ensemble-ui/dist/components/eui-button';
import { defineCustomElements } from 'ensemble-ui/loader';
import type { JSX } from 'ensemble-ui/components';
declare const field: Components.EuiInput;
field.value = 'hello';
const input = new EuiInput(); input.value = 'test';
const check: CheckboxValue = 'partial'; const events: CalendarEventType[] = [];
const jsx: JSX.EuiInput = { value: 'test' };
declare const event: EuiInputCustomEvent<string>;
const value: string = event.detail;
void [defineCustomElement, defineButton, defineCustomElements, check, events, jsx, value];
// @ts-expect-error a number is not a text input value
field.value = 42;
// @ts-expect-error a boolean is not a checkbox state
const wrong: CheckboxValue = true;
void wrong;
