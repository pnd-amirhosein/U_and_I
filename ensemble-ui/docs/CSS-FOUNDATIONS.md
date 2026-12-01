# Shared styling foundations (EUI-5.04)

Version 0.0.39 (comparison-test hotfix in 0.0.40). Based on the approved 0.0.38 source; no core runtime or public component API changes.

## Design

Two internal, declaration-only Sass modules share exact existing declarations. They emit no CSS until included. Each stylesheet owns its selectors, state rules, animations, local variants and `scheme.dark` branches. Do not use global utility selectors, Sass `@extend` or component-specific hooks inside these shared modules.

| Module / mixin | Consumers | Responsibility |
|---|---|---|
| `popup.shell` | Autocomplete, Dropdown, Chips (both menus) | 15 ordered surface, border, list, size, typography and transition declarations |
| `popup.visible` | Same | Existing visibility transition |
| `popup.item` | Same | Padding and cursor |
| `popup.selection-row` | Dropdown, Chips only | Flex row, reverse direction, alignment and gap |
| `popup.item-hover` | Autocomplete, Dropdown, Chips | Existing hover colors |
| `popup.dark-surface` | Same | Dark surface and text, included at the original scheme sites |
| `textControl.icon-action` | Input, Textarea | Five icon sizing and interaction declarations |
| `textControl.number-controls` | Input, Textarea | Three number-control layout declarations |
| `textControl.alert` | Input, Textarea | Eight alert position, layout and typography declarations |

Use these literal imports from current component directories:

```scss
@use "../../../packages/core/theme/color-scheme" as scheme;
@use "../../../packages/core/theme/popup" as popup;

.eui-dropdown-suggestions {
    @include popup.shell;
    &[style*="visibility: visible"] { @include popup.visible; }
    & li {
        @include popup.item;
        @include popup.selection-row;
        &:hover { @include popup.item-hover; }
    }
}
@include scheme.dark {
    .eui-dropdown-suggestions { @include popup.dark-surface; }
}
```

This abbreviated example omits the component-owned selected artwork rules. Use `text-control` as `textControl` for the text-control mixins. The files are `_popup.scss` and `_text-control.scss`; imports use the extensionless paths and explicit aliases. Keep each shared mixin as a uniquely named, literal declaration list with no parameters, nested rules, Sass variables or interpolation. Shared token references were primitive-only in v0.0.39. As of EUI-5.05, registered semantic roles are supported and validated at each inclusion site. Component-specific hooks remain prohibited in shared mixins. No new dependencies.

## Preserved behavior

All 24 include sites replace contiguous declaration runs. Expanding them back into the five component sources reproduces the complete v0.0.38 ordered PostCSS trees (excluding comments and whitespace), including selector lists, priorities, variables and scheme gates. Autocomplete does not gain Dropdown/Chips flex rows or selected SVG rules. Chips' selected-menu sizing and dark branch ordering remain untouched, including the redundant legacy dark declaration retained for exact parity. Input compact clear/loading size and Textarea's resize and icon-bar geometry stay local. The six popup identities remain unchanged. No token values, runtime code or markup of core components changed.

The source CSS audit now reports 36 sheets (29 component), 1,899 authored declarations, 194 deep rules and 47 important declarations. It counts shared declarations once; it is not a compiled CSS size or cascade metric. The source token audit likewise counts physical references. `verify:tokens` checks primitive references and explicit shared-module imports and includes; EUI-5.05 extends that check to semantic fallback context. The metadata extractor expands only actually included declaration mixins from the two known modules before scanning token references. It does not recursively resolve arbitrary Sass import graphs, dynamic names or parameters. Manifest shape and the 199 registered customization names remain unchanged.

## Showcase disclosure

All four framework templates wrap the existing theme editor and live preview in a native `<details>` / `<summary>` disclosure, initially closed. The summary remains visible with a browser disclosure marker and keyboard focus styling. There is no framework-managed `open` state, no conditional mounting, and no new controller. Closing only hides the contents, preserving the existing model, applied token styles, selected scheme, and native form drafts. Reopening restores the controls; route navigation retains the existing app-level playground lifetime. A page refresh starts collapsed again and retains the previous non-persistent theme behavior. The opened editor uses the existing full-height content rather than a nested scrolling viewport.

## Verification

Run `npm run verify:tokens`, `npm run verify:api`, `npm run audit:css -- --summary`, `npm run test:tooling`, `npm run test:unit`, `npm run typecheck`, `npm run build`, and `npm run pack:check`. Six new regression groups cover declaration-only ownership, popup variations, text-control variations, selective expansion and malformed mixins, strict token validation and real Dart Sass output equality. The last requires installed Sass. The v0.0.40 hotfix adds a seventh regression group and normalizes comment-only or empty ordinary style rules in the compiled comparison, because the in-place expansion strips comments before Sass compilation. The comparison retains nonempty selectors, declarations, priorities, order, at-rule and keyframe structure. Source comparison against the approved baseline additionally verifies all five ordered trees and unchanged per-sheet token references. Source tests are not a compiled Stencil or framework integration run.

In each showcase, check that the panel starts collapsed, opens by click or keyboard, and closes without losing the active scheme or overrides. Apply a preset, edit but do not submit a token value, close and reopen; the draft and applied theme should both persist. Verify that navigation remains accessible and that reopening at mobile width does not overflow. Compare suggestion menus, selected chips, Input icons and alerts, and Textarea resize in both light and dark modes. Browser fixture checks exercise the actual disclosure markup and shell CSS, compiled playground models and runtime helpers with representative controls, not freshly built framework applications.


## EUI-5.06 responsive update

The shared popup shell now includes border-box and viewport width/height constraints (17 declarations), and its item mixin allows long text to wrap. Input and Textarea retain their five common icon-action declarations, with independent responsive size declarations at the inclusion sites. See `CSS-RESPONSIVE.md` for the intentional layout differences from the v0.0.39 baseline.
