# Accessibility and forms audit (EUI-6.01)

Baseline: approved v0.0.44. Delivered as v0.0.45, audit only. This is a source review with targeted browser reproductions, not a WCAG conformance report. No component behavior, style, token value, public contract or dependency is changed.

## 1. Method and measured baseline

Run `npm run audit:accessibility -- --summary` for counts, or `node scripts/validation/audit-accessibility.mjs` for the line-level JSON evidence. The TypeScript syntax tree discovers registrations recursively, including Calendar's subordinate components, rather than relying on top-level metadata discovery. JSX element sites, explicit attributes, spread expressions, event handlers, decorated methods/props/listeners, focus/form calls, imperative element creation, DOM attribute writes and property assignments are separately inventoried. Raw HTML assignments are retained as evidence, not parsed as JSX. PostCSS inventories handwritten SCSS focus rules, outline suppression, hidden rules and motion/forced-color queries. Angular evidence covers generator configuration and authored adapter source, excluding generated output.

| Source measure | v0.0.44 |
|---|---:|
| Registered components | 39 |
| Shadow components | 1 |
| Native semantic element sites (input, textarea, button, label, fieldset etc.) | 8 |
| Components with native semantic JSX elements | 6 |
| Components with explicit keyboard-event evidence | 4 |
| Components with explicit JSX role attribute | 1 |
| Components with public setFocus method | 6 |
| Components declaring formAssociated: true | 0 |
| Components with recognized form API/member evidence | 0 |
| Authored SCSS sheets (excludes generated tokens.scss) | 35 |
| Sheets with focus selectors | 6 |
| Sheets with reduced-motion media queries | 4 |
| Sheets with forced-colors media queries | 0 |
| Authored Angular files/config inspected | 2 |
| Angular files with recognized accessor identifiers | 0 |

The four keyboard-evidence components are Input, Textarea, Checkbox and Radio; the former two forward key events, Radio intercepts locked-state keys, and Checkbox implements activation. This count is **not** the number of keyboard-accessible components: native Button, for example, has implicit activation. The six focus methods belong to Input, Textarea, Dropdown, Autocomplete, Chips and Datepicker. Focus selectors include global autofill rules, not necessarily a visible keyboard ring. Role and handler counts exclude behavior inherited through child components. Consumer-provided attributes, slots, computed CSS, helper indirection, runtime IDs, browser/AT semantics and opaque HTML are not fully resolved. The auditor is informational; absence of a syntactic match is not by itself a defect or evidence of conformance. Do not turn counts into pass percentages.

## 2. All 39 registrations: review matrix

Paths below are relative to `src/components/`. Line numbers refer to the approved baseline and may shift. High priority denotes a likely barrier to completing a common task, not a formal severity or standards certification. Presentation-only components should not become tab stops merely to improve a count. Existing state/data contracts remain authoritative.

