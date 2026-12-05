# EUI-7.05: Numeric and progress controls (v0.0.63)

## Existing contracts

- Slider and Progressbar take finite ratios in `[0, 1]`; finite out-of-range values clamp, non-finite values fall back to zero. Slider continues to emit the legacy `change` on each accepted pointer update and canonical `valueChange` only when the rounded two-decimal domain differs from the accepted value. Native form submission uses that same rounded domain; controlled mode remains parent-owned. Raw visual fill may retain finer-grained precision.
- Knob is a display-only meter in caller-supplied min/max units. It is not a draggable control. `isPercent` appends a percent sign to those units (it does not convert an arbitrary domain to a percentage). Invalid, degenerate, reversed or overflowing ranges render a zero-valued 0–100 meter; non-finite input uses the lower bound of a valid range.
- Progressbar is a determinate display-only indicator. There is no existing indeterminate API. NaN or absent numeric input is not an implicit loading signal; an indeterminate mode would require an explicit future API and visual design review.

## Changes

### Slider

Use Pointer Events on the existing track for mouse, touch and pen. Only primary, primary-button starts are accepted. A single pointer ID and `CleanupScope` own each drag. Window listeners belong to the host's document, not a global window; pointer capture is used when available. Release, cancellation, lost capture, lost mouse buttons, window blur, reset, interaction locks, removal and disconnect terminate the lifetime. Late callbacks and unrelated pointer IDs cannot change the active value. Focus is rechecked before installing listeners because consumer focus handlers can lock/remove the field. Malformed or zero-width geometry is ignored and extreme finite pointer coordinates clamp to the appropriate endpoint. RTL still follows inline-start fill. The track permits vertical page panning and pinch zoom using `touch-action: pan-y pinch-zoom`; horizontal drag is handled by the component. A touch down may update the value before the browser decides to cancel the gesture for vertical scrolling.

Keyboard increments use integer hundredths based on the published rounded domain (one hundredth for arrows, ten for Page Up/Down, endpoints for Home/End). Controlled writes, legacy event units, accepted form values, reset behavior and existing focus styling remain unchanged. No extra pointer events are emitted as component API events.

### Knob

A single validated range determines the visible text, ARIA and animation target. Out-of-range visible text is intentionally clamped to agree with the meter. Invalid path lengths and unavailable/throwing SVG measurement hide the progress stroke until geometry can be measured again. New/replaced paths and reconnection initialize from the latest accepted value. Animation retargets from the current rendered arc; a revision and captured path reject stale callbacks. Frame scheduling and cancellation belong to the host window. Missing frame scheduling or reduced motion snaps to the target; a change in motion preference is observed on the next animation frame. A zero ratio hides the round line-cap dot. Existing interpolation and SVG geometry are otherwise preserved.

### Progressbar

Use one normalized percentage for both width and `aria-valuenow`, suppressing binary floating-point representation noise using 15 significant digits. Preserve existing small/medium/large variants; unsupported runtime sizes fall back to medium. No new props, events, token names or dependencies. The only SCSS change in this release is the Slider touch-action rule; normal visual appearance and focus treatments are preserved.

## Validation

Run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, all four architecture verification commands, then `npm run build`, `npm run pack:check`, and `npm run test:browser:a11y` (requires an installed compatible Puppeteer browser or `EUI_BROWSER_EXECUTABLE`). The added source tests cover invalid geometry, pointer ownership, cancellation, reentrant focus/locks, RTL and controlled values, integer keyboard stepping, invalid meter ranges, interrupted animation, reconnection, replacement/invalid SVG measurement, reduced motion and determinate percentage/size normalization. The compiled smoke suite checks numeric indicator state and actual mouse events. Source fixtures exercise handwritten methods and mocked Stencil decorators, not generated custom elements. Physical touch/pen, scrolling gestures, multiple browsers and assistive technologies still need verification. No architecture baseline is regenerated.

## v0.0.64 pointer smoke-test follow-up

The reported compiled smoke test observed 25 rather than 75. Since 25 was also the initial value and the old drag began at that same value, the original assertion could not distinguish a missed pointerdown from a failed move or reversed geometry. The exact cause in the Windows build is not established by that output. The numeric stage now removes earlier tall fixtures, suppresses the native context menu only in the secondary-button test, checks real hit targets and computed direction, starts at 40, remeasures after focus, and asserts both down and move before release. Failures include direction, scheme, canonical events and a pointer trace. Slider requests focus without scrolling, checks that the original track still belongs to the host after focus, and observes owned pointer movement/release/cancellation in the window capture phase so downstream stopPropagation cannot swallow them. No changes to the direction formula, public API, styling or value ownership. A fresh compiled test on the reported browser remains necessary.


## v0.0.65 visual correction

The v0.0.56 padded interaction target used `background-clip: content-box`, which subtracts the block padding from the painted corner radii. The v0.0.58 keyboard focus rule also recolored the track blue and the fill with the normal text token (nearly black in some schemes). These two earlier style choices explain the visible defects, independent of the recent pointer arithmetic. The exact timing of the reported transient rendering, and an apparently missing second fill in the screenshot, are not established by the screenshot alone.

The accessible target remains the outer `.sld` element with the same width, hit area and pointer/keyboard handlers. A non-interactive `.sld--track` child carries the track background and radius and clips the existing fill, independently of target padding. Normal and pointer-hover dimensions remain unchanged. Keyboard focus expands the existing height motif to twice the resting height, uses a contrasting neutral track and preserves the normal fill token; there are no added normal-mode outlines or shadows. Forced colors retain system indicators. `styleValue` continues to style the outer target; use `--eui-slider-track`, `--eui-slider-fill` and `--eui-slider-radius` to style the visual track. Consumers relying on direct background/radius styling of the internal `.sld` element should migrate to these existing tokens. No public properties, events or tokens were added. Compiled-browser checks cover initial fill, target geometry, radius and focus color continuity. A fresh compiled build is still required for local acceptance.
