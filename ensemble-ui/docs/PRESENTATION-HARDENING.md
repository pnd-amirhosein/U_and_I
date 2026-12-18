# EUI-7.07: Presentation and compatibility review (v0.0.67)

## Existing contracts and changes

| Component | Reviewed behavior and correction |
|---|---|
| Badge | All declared types and colors stay unchanged. Unknown values resolve to `blank` / `primary` without mutating the caller's props. |
| Button | All declared sizes, variants and modes stay unchanged. Runtime fallback is `md` / `primary` / `normal`. Native submit/reset types and existing interaction locks are preserved. Icon-only actions still need a consumer-provided accessible name. |
| Card | Valid orientations and modes retain the same classes, image structure and slot. Missing images use `none`; actual URLs are quoted/escaped for CSS string syntax. Invalid orientation/mode use vertical/classic defaults. Existing style forwarding is preserved. |
| Empty State | Nonblank string labels render delegated Button actions. They explicitly use `type=button`, not the native implicit submit type. Old handlers reject changed labels. Icon artwork is decorative; meaningful message text remains consumer-owned. |
| Feed | Keep all four layouts; malformed non-array datasets and non-record entries are ignored. Unknown modes use timeline. Missing/invalid dates render no fabricated timestamp or duration; reversed career dates retain valid date endpoints but omit duration. Invalid nested career rows are ignored. Scalar labels are rendered as text. Decorative icon and avatar treatment remains consistent. |
| Icon | Trusted registry lookup checks own entries; unsupported type falls back to micro. Unknown name retains the existing “Icon not found” fallback, with the same native attribute filtering as valid artwork. Host-owned role/focus remains authoritative. Existing paint and brand asset geometry are unchanged. |
| Stat | Render directly from the supplied record rather than mutating redundant state in render. String, finite numeric, boolean and bigint values display as text (including zero and false). Nullish, nonfinite and unsupported object values render blank; non-record datasets render no rows. Default orientation is horizontal. |
| Checkbox | Valid four-state values retain their appearance and native/Angular semantics. Invalid values display the null state without overwriting the accepted prop. Cycle only through valid unique states in supplied order; malformed/empty state arrays do not emit. |
| Toggle | Ignore malformed/non-record options; preserve original source indices in canonical events and native form values. Reject invalid indices and obsolete rendered option callbacks. Map selected island geometry and keyboard focus to the rendered valid items. Preserve controlled value and legacy notification contracts. |
| Shared style parsing | Non-string runtime values safely return undefined; valid declaration parsing unchanged. |

No public decorated property, event, method, CSS stylesheet, customization token or dependency has changed. Valid visual classes and DOM structure are preserved, aside from intentional omission of invalid/missing content and the decorative icon semantics. No additional framework adapter is introduced.

## Deliberate compatibility boundaries

- Button's native type behavior is not changed globally. Applications that intentionally submit a form through an Empty State action should do so in their action listener; the delegated button no longer submits implicitly.
- The new display record checks support ordinary object-shaped data, including class instances with the usual object tag. They are not a sandbox for hostile proxies, arbitrary getters or malicious application objects. Stat is a scalar display, not an arbitrary JSX/VNode renderer. Feed continues to use JavaScript date-string parsing for supplied strings and existing relative-duration units; no new locale/date format contract or ongoing-career inference is added.
- Invalid runtime values use existing defaults; caller properties are not silently rewritten. CSS URL quoting prevents malformed unquoted CSS expressions but does not validate remote URL trust, availability, CSP or content.
- Data arrays should be replaced to trigger Stencil reactivity. No deep mutation observer, focus redesign, new styles or new layout modes. Radio and Radio Group retain the Phase 6 native ownership/keyboard contracts; dynamic slotted membership and nested groups need broader compiled-browser verification.

## Validation

Run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run verify:css`, `npm run verify:tokens`, `npm run verify:api`, `npm run verify:accessibility`, `npm run build`, `npm run pack:check`, then `npm run test:browser:a11y` with an installed Puppeteer browser. The 15 new regression groups exercise source methods and JSX using the existing fixture loader. New compiled smoke scenarios check Empty State actions in a real form, Feed invalid-date handling, Stat updates and Toggle source-index submission. They require a fresh Stencil build; they have not been run against a newly compiled library in the release authoring environment. See the Phase 7 report for the complete review and deferred validation.