| Registration | Source evidence | Assessment / planned work |
|---|---|---|
| `eui-auto-complete` | `autocomplete/autocomplete.tsx:137–150,244,286` | Native search delegated to Input; detached ul/li onclick, no option semantics or active option navigation. High, 6.04/6.07. |
| `eui-badge` | `badge/badge.tsx` render div/slot | Passive status/text; review color-only meaning and contrast, not focusability. 6.09. |
| `eui-breadcrumb` | `breadcrumb/breadcrumb.tsx:43` | Clickable div items; no landmark/current item semantics or keyboard activation. High, 6.05. |
| `eui-button` | `button/button.tsx:29–56` | Native button, loading/disabled and slot are useful foundations. Icon-only naming, default submit type and focus/contrast review. 6.02/6.03/6.07/6.09. |
| `eui-calendar` | `calendars/eui-calendar.tsx:64` | Composite header/view dispatch; review group naming, active view and focus continuity. 6.05. |
| `eui-calendar-header` | `calendars/eui-calendar-body/eui-calendar-header.tsx:84–94` | Delegates navigator and view Dropdown; identify controls and view-change announcement. 6.05. |
| `eui-calendar-navigator` | `calendars/eui-calendar-body/eui-calendar-navigator.tsx:150–158` | Previous/next clickable divs; need named keyboard-operable controls. 6.05. |
| `eui-card` | `card/card.tsx` render div/image background/slot | Passive; meaningful background image needs consumer text alternative. No automatic interactive role. 6.02. |
| `eui-checkbox` | `checkbox/checkbox.tsx:117–154`, `checkbox.scss:3–7` | Focusable role=checkbox label, mixed/disabled/readonly and Space/Enter already implemented. Hidden native input and shadow boundary require accessible name, single semantic owner and native submission review. 6.02/6.03/6.07. |
| `eui-chips` | `chips/chips.tsx:168–249,428–468` | Two detached menus, click-only choices/remove/counter, editable query distinct from array value. High, 6.04/6.07. |
| `eui-color-picker` | `color-picker/color-picker.tsx:142–178,432–434` | Pointer-only color area/hue and preview/copy; popup HTML contains Input/Button but no named group/focus/dismissal contract. High, 6.03/6.06/6.07. |
| `eui-datepicker` | `datepicker/datepicker.tsx:116,296,353–445` | Editable display field, detached calendar view, icon/div navigation; date selection keyboard and semantic form value missing. High, 6.05/6.07. |
| `eui-day-view` | `calendars/eui-calendar-body/eui-calendar-day.tsx:124–181` | Clickable day and event spans; review names, dates, event access and current-day state. 6.05. |
| `eui-decade-card` | `calendars/eui-calendar-body/eui-decade-card.tsx:65–72` | Clickable year cells; need named year choice and keyboard path. 6.05. |
| `eui-dialogue` | `dialogue/dialogue.tsx` render header/body/footer | Message panel with slots, not a modal implementation. Do not blindly trap focus or set aria-modal. Review naming and composition contract. 6.06. |
| `eui-dropdown` | `dropdown/dropdown.tsx:161–183,280,326–342` | Native search child and detached click-only options; no built-in combobox/listbox relationships. High, 6.04/6.07. |
| `eui-empty-state` | `empty-state/empty-state.tsx:48–49` | Uses EUI Button for named text actions; inherits Button concerns, review heading/description/icon. 6.02/6.09. |
| `eui-feed` | `feed/feed.tsx` render | Passive text/relative dates, CSS avatars; review meaningful avatar alternatives and chronological grouping. 6.02. |
| `eui-icon` | `icon/icon.tsx:38–39` | Generated SVG injected through innerHTML; distinguish decorative vs meaningful icon; icon click action should have named semantic owner. 6.02. |
| `eui-input` | `input/input.tsx:173,196–319` | Native editable field, forwarded key events, validation/busy flags; duplicate ID risk, omitted placeholder, click-only actions, error association and validity gap. High, 6.02/6.03/6.07. |
| `eui-knob` | `knob/knob.tsx:81,render` | Read-only numeric display, animated SVG; name/range semantics and motion, not an editable slider. 6.02/6.09. |
| `eui-month-card` | `calendars/eui-calendar-body/eui-month-card.tsx:110–121` | Clickable date cells; review selected/current/outside date labels, focus navigation. 6.05. |
| `eui-month-view` | `calendars/eui-calendar-body/eui-calendar-month.tsx:89–101` | Clickable dates and event content; review day and event names and keyboard navigation. 6.05. |
| `eui-paginator` | `paginator/paginator.tsx:158–175` | Clickable divs for pages/arrows; active/disabled visual classes, no named navigation/current page. High, 6.05. |
| `eui-progressbar` | `progress-bar/progress-bar.tsx` render | Visual width only, no built-in progressbar range or name. 6.02. |
| `eui-radio` | `radio-group/radio.tsx:48–76`, `radio.scss:85–89` | Native label/input; name forwarded to div, input has no name, visually hidden focus not indicated; readonly key guards exist. High, 6.03/6.07. |
| `eui-radio-group` | `radio-group/radio-group.tsx:69–131` | Fieldset disabled semantics and selection events; no automatic group name/legend or native same-name grouping. 6.02/6.03/6.07. |
| `eui-side-nav` | `side-nav/side-nav.tsx:27–36`, render slots | Focus-in expansion exists; navigation items are consumer slots, preserve their semantic ownership. Review focus-out, landmark and clipping. 6.05. |
| `eui-slider` | `slider/slider.tsx:88–94,123–135` | Mouse-driven track with visual value and RTL mapping, no native range/keyboard/ARIA value contract. High, 6.03/6.07. |
| `eui-snackbar` | `snackbar/snackbar.tsx:42–78,148,219–225`, `snackbar.scss:99–114` | Dismiss Button, timer, opacity-only hidden state; no live announcement, focusable invisible dismissal risk. High, 6.06. |
| `eui-stat` | `stat/stat.tsx` render pairs | Passive data/title spans; assess reading order, association and contrast. 6.02/6.09. |
| `eui-stepper` | `stepper/stepper.tsx:109–124` | Clickable span; textual state exists, needs current-step semantics and keyboard operation. 6.05. |
| `eui-tab` | `tab/tab.tsx:99` | Clickable divs and selected CSS state; choose tab semantics only with a clear panel contract, otherwise selection navigation. 6.05. |
| `eui-textarea` | `textarea/textarea.tsx:172,196–317` | Native field, same label/error/keyboard issues as Input; outer resize remains native CSS. High, 6.02/6.03/6.07. |
| `eui-toggle` | `toggle/toggle.tsx:171–179` | Clickable segmented choices; selection/disabled visual states, need group semantics and keyboard. 6.03/6.07. |
| `eui-tree` | `tree/tree.tsx:48–84`, `tree.scss:36–54` | Clickable rows, collapsed branches remain mounted/opacity zero, no semantic expanded state or arrow navigation. High, 6.05. |
| `eui-week-view` | `calendars/eui-calendar-body/eui-calendar-week.tsx:125–171` | Clickable date/event cells; review names and focus among dense events. 6.05. |
| `eui-year` | `calendars/eui-calendar-body/eui-calendar-year.tsx` render | Delegates twelve Month Cards; review grouping/month headings and cross-card navigation. 6.05. |
| `eui-year-card` | `calendars/eui-calendar-body/eui-year-card.tsx:65–74` | Clickable month choices; need accessible month names and selection keyboard path. 6.05. |

