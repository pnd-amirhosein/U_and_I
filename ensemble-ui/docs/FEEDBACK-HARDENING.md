# EUI-7.06: Feedback, overlays and transient states (0.0.66)

## Compatibility boundaries

This mission builds on the approved 0.0.65 baseline. No decorated public API,
CSS, design token, native form schema, dependency or framework adapter changes.
Dialogue is an inline message panel, not a modal, and owns no visibility or
application action lifecycle. Consumer code still owns Snackbar `open` and
Color Picker controlled `value`. No new animation or interaction design.

## Snackbar

- Timer revisions make canceled or already queued callbacks harmless when a
  notification closes, reopens, changes duration or disconnects.
- Nonfinite and nonpositive durations remain persistent. Positive durations
  above the signed 32-bit timer limit are capped at 2,147,483,647 ms (~24.9
  days), preventing timer overflow from causing almost immediate dismissal.
- Hover/focus pauses and a full-duration restart on exit are retained.
  Hidden/disconnected mouse-enter events cannot pause a future lifetime.
- Dismissal remains a single request per open lifetime; only the consumer
  changes `open`. Reconnection starts a new lifetime.
- Clear interaction flags before restoring focus to avoid overwriting a
  synchronous reopen's state. Unsupported variants render as `info` without
  rewriting consumer properties.

## Dialogue

Unsupported variants use the original primary icon/class. Blank or malformed
headings no longer serve as the accessible name; an explicit consumer label
or the existing localized fallback is used. Body/footer slots and consumer
roles remain unchanged.

## Color Picker

- Validate hex before converting to HSV or confirming. Existing accepted-color
  fallback and three/six-digit hex support remain.
- Dispose old editor and its scoped resources before emitting legacy `changed`
  and canonical `valueChange` in that order. A synchronous listener can reopen
  without the old confirmation removing the replacement. The canonical event
  still occurs only for a changed value.
- Copy feedback appears only after a successful clipboard write for the
  current accepted color. Pending writes, replaced writes, disabled controls,
  changed accepted values and disconnected controls cannot publish obsolete
  success feedback. The existing 700 ms feedback interval starts on success.
  Clipboard failures are logged; no new visible error UI is introduced.
- Create detached editor and attach outside-click/drag listeners in the host's
  owning document. Mouse-only color area/hue dragging remains mouse-only;
  keyboard channel editing is unchanged. Secondary buttons, disconnected
  geometry, nonfinite coordinates and canceled drag callbacks are ignored.
- Preserve accepted values, native submission/reset, and readonly copy.

## Shared positioning

The existing request generation and first-position callback remain. When an
observer update or current measurement notices a detached anchor, a connected
popup is hidden; a later successful observation can restore visibility.
Synchronous theme/observer setup failure hides the popup, disposes registered
resources and invalidates pending measurements. An error is logged, and the
component still owns closing/reopening its editor. Normal measurement rejection
continues to permit retry. This is not a continuous DOM-detachment observer,
and does not change public popup ownership or focus policies.

## Validation

Run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, all four
architecture gates, then `npm run build`, `npm run pack:check` and
`npm run test:browser:a11y` against freshly compiled output. The new source
regressions exercise obsolete callbacks, duration overflow, clipboard outcomes,
reentrant confirmation, malformed data, owned document dragging, and partial
positioning setup failure. Source fixtures mock Stencil and Floating UI and are
not equivalent to a compiled custom-element or assistive technology test.
