import { type Components, type CalendarEventType, type CheckboxValue, type EuiInputCustomEvent } from '@ilecy/ensemble-ui';
import { EuiInput, defineCustomElement } from '@ilecy/ensemble-ui/components/eui-input.js';
import { defineCustomElement as defineButton } from '@ilecy/ensemble-ui/dist/components/eui-button';
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type { JSX } from '@ilecy/ensemble-ui/components';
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

// Metadata is a type-only entry; consumers may feature-detect the additive data.
import type { EnsembleUIManifest, ManifestTypeDescriptor, ManifestInteractiveReference } from '@ilecy/ensemble-ui/metadata';
declare const manifest: EnsembleUIManifest;
const property = manifest.components['eui-button']?.props.find(p => p.name === 'size');
const descriptor: ManifestTypeDescriptor | undefined = property?.documentation?.declaredType
  ? manifest.typeCatalog?.[property.documentation.declaredType] : undefined;
const recipe: ManifestInteractiveReference | undefined = manifest.interactive?.['eui-button'];
if (descriptor?.kind === 'union') descriptor.types.forEach(t => { if (t.kind === 'literal') void t.value; });
void [manifest.packageVersion, recipe?.controls, recipe?.recipe.node];
// @ts-expect-error a reference requires a catalog name
const badDescriptor: ManifestTypeDescriptor = { kind: 'reference' };
void badDescriptor;