## 3. Prioritized findings and reproduction recipes

Findings are source-confirmed omissions or browser reproduction candidates, not a statement that every consumer usage is broken. `getNativeAttributes` passes arbitrary native attributes excluding listed component props; `nativeAttrs` can supply semantics manually, so audit built-in defaults and consumer escape hatches separately. Source locations below are the same baseline as the matrix.

| ID | Priority | Evidence / impact | Owner mission |
|---|---|---|---|
| A01 | High | `packages/core/utils/helpers/nativeAttributes.ts:17–23`, Input render 229–246, Textarea 228–244: `id` can be copied onto inner control while retained on custom host. A host is not currently a labelable form-associated element; external `for` can resolve the wrong node. Compound fields forward through another EUI host. | 6.02 |
| A02 | High | Input/textarea placeholder prop excluded from forwarded attrs without explicit assignment; placeholder cannot substitute for a name anyway. Clear/eye/number action eui-icons have click handlers but no native button, role/name/tab stop/activation. | 6.02/6.03 |
| A03 | High | Input/textarea error paragraphs have no generated error ID or built-in `aria-describedby`/`aria-errormessage` association, live notification policy or native validity bridge; aria-invalid present for danger display. Local `validation` and native required are distinct. Preserve intentionally suppressed empty messages. | 6.02/6.07 |
| A04 | High | Checkbox role on label with hidden native control in shadow. Test one focus stop, mixed state, Space/Enter, consumer label/aria-labelledby across root boundaries and disabled fieldset. Existing key and lock semantics are valuable, not evidence that all names work. | 6.02/6.03/6.07 |
| A05 | High | Radio wrapper receives name/id/nativeAttrs, inner radio receives value/checked/disabled but no name. Fieldset native disabled works for light-DOM descendants; selection via EUI events is not native radio grouping. Opacity-zero input lacks a matched visible focus rule. | 6.03/6.07 |
| A06 | High | Slider mousedown/mousemove, Toggle click items: no built-in keyboard and value state semantics. Keep RTL pointer mapping, controlled/uncontrolled ownership and disabled/read-only precedence. | 6.03 |
| A07 | High | Detached Dropdown/Autocomplete/Chips lists lack a stable built-in combobox-to-listbox ID relation, option selected/active state and keyboard navigation. Existing native input focus helper, popup lifecycle, geometry/theme/direction bridge are reusable. Async suggestion replacement must not leave stale active IDs. | 6.04 |
| A08 | High | Chips removal/counter and Color Picker preview/hue/color-area rely on click/mousedown. Provide named keyboard actions and non-pointer color editing; retain existing hex draft/confirm/cancel semantics. Avoid traps in nonmodal popups. | 6.04/6.06 |
| A09 | High | Breadcrumb, Paginator, Tab, Stepper, Tree and Calendar navigation/date/event click-only targets. Do not assign menu/tab/grid roles without the corresponding behavior; choose semantics by actual composition. | 6.05 |
| A10 | High | Tree collapsed branch and Snackbar closed state use geometry/opacity (and Snackbar pointer-events) without built-in semantic hiding. Check hidden content exposure and invisible focus targets. | 6.05/6.06 |
| A11 | High | Snackbar lacks live-region contract and has default awakeTime=1000ms (emits dismissal, parent controls open); test timing, focus/hover and non-interruptive announcement. Dialogue is currently a message panel: modal focus containment only if a separate, real modal contract is introduced with review. | 6.06 |
| A12 | High | No `formAssociated: true` or recognized form API/reset callback in registrations. Text controls can participate natively via forwarding, selector query string is not its domain value, shadow Checkbox is not associated to outer form, Radio name lost. Need explicit serialization/reset/disabled-fieldset policy, no duplicate FormData entries. | 6.07 |
| A13 | High | Native Button has no explicit default `type` in render, so native default submit applies inside form. This is existing behavior, not necessarily a bug; define opt-in/compatibility policy before changing it. Internal Color Picker popup buttons must not trigger unrelated form submits. | 6.07 |
| A14 | High | `stencil.config.ts` angularOutputTarget has no valueAccessorConfigs; `angular-build/src/public-api.ts` only exports generated components. No authored accessor identifiers found. Generated adapters from existing build are not authoritative for current props. Inspect Angular forms dependency/peer policy and provide idiomatic accessor contract in 6.08, verify actual consumer builds. | 6.08 |
| A15 | High | `button.scss:3–32,34–106` white text on default green/yellow/red fills and primary green hover; several default pairs below ordinary-text 4.5:1 target. Input/Textarea/Checkbox suppress native outlines in favor of border changes, radio invisible native focus, no forced-colors rules. Review target sizes, focus contrast and custom palettes. | 6.09 |
| A16 | Medium | Only Button/Input/Textarea/Tree sheets have explicit reduced-motion media queries. Knob uses requestAnimationFrame; popup, Snackbar, Toggle and other transitions need review. Passive Knob and Progressbar need appropriate value semantics, not editable controls. | 6.02/6.09 |
| A17 | Medium | Passive presentation content, SVG icon alternatives, Card/Feed background images, Stat associations and Side Nav's consumer slots require documented composition guidance rather than universal roles. | 6.02/6.05/6.10 |

