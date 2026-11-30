# EUI v0.0.23 — Validation contracts (EUI-3.06)

## Scope and compatibility

Input and Textarea are the existing controls exposing the shared `Validation` and `Alert` contracts. Their public `validation`, `alert`, value ownership, legacy events and `valueChange` payloads are retained. The selection controls' internal text inputs are not domain validators: required selection, array cardinality, date bounds and other form integration are not introduced here.

| Additive property | Type | Default | Meaning |
| --- | --- | --- | --- |
| `invalid` | boolean | false | External error; false does not override a failing local rule. |
| `errorMessage` | string (optional) | undefined | Overrides error text when invalid; empty string hides the error message, not the invalid state. |
| `validationDisplay` | `'immediate' \| 'blur'` | `'immediate'` | Show local feedback immediately or only after the first enabled blur. |

HTML attributes use `invalid`, `error-message`, and `validation-display`. Angular uses `[invalid]="hasError"`, `[errorMessage]="serverError"`, and `validationDisplay="blur"`. React/Vue use the generated wrapper property names; DOM clients can assign the properties directly. Use boolean property binding in Angular; do not use `invalid="true"` on typed wrappers.

## Evaluation and presentation

`ValidationResult` is `{ valid: true } | { valid: false; message?: string }`. `evaluateTextValidation()` wraps the unchanged `validateText()` rule evaluator. Built-in rule precedence is required, minLength, maxLength, pattern, custom. `custom` is a synchronous `(value: string) => boolean | string`; true succeeds, false fails, and any string (including `''`) fails with that message. Regular expression behavior is unchanged. Consumer callback exceptions are not swallowed; async callbacks are not supported.

The initial accepted value now receives validation, including legacy mutable controls. Previously those controls could initially show success without evaluating rules. Subsequent evaluation runs on accepted value updates, local input/clear/step operations, replacement of `validation`, and enabled blur. Rejected controlled requests do not validate the proposed value. External assignment is still silent. Local writes use a synchronous watcher guard so each local action evaluates once. Pass a new rule object when rules change; in-place mutation is not observed. Keep callbacks synchronous, pure and inexpensive. No validation event or public imperative method is introduced in this release.

`validationDisplay="blur"` is a display policy, not a delayed callback policy: rules still evaluate while typing. The first enabled blur reveals local feedback; subsequent accepted values update feedback live. The reveal state persists for the component instance. External `invalid=true` always displays immediately. A disabled blur does not reveal local feedback, but legacy blur dispatch is preserved. Disabled/readonly controls still accept and validate external value assignments.

Error text precedence: `errorMessage` (including empty string), visible custom rule message, configured danger `alert.message`, then the default error. Valid local values may show a configured success alert. A failed rule now shows danger even if the configured alert is success; the success configuration is not lost and returns when valid again. Clearing an external error never erases a local error. Validation never mutates the supplied alert or rule object. Visible errors set native `aria-invalid="true"`; other explicit native ARIA values are preserved when there is no visible error. Native constraint validation and accessible message association are deferred.

## Examples

```ts
readonly usernameRules = {
    required: true,
    minLength: 3,
    custom: (value: string): boolean | string =>
        value !== 'admin' || 'Choose a different username.'
};
serverInvalid = false;
serverError: string | undefined;
```

```html
<eui-input
    [validation]="usernameRules"
    validationDisplay="blur"
    [invalid]="serverInvalid"
    [errorMessage]="serverError">
</eui-input>
```

The external error is owned by the application; clear it when appropriate (e.g. after a new server response). Do not pass `custom: checkMate(value)`; pass `custom: checkMate` or an arrow callback. The four showcase examples now pass a stable callback-containing object and begin with a valid value. Clearing the sample demonstrates recovery from error to success.

## Verification

Run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check` from ensemble-ui. Rebuild generated adapters before compiling all sibling showcases. Verify custom error recovery, external error clearing, blur feedback, controlled rejection, and disabled/readonly programmatic updates. The permanent source-fixture suite adds 16 tests (two helper tests plus seven per text control). Fixtures execute handwritten methods and inspect JSX; they do not substitute for generated custom element or framework/browser tests.
