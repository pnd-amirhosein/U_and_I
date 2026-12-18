# React wrappers and Forms (EUI-9.05)

The historical notes below describe their original releases. Phase 11 subsequently exercised actual React Hook Form and React hydration in representative React 18/19 profiles. Final same-artifact acceptance after later changes remains open. See [current installation guidance](../installation.md) and [SSR boundaries](SSR-AND-HYDRATION.md).

## Installation and ownership

Use the existing generated `@ilecy/ensemble-ui/react` wrappers and global `@ilecy/ensemble-ui/styles.css`. Do not also initialize the lazy loader for the same document. `@ilecy/ensemble-ui/react/forms` is an optional ESM entry, with React as a peer; it does not register components, import wrappers or add a form-library dependency. Handwritten sources are under `packages/framework-forms`, outside Stencil's deleted/regenerated wrapper directory. `build:react` compiles both targets.

## Controlled hook

```tsx
import { useState } from 'react';
import { EuiInput } from '@ilecy/ensemble-ui/react';
import { useEuiField } from '@ilecy/ensemble-ui/react/forms';

function Profile() {
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const field = useEuiField('eui-input', {
    value: name,
    onChange: setName,
    onTouched: () => setTouched(true),
  });
  return <form onReset={event => {
    event.preventDefault();
    setName('');
    setTouched(false);
  }}>
    <EuiInput {...field.fieldProps} nativeAttrs={{ name: 'name', required: true }} />
    {touched && !name && <span>Enter a name.</span>}
    <button type="button" onClick={() => void field.focus()}>Focus</button>
    <button type="reset">Reset</button>
  </form>;
}
```

The hook is intentionally stateless with respect to the model. React owns the accepted value; `onChange` is a request, and the caller can accept, reject or transform it. Do not separately subscribe to `onValueChange` for the same model or overwrite `ref`, `value`, `disabled` or `valueMode` after spreading the returned props. One hook per rendered control, stable hook order, matching tag. Do not switch a mounted control from uncontrolled to controlled: the core establishes its ownership on initialization. Remount to change that mode.

Six controls receive `valueMode="controlled"`: Input, Textarea, Checkbox, Radio Group, Slider and Toggle. The five selection/color/date controls infer ownership from a defined `value`; use null for empty Dropdown, Autocomplete or Datepicker, [] for Chips and a valid hex string for Color Picker. Undefined selection is normalized to null. The callback validates canonical event shape and ignores undefined, malformed values, nested events, disabled/readonly fields and disposed refs. It does not write the draft to the element. Keep array/object/Date values immutable and replace references for changes. No JSON serialization is performed by the hook.

| Tag | Domain type |
|---|---|
| Input / Textarea | string |
| Dropdown / Autocomplete | unknown (narrow to the application's item type; null = empty) |
| Chips | unknown[] |
| Datepicker | Date or null |
| Checkbox | 'null', 'false', 'partial', 'true' |
| Radio Group | string or null |
| Slider | finite number, 0 to 1 |
| Toggle | nonnegative integer index |
| Color Picker | hex string (canonical requests use six digits) |

`onTouched` fires on leaving a field's DOM/focus boundary, including an open aria-controls-linked portal; a microtask checks final focus. It is not a one-shot dirty flag. The consumer owns touched, validation, disabled and reset state. `focus()` prefers the native component's public setFocus method; otherwise it attempts a rendered keyboard target. Native FormData uses the core's separate serialization. A native reset alone does not reset React state. For reset use application state (and form-library reset if appropriate).

## Existing wrappers and external form libraries

Direct `value` / `onValueChange` binding remains supported; no generated wrapper code changed. For React Hook Form or similar controlled libraries, place the hook in a dedicated field component (not inside a render callback), pass the controlled field value and field.onChange, call field.onBlur from onTouched, and reset through the library's model. Expose field.focus to the form library's focus management where needed. Narrow unknown selection values at the application boundary. No React Hook Form package is installed and this integration pattern is not a certified third-party adapter.

## Verification

After `npm run build`, `npm run pack:check`, and `npm run sync:react` from the library, run `npm run test:react:forms`. The explicit sync command invokes the existing live-link utility and replaces the local ensemble-react/node_modules/@ilecy/ensemble-ui path with a link to the current source. It does not install dependencies. The diagnostic requires the consumer dependencies already installed. It opens a separate Vite diagnostic page using the existing React dedupe config, actual compiled wrapper entry and new Forms entry. No production showcase entry is replaced. It checks eleven values, representative real Input/Dropdown interactions, slots, object/callback forwarding, native serialization, focus, synthetic canonical event requests, disabled/reset and StrictMode teardown. Synthetic events test only the adapter boundary, not every native control interaction. A local `npm run build` in ensemble-react additionally typechecks the fixture and builds the normal showcase.

Source tests exercise typed domain guards, focus boundaries, event ownership and listener disposal. These are not real React lifecycle tests. Fresh Stencil compilation, actual React 18/19 consumer execution, independently packed installation, SSR and third-party form-library compatibility require local validation. The locked showcase is React 19; peer range remains 18/19. No core, generated wrapper, style or dependency changes. Phase 8 size budgets are unchanged; new exports add two unique targets (expected 104 in a complete build). Review the new package report at Phase 9 closure.

## v0.0.84 follow-up: linked fonts and shadow focus

Vite's filesystem allow list retains the detected workspace root and explicitly permits the sibling library's canonical `dist/ensemble-ui/fonts` directory for the linked showcase. Filesystem strictness and deny rules are not disabled. No font or publication rule changes. The browser fixture checks a concrete rendered selector for every field in its light or open shadow root; failure reports include per-field registration, connection and render state. Checkbox renders inside an open shadow root, so `focusField` now searches that root when present and the fixture checks both the document's active host and its shadow root's active keyboard target. Rebuild React Forms (`npm run build:react`) after applying this fix; the linked showcase then consumes the updated output. No change to Stencil components or generated wrappers. Full compiled React execution still requires the installed consumer dependencies.