### Browser reproduction subset (not compiled Stencil)

Use actual `render()` methods via the existing `scripts/tests/helpers/component-source.mjs` harness to extract native props, then put representative host/native markup into Chromium. The following six observations were reproduced in v0.0.44 using the extracted props (host attributes retained, no Stencil hydration or event dispatch). This confirms the DOM-level consequences of the source, not the full generated framework behavior:

- `<eui-input id="customer" name="customer">` with extracted native `id="customer"` produces two matching IDs. `<label for="customer">` resolves no labelable control (`label.control === null`).
- Named text control yields `customer=demo` in `FormData`. A Dropdown with query `Germany` and domain value `{code:'DE',label:'Germany'}` forwards the name to the nested input and yields `country=Germany`, not `DE` or the domain object.
- Radio with host `name="choice"`, checked and value `a`, forwards name to its div; native radio `name` is empty and the entry is missing from FormData.
- With `invalid=true` and `errorMessage='Error'`, the extracted Input has `aria-invalid="true"` but `form.checkValidity()` is true (no native constraint failure).
- Input `placeholder='Enter name'` is absent on the extracted native field.
- Unmarked EUI Button's native button resolves `type === 'submit'` in a form.

Reproduce against freshly built components during the implementation missions. For real forms, verify submission, reset, externally changed values, explicit form ownership, disabled fieldset, native validation, readonly policy, required empty/false values and event duplication; for selectors, include label differing from ID, object/array/date values, clear and controlled rejection. Never infer a universal serialization policy from the query text. For labels, test multiple instances, explicit nativeAttrs IDs, consumer labels and shadow boundaries. For keyboard, test actual Tab/Shift+Tab, Enter, Space, Esc, arrow keys, focus visibility, disabled/readonly and mixed-direction scopes; do not only call public methods.

## 4. Contrast sample and visual review

For default opaque colors from `packages/core/theme/tokens.scss` and the normal filled Button rules (`button.scss:3–106`), sRGB luminance calculations give the following approximate ratios. At default 16px root, Button variants are 9.6/14/17.6px. Use ordinary-text 4.5:1 as a screening target here; do not treat sample ratios as a full rendered-state assessment.

