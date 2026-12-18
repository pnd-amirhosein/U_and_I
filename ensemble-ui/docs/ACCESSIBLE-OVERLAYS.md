# Overlay and feedback accessibility

EUI-6.06 · v0.0.51 · Baseline: approved v0.0.50.

## Dialogue: inline panel, not a modal controller

`eui-dialogue` continues to render the existing header, body and footer slots. Its default internal role is `group`, named by a stable heading ID (or an English/Persian fallback if the heading is empty). A consumer can provide a name/description; the public host ID is not duplicated on the panel. Decorative variant icons are hidden from assistive technology. An explicit consumer role on the host is not duplicated on the internal panel. Explicit `nativeAttrs` roles continue to be honored; `aria-modal` is forwarded to the panel only for an explicitly supplied dialog/alertdialog role.

An inline message does not trap focus, make the page inert, or claim modality. For a truly modal interaction, the application should use a native `<dialog>` with `showModal()` and `close()` (or its existing modal implementation), provide an accessible name, choose initial focus, and own Escape, dismissal and focus restoration. The slotted panel is compatible with that composition. EUI does not manage a global modal stack or install an unconditional trap.

```html
<button id="open-confirm">Confirm action</button>
<dialog id="confirm-dialog" aria-label="Confirm action">
  <eui-dialogue headerMessage="Confirm action" variant="warning">
    <div slot="body">Do you want to proceed?</div>
    <form slot="footer" method="dialog">
      <button value="cancel" autofocus>Cancel</button>
      <button value="confirm">Confirm</button>
    </form>
  </eui-dialogue>
</dialog>
<script>
  const dialog = document.getElementById('confirm-dialog');
  document.getElementById('open-confirm').addEventListener('click', () => dialog.showModal());
</script>
```

The native dialog owns its modal behavior; this example requires a browser with native dialog support.

## Snackbar

- Stable `status` (polite) and `alert` (assertive for danger) announcement regions are separate from the animated panel. They contain the header/message only while open, after the initial render. No focus is moved on opening. Decorative icons are not announced.
- The closed visual panel is inert and hidden from assistive technology while retaining its opacity/transform transition. The existing dismiss button is a native-backed EUI action with English/Persian visible text.
- A positive finite `awakeTime` retains the established duration; `0` (or a nonpositive/nonfinite duration) disables automatic dismissal. Hovering or focusing within the panel suspends the timer. Leaving both restarts a full interval, not the remaining interval. Changing the duration reschedules it. A dismissal request emits at most once per open cycle; the parent must still set `open=false`.
- If a parent closes the panel while focus is inside it, restore the remembered, still-connected external focus target when usable; otherwise blur the hidden action. Never move focus back after the user has left the panel. Disconnect cancels pending timers.
- For important information, errors, or actionable notifications, prefer `awakeTime=0` with `dismiss=true`, or provide equivalent persistent information elsewhere. The legacy 1000 ms default is intentionally retained rather than silently changing the API contract. This is not a claim of WCAG timing conformance for all consumer usage.

## Color Picker

- The existing preview becomes a named keyboard action with current accepted hex, `aria-haspopup=dialog`, expanded state and a popup relationship. Copy remains available in readonly mode; disabled mode excludes all component actions from the keyboard order. Full mode offers one keyboard copy target (its copy icon); clicking the text remains a pointer shortcut. In standard mode the text is the copy action.
- The detached body-mounted popup is a named **nonmodal** dialog. It remains inert during positioning. Enter/Space opens from the preview; focus transfers to hue after the first valid positioning result only if the preview still owns focus. Pointer/programmatic opening does not force focus transfer. Tab from a focused preview can enter an already-positioned editor.
- Hue uses the existing physically left-to-right spectrum in both LTR and RTL (right/up increase by one degree; left/down decrease; PageUp/PageDown by 15; Home/End reach limits). Saturation and brightness each have a separate, named native range input. The original two-dimensional pointer area remains visible and synchronized; adding the two sliders deliberately increases the popup height. Existing viewport limits and scrolling remain in place.
- The named hex field accepts both three- and six-digit hex notation. Invalid drafts are marked `aria-invalid`, cannot be saved, and return focus to the hex field when Save is attempted. Editing a valid three-digit prefix does not rewrite it mid-typing. Range/pointer edits update the hex field, selection markers and draft together.
- Save uses the original `changed` and `valueChange` contract; controlled consumers still own the accepted value. Escape, Cancel, outside click, or leaving the editor without saving discards the draft. Save/Cancel/Escape restore the connected preview only when focus was still in the popup and the preview remains available. Tab/Shift+Tab at the edge dismisses and permits ordinary keyboard navigation from the trigger, not a focus trap. Disabling or disconnecting tears down the popup without forcing focus onto an unavailable action.
- Portal positioning, theme and direction bridging, and abortable listener lifetimes remain component-owned. No shared global listener manager, dependency, generated wrapper edit, or new public property was introduced. Body-mounted portals in consumer Shadow DOM remain subject to cross-tree ARIA relationship limitations.

## Regression and manual validation

The permanent source-method and JSX fixture suite adds eight groups in `scripts/tests/unit/overlay-accessibility.test.mjs`. It does not substitute for testing freshly built Stencil components and screen readers. Run the existing full validation suite, then check the following in a real consumer:

1. Inline Dialogue body/footer actions retain normal Tab order; a consumer-owned native modal contains focus and closes normally.
2. A closed Snackbar cannot be reached by Tab; polite and danger messages are announced without taking focus. Check manual dismissal, hover/focus suspension, parent-controlled close, reopening, and `awakeTime=0`.
3. Color Picker opens with Enter/Space, moves focus only after positioning, and allows hue, saturation, brightness and hex editing with keyboard only. Save commits once; invalid hex cannot save; Escape/Cancel/outside click discard. Check Tab/Shift+Tab boundary navigation and focus restoration, disabled/readonly behavior, controlled values, and all three display modes.
4. Check Persian and English, RTL/LTR, Light/Dark/System, narrow viewport popup scrolling, and the previous Side Nav/Calendar fixes.
5. Test actual announcements and focus in relevant assistive technology; the audit records authored evidence, not WCAG conformance.
