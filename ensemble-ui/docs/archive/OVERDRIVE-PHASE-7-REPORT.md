# Ensemble UI · Overdrive Phase 7 engineering retrospective

Closing implementation: v0.0.67. Phase 6 v0.0.58 approved; Phase 7 missions 7.01–7.06 approved, 7.07 awaiting local acceptance. 58/106 missions implemented (54.7%), 57 approved, one testing, 48 remaining. Six phases closed; Phase 7 implementation complete, not yet approved. Historical counts are recorded release totals; current counts come from the source suite.

## Milestones

| Mission | Release(s) | Registered tests at close | Main result |
|---|---|---:|---|
| 7.01 Text/validation | .59 | 482 | IME editing revisions, native constraints, incomplete numbers and multiline normalization |
| 7.02 Selection/async | .60 | 497 | Provider/data replacement, obsolete options, composition-safe searches, safe equality and TS6133 watcher fix |
| 7.03 Navigation/hierarchy | .61 | 514 | Valid indices, bounded Tree, focus recovery, live pagination and Side Nav content observation |
| 7.04 Calendar/Datepicker | .62 | 529 | Civil dates, Persian holidays, midnight/DST membership, safe geometry and Datepicker legacy sync |
| 7.05 Numeric/progress | .63–.65 | 546 | Pointer ownership, finite numbers, safe animations; Slider pointer diagnostics and independent rounded visual track |
| 7.06 Feedback/overlay | .66 | 561 | Snackbar lifetime timers, Color Picker clipboard/confirmation, Dialogue fallback and overlay failure cleanup |
| 7.07 Presentation/review | .67 | 576 | Runtime data, variants, date display, native action semantics and residual choice-control guards |

Phase 7 adds 112 registered tests (464 → 576, 24.1%). Since Phase 1's recorded seven tests, this is 82.3×. Current totals: 18 tooling + 558 unit, 573 passed, 3 Sass-dependent skips, 0 failures. Full project typecheck is blocked locally by missing Node types, and compiled browser acceptance still depends on a fresh build. Individual mission notes live in `docs/*-HARDENING.md`.

## Compatibility inventory: 39 registrations

Consolidated review based on the verified accessibility registration inventory, previous mission implementation records, and remaining presentation/choice-control review. This is source coverage and open-risk tracking, not a claim of new end-to-end testing for each registration.

| Registration | Hardening evidence | Outstanding verification |
|---|---|---|
| eui-auto-complete | 7.02: async ownership and IME | Real providers, composition across OS/browser, large lists |
| eui-badge | 7.07: supported type/color fallback | Custom color contrast and consumer names |
| eui-breadcrumb | 7.03: valid path/current item and stale actions | Long/zoomed paths |
| eui-button | 7.07: runtime variant fallback, existing native activation | Native submit/reset, icon-only naming |
| eui-calendar | 7.04: selected date, views, event membership | Real event-heavy view switching |
| eui-calendar-header | 7.04: safe delegated calendar state | Compiled focus continuity |
| eui-calendar-navigator | 7.04: live navigation and copies | Extreme dates and rapid activation |
| eui-card | 7.07: safe image URL and variant handling | Long/zoomed content; meaningful image alternatives |
| eui-checkbox | 7.07: valid cycle and fallback; Phase 6 native form contract | Physical AT, external labels and disabled fieldsets |
| eui-chips | 7.02: selection identity and stale popup | Large datasets, clipping at zoom |
| eui-color-picker | 7.06: clipboard, drag, confirmation and lifecycle | Touch/pen, permission differences, focus return |
| eui-datepicker | 7.04: accepted date/reset, browsing | External shadow roots, local calendar dates |
| eui-day-view | 7.04: local-day clipping and finite geometry | DST repeated hours and dense events |
| eui-decade-card | 7.04: valid year selection | Extreme date ranges |
| eui-dialogue | 7.06: inline variant/name fallback | Consumer modal composition, slotted actions |
| eui-dropdown | 7.02: malformed data and stale actions | Large list layout, AT |
| eui-empty-state | 7.07: non-submit actions and labels | Consumer content and actual nested form actions |
| eui-feed | 7.07: malformed rows/dates and avatar URLs | Locale labels, reading order, image alternatives |
| eui-icon | 7.07: trusted lookup and fallback attributes | Registry footprint, consumer accessible naming |
| eui-input | 7.01/.60: editing/validation and type watcher | OS IME, autofill and real form constraints |
| eui-knob | 7.05: finite ranges and animation revisions | Frame-rate and hidden document behavior |
| eui-month-card | 7.04: civil dates, adjacent holidays and copies | Large/zoomed cells and keyboard focus |
| eui-month-view | 7.04: membership and boundary dates | High event density |
| eui-paginator | 7.03: live page normalization/actions | Focus continuity in compiled consumers |
| eui-progressbar | 7.05: finite determinate ratio and size | Explicit indeterminate mode only as a separate feature |
| eui-radio | Phase 6: native input, reset, named/group behavior; 7.07 review | Dynamic slotted group ownership; compiled reset/AT |
| eui-radio-group | Phase 6: single accepted group value; 7.07 review | Dynamic children, nesting and focus continuity |
| eui-side-nav | 7.03: content observer and cleanup | Dynamic attributes/fonts, large content |
| eui-slider | 7.05: pointer lifecycle and restored visual track | Physical-device touch, pen and scrolling |
| eui-snackbar | 7.06: timer revision and duration bounds | AT repeated announcements and timing |
| eui-stat | 7.07: scalar display and direct rendering | Consumer reading order/long values |
| eui-stepper | 7.03: step boundary and live actions | Narrow/zoomed layout |
| eui-tab | 7.03: preserved source indices and focus | Consumer panels and actual focus restoration |
| eui-textarea | 7.01: IME and LF normalization | Long text, OS IME, browser resize |
| eui-toggle | 7.07: valid items, source indices, island mapping | Dynamic focus and responsive resize in compiled consumers |
| eui-tree | 7.03: cycle/depth protection and focus fallback | Large-tree memory and rendering costs |
| eui-week-view | 7.04: event clipping and pack validation | Dense overlap and repeated DST hours |
| eui-year | 7.04: delegated civil-date state | Cross-card focus and view switching |
| eui-year-card | 7.04: safe year/month selection | Extreme years and keyboard direction |

