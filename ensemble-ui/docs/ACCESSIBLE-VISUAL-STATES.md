# Accessible visual states and motion (EUI-6.09)

Release 0.0.56, based on approved 0.0.55.

## Visual state contracts

The existing semantic token registry remains authoritative. Default selection, popup-hover, status, muted, accent and validation foregrounds were reviewed against their intended default surfaces in both schemes. The tested normal-text pairs reach 4.5:1; the tested focus color reaches 3:1 against the default surface. These are targeted palette checks, not whole-library WCAG conformance or guarantees for consumer-defined colors, gradients or arbitrary backgrounds. Button resting, hover and active filled-variant defaults are also checked. Filled green, amber and red buttons use dark text where needed, while blue uses white. Outline/text Button defaults use variant shades for readable text; the variant color hook still controls fill/border, but no longer directly sets resting outline/text foreground. Review custom theme overrides for contrast.

Selected navigation and options retain underline markers. As of v0.0.58, keyboard-active options use the same hover background and foreground as pointer hover; no extra normal-mode outline. Input and Textarea (including their compound consumers) change the existing field border through focus-within without changing its width; invalid fields retain dashed borders while focused and keep existing error messages and icons. Icon actions use their own background highlight. Checkbox and Button use their existing border; grouped Radio, Toggle and navigation use a background highlight; Slider changes its track/fill. The Color Picker preview focuses the existing outer border; its copy action has a separate background cue. Native standalone Radio and color range controls retain focus indicators where a border-only cue is unsuitable. Forced-colors mode retains system focus indicators. The tested palette pairs do not guarantee visibility on every arbitrary consumer surface; verify actual rendered states. Compact Checkbox and Slider keep their visual size variants while reserving a 24 CSS-pixel interaction area; Breadcrumb actions also reserve minimum dimensions. This is a targeted improvement rather than a complete target-size audit.

## Motion

Additional controls and body-mounted menus suppress nonessential transitions when `prefers-reduced-motion: reduce` is active. Decorative spinner rotation stops without hiding the loading indicator. Knob snaps to its accepted value when reduced motion is requested, including during an active animation. Existing open/closed state, position, focus and event behavior remain authoritative. Ordinary-motion styles remain enabled.

## Chips preview

The outer chip flex item, rather than only its text, has a bounded inline width. Preview pills wrap as whole items into a clipped single-row container. Very narrow preview containers hide the pills rather than show an unusable sliver. The idle editor reserves compact space; the counter and disclosure remain independent. Full labels and all accepted selections remain available in the selected-items menu. Visible count depends on available space, label width, font and scale. No selection event or value changes.

## Showcase and framework plan

The Angular wrapper, Angular native-element, React and Vue showcase link buttons are ordered alphabetically by label. Their routes, actions and variants are unchanged.

The native forms layer is framework-independent. Angular's opt-in value accessor remains unchanged. Phase 9 React (9.05) and Vue (9.06) wrapper work should establish idiomatic controlled values and typed adapters, with optional React Hook Form and Vue validation-library examples. React uses canonical valueChange events and controlled props; Vue should bridge modelValue and update:modelValue. Both need composite touched boundaries, reset and disabled behavior, typed domain values, and real compiled consumer tests. No React/Vue forms API is shipped in this release.

## Verification

Run `npm run verify:css`, `npm run verify:tokens`, `npm run verify:api`, `npm run audit:accessibility -- --summary`, `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check` with installed dependencies. Review Chips in LTR/RTL, light/dark/system, narrow widths and scaled fonts; compare selected counter/menu, typing, removal, keyboard and popup behavior. Check focus indicators, filled/outlined Button variants, error states, forced colors and reduced motion in the real showcases. Preserve both approved architecture baselines; the new Tree selectors are owner-scoped and the test checks their presence.