| White text on default fill | Ratio | Screen |
|---|---:|---|
| Primary `#0066FF` | 4.83:1 | Meets target |
| Success / primary hover `#5FBE71` | 2.31:1 | Below target |
| Warning `#FFBB33` | 1.69:1 | Below target |
| Danger `#FF4444` | 3.41:1 | Below target |

Tree's muted text fallback `#999999` on white is 2.85:1; dark `#444444` on `#1E1E1E` is 1.71:1 (candidate backgrounds, not every Tree container). Sample actual combinations for hover/active/selected/disabled, both schemes, typography scales and theme overrides; disabled controls have separate requirements. Preserve brand identity via reviewed text/surface changes, not a blanket recoloring. Check high-contrast/forced-colors, reduced motion, focus not obscured by scrolling/portals, and adequate hit areas including compact controls. The runtime brand contrast helper already exists; custom palettes require consumer verification.

## 5. Approved roadmap, refined acceptance criteria

| Mission | Scope and acceptance |
|---|---|
| 6.02 (v0.0.46) | Accessible names and ARIA: unique ID ownership, native label associations across composition, error descriptions, named actions, hidden decorative artwork, semantic passive range values. Test consumer overrides/multiple instances/shadow boundary. Avoid duplicate roles or unsupported ARIA. |
| 6.03 (v0.0.47) | Focus and basic keyboard: native action elements or equivalent keyboard behavior, checkbox/radio/toggle/slider interaction, disabled and readonly policy, actual focus and visible indicators; preserve canonical events and selection ownership. |
| 6.04 (v0.0.48) | Selection controls: active vs selected option, stable listbox relationships, Enter/Escape/arrows/Tab, async results, loading/empty announcement and chip removal. Maintain typed query and domain values separately; preserve six portal lifecycles. |
| 6.05 (v0.0.49) | Navigation/Calendar: named navigation controls, current item, hierarchy and collapsed semantics, date selection and event access, predictable focus on view change, LTR/RTL. Distinguish actual tabs from generic navigation and slot-owned content. |
| 6.06 (v0.0.50) | Overlay/feedback: modal vs nonmodal distinction, Color Picker keyboard access and focus restoration, Snackbar live-region and timing policy, Dialogue message panel naming/composition. No blanket trap. |
| 6.07 (v0.0.51) | Native forms: evaluate Stencil FACE/ElementInternals vs native proxy based on current target support; define domain serialization and default/controlled reset, validation, form ownership, fieldset disabled, required and button submit policy. Verify actual FormData and browser submission. No duplicate entries from internal query fields. |
| 6.08 (v0.0.52) | Angular forms: evaluate generator accessor configurations vs small authored directives; use actual Angular reactive/template-driven forms for change/touched/disabled/reset/validation tests. Review dependencies/peers explicitly; avoid editing generated proxies by hand. |
| 6.09 (v0.0.53) | Visual accessibility: state contrast, focus visibility, non-color cues, target sizes, forced colors and reduced motion (including JS animation). Test default palettes and document custom palette limits. |
| 6.10 (v0.0.54) | Review and permanent safeguards: compiled scenarios, manual keyboard and AT matrix, form contract and API/CSS/token checks. Do not require arbitrary ARIA counts or claim WCAG compliance from source scans. |

Versions are projections subject to hotfixes. Each mission must preserve previously approved controlled/uncontrolled behavior, legacy events, disabled/readonly/loading semantics, native attribute forwarding escape hatches, 264 customization names, popup direction/theme cleanup and all four consumers. Intentional breaking behavior needs review. Prefer native semantics and existing dependencies; additive public contracts should be documented and protected by the API gate. If new CSS changes reviewed budgets, update CSS baseline only after inspecting the actual change.

## 6. Verification limits and next step

Six new audit regression groups cover syntax evidence, JSX spreads, imperative menus/raw HTML, form and Angular evidence, SCSS focus/motion/visibility and recursive discovery/deterministic CLI. The audit is read-only and is not a new build gate. All implementation findings remain open. Local source suite: 340 passed, 3 existing Dart Sass tests skipped, 0 failures (343 registered). Full fresh Stencil build/typecheck and actual AT behavior are not established by the audit. No new Sass-dependent tests. Verify in the installed environment before approving v0.0.45. Next: EUI-6.02, accessible names and ARIA semantics.