## Retained engineering foundations

- 39 registrations; 336 properties, 49 events, 24 methods. 264 customization names (94 primitive, 52 semantic, 117 hooks, 1 optional external icon reference).
- Four permanent source gates: API, CSS, token and accessibility verification. Nine form-associated components, three native field paths, 11 Angular Forms adapters. Four showcase applications. Approved border-only field focus and Slider v0.0.65 visual corrections remain intact.
- No new dependency in this phase's releases. Current release leaves all stylesheets and baselines byte-for-byte unchanged. Browser smoke coverage expanded, but source assertions do not imply WCAG conformance or production readiness.

## Phase 8: measure first, optimize second

Nine missions, projected .68–.76 (subject to hotfixes); 67/106 missions at closing. No benchmark claims until measurements exist. Establish reproducible fixtures, version/compiler/browser/environment metadata, and report medians/variation alongside raw metrics. Compare like-for-like builds before accepting optimization. Avoid ungrounded bundle-size or timing targets.

| Mission | Projected version | Objective |
|---|---|---|
| 8.01 | .68 | Baseline package inventory, raw/gzip/brotli sizes, component chunks, framework outputs and reproducible browser performance fixtures |
| 8.02 | .69 | Measure icon registry footprint and startup; evaluate selective loading without breaking existing names or wrappers |
| 8.03 | .70 | Rendering/reactive update costs; measure avoidable work and preserve canonical value ownership |
| 8.04 | .71 | Large lists and trees; compare filtering, rendering and focus costs before deciding on windowing |
| 8.05 | .72 | Calendar event computations and view rendering, benchmark realistic dense datasets |
| 8.06 | .73 | Overlay positioning and rapid open/close; measure updates and cleanup |
| 8.07 | .74 | CSS, font and asset delivery, theme behavior and bundle duplication |
| 8.08 | .75 | Memory, listeners, timers, observers and detached DOM lifetimes |
| 8.09 | .76 | Re-run comparable fixtures, document improvements and establish performance budgets |

Later phases remain as recorded: 9 framework integration (9 missions, projected .77–.85, React forms 9.05 and Vue forms 9.06), 10 metadata/DX (10, .86–.95), 11 testing/QA (10, .96–.105), 12 production (10, v1.0.0 target). Native and Angular form semantics remain the foundation. Full cross-browser/AT, mobile gestures, consumer framework matrix, visual regression, licensing, production security/publishing and package configuration remain open. No release deadline is inferred from version projections.

## Acceptance and status

Run all four gates, typecheck, tooling/unit tests, fresh build, pack check, and compiled Puppeteer smoke suite. Confirm valid presentation variants and visuals, invalid Feed data, Empty State action vs form submit, Stat update, Checkbox cycles, Toggle source indices, and existing Angular/forms/navigation/Calendar/Slider behaviors. The next implementation mission is EUI-8.01 only after v0.0.67 approval. Do not interpret source-level review as independent browser verification.
