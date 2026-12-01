# CSS specificity and nesting (EUI-5.03)

This release is a targeted cleanup of C05, C08 and C09 from the Phase 5 audit, plus two related interaction-state conflicts. The approved v0.0.37 source is the baseline. No public component props, methods, events, markup, token registries or dependencies change. Retain EUI-5.02 ownership and all six portal identities.

## Measured source inventory

`npm run audit:css -- --summary` reports source rules, not compiled selectors or exact browser specificity:

| Metric | v0.0.37 | v0.0.38 |
|---|---:|---:|
| Stylesheets | 34 | 34 |
| Maximum source selector depth | 7 | 5 |
| Rules at depth >= 4 | 215 | 194 |
| Important declarations | 50 | 47 |
| Stepper maximum depth | 7 | 2 |
| Literal dimensions | 183 | 183 |
| Semantic declarations | 173 | 173 |
| Component hook declarations | 189 | 189 |

Five stylesheets change: Stepper, Calendar, Input, Paginator and the global theme. The counts are diagnostics, not an obligation to remove all nesting or all important declarations. The new regression budget is limited to these five sheets.

## Stepper

Move role selectors out of the deeply nested `.stp`/`.step` source structure. Preserve their expanded match paths and geometry. The artwork rule now uses `eui-stepper .stp .step .top :where(.checkbox-icon eui-icon) svg`, lowering specificity from (0,4,3) to (0,3,2) while keeping the required ancestor path. This deliberately makes targeted consumer artwork overrides easier; applications with conflicting custom rules should review the cascade. All existing role classes remain present. The last-step connector and vertical orientation rules retain their selectors and values.

The previous `.bottom:hover` cursor outranked the disabled/readonly rules. Both locked cursor selectors now include `.step` and appear after hover. Disabled takes precedence if both flags are set. Background hover treatment remains unchanged in Stepper; this task corrects the misleading pointer only, without altering click logic or making an accessibility claim.

## Input

The compact clear icon previously used `:where(eui-input) > .input-wrapper.compact .input .icon-bar > eui-icon.clear-button` with specificity (0,5,1). The rule now places `.icon-bar` inside `:where()` for (0,4,1). It still outranks the normal icon-bar rule (0,3,1) and keeps the direct-child constraint. Existing compact input padding, number actions, loading animation, password controls, focus/validation precedence and 24px default clear square are retained. The general compact icon rule remains for existing consumer content; no new generic overrides are introduced.

## Calendar Day/Week

The `.event.event-pack`, `.event:not(.event-pack):hover`, alternating event states and `.event .event-title` rules are explicit siblings inside the existing `.day-cell` scope. Nested scrollbar pseudo-elements, event-pack children, scheme mixins, declaration order and values are kept. A source expansion comparison reproduced all 240 declaration runs (including scheme branches) in the approved and new Calendar stylesheet identically. This comparison is not a substitute for the installed Sass compiler. No event geometry calculation, layout token, DOM creation or Datepicker ownership is changed.

## Paginator

The enabled hover rule explicitly excludes `.pg--disabled`, `:disabled`, and `[data-eui-readonly="true"]` roots, along with `.separator` and `.disable` items. Its root gate is zero-specificity. Boundary arrow cursor and background overrides no longer need `!important`. Locked root items have a default cursor even in the light scheme; readonly retains its existing cursor rule. Disabled and readonly items no longer show the interactive hover highlight. Active page, focus, disabled arrow SVG fill, dark disabled color and the root transition contract are retained. This is an intentional state-cascade correction rather than strict visual parity for locked hover.

## Autofill migration

The autofill rule remains in `packages/core/theme/global.scss` because the existing library intentionally applies it at global load time. Instead of matching every native `input:-webkit-autofill`, it now requires the real native input inside EUI Input (`eui-input > .input-wrapper > .input > input`) or an explicit native opt-in:

```html
<input class="eui-autofill" autocomplete="email" type="email">
```

The opt-in marker has zero specificity and retains the prior autofill behavior. All four prior states and light/dark branches remain. The redundant earlier `-webkit-text-fill-color: inherit !important` is removed; the later neutral text fill always won within that rule. Ordinary inputs now keep browser/application-owned autofill styles. Applications intentionally relying on the old global behavior should add the opt-in class. Browser-native autofill UI, password manager integration and full accessibility remain separate checks.

## Conventions for future cleanup

- Prefer explicit role paths and visible state order to excessive Sass nesting. Keep owner guards and direct-child constraints where appropriate; reducing specificity must not broaden ownership unintentionally.
- Exclude incompatible states from interactive selectors rather than adding blanket important overrides. Preserve important declarations for browser autofill, existing icon paint and other proven cases until they can be tested with real components.
- Do not flatten Sass merely to reduce a metric if it increases complexity or changes compiled output. Compare selector matches, declaration order, scheme conditions and state precedence.
- Keep semantic and component hook fallbacks unchanged during specificity work. Shared mixins, further token migration, responsive sizing and RTL remain 5.04–5.07.

## Validation

Run `npm run audit:css -- --summary`, `npm run verify:tokens`, `npm run verify:api`, `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check`. Expect 302 registered regression tests with no skips in an installed environment. `css-specificity.test.mjs` adds six source/fixture groups and one real Sass emitted-selector test.

Local preliminary testing used a temporary source expansion and Chromium fixtures (12 OS/appearance/direction combinations), covering Stepper horizontal/vertical, normal/locked/compound states, Input compact/normal with loading/validation/native focus, Paginator item and boundary hover, packed Calendar events and forced native autofill pseudo-states. 97,260 individual computed-property/state assertions passed. These are fixture comparisons, not complete framework or Stencil integration tests. Forced autofill is not a real credential-fill workflow. No browser dependency is added to the repository. The local environment lacks Dart Sass and full build tooling, so the two Sass regressions need the installed environment. Verify real controls in the four showcases, particularly compact clear icon, Calendar Day/Week events, Stepper locked hover, Paginator locked/boundary hover, and a real autofilled EUI Input alongside ordinary native inputs.

Remaining important declarations, deeper nesting outside the targeted sheets, nested/slotted component boundaries, broader specificity policy and native CSS compatibility will be reviewed as appropriate in subsequent phases. No blanket important removal or Shadow DOM migration is performed here.
