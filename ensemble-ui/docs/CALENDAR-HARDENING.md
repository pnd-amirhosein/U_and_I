# EUI-7.04: Calendar and Datepicker hardening (v0.0.62)

## Scope and preserved contracts

This release hardens the Calendar family, Datepicker, local civil date helpers and holiday mapping. No decorated public properties, events or methods, CSS, token names, framework adapters or dependency versions change. Gregorian dates remain the displayed calendar and `Date` values remain the selection and event domain. Persian support here is holiday annotation, not a new Jalali datepicker or Persian date grid.

## Civil dates and navigation

- `civilDate()` constructs local dates using `setFullYear`, avoiding the JavaScript multi-argument constructor's implicit 1900 offset for years 0–99.
- Month grid helpers reject malformed/nonrepresentable year/month arguments. Each cell is constructed at its local day boundary; the existing Sunday-first grid and week-row policy are retained.
- Root Calendar, header, navigator and cards clone finite dates and reject malformed updates. Invalid initial root dates fall back to the current day; invalid root view modes fall back to Year. Standalone week indices are bounded to the available rows.
- Navigator Previous/Next derive the next period from live state, rather than the index captured in the previous render. Existing short-month clamping and distinct seven-day week navigation are preserved. Notification payloads are detached from internal navigation state.
- Month/year/decade cards reject invalid action dates or indices and clone their emitted dates. Month card selection ownership remains unchanged for standalone consumers.

## Event membership and geometry

- Calendar events require a finite `Date` start and end, a string title, and a nonnegative duration. Non-array collections and malformed records are ignored; the original valid record objects and input order are retained by membership filtering. Direct pack construction uses the same validation and sorts a copied list.
- A positive-duration event belongs to a day when its interval overlaps `[local midnight, next local midnight)`. An event ending precisely at midnight does not appear on the following day. A zero-duration event belongs to its point's day. Multi-day events appear in each intersected Month/Week/Day cell. Year is still an overview of month cards and does not show event titles; no new year-view event API is introduced.
- Timed views retain the existing 24-hour wall-clock grid. Geometry is clipped to the day and returns zero dimensions for invalid ranges/scales or nonmember intervals, rather than emitting NaN/Infinity CSS. Zero-duration in-day points get a minimal visible size when space is available. Repeated local times during fall-back share a wall-clock slot; the grid does not expand to represent 25 separate hours. Overlap packs continue to group by actual instants, not by projected wall-clock slots.
- The display of original event start/end text and the packing visual structure remain unchanged. No user event timezone model or date string parser is introduced.

## Persian holiday annotation

The previous converter treated the Gregorian display year as a Persian year and supplied a zero-based table day to a one-based conversion. The original Persian table stores both month and day as zero-based indices. The revised internal converter maps each day of the requested Gregorian month through `Intl.DateTimeFormat` with an explicit Persian calendar and Latin numbering, then matches the source indices. Month cards also include the actual holidays of their adjacent Gregorian month/year cells. Holiday results are copied so callers cannot mutate the built-in table.

The Intl Persian calendar is required for Persian annotations; unsupported calendar implementations yield no Persian annotations. Gregorian international annotations continue to work. Existing `jalali-moment` dependency declarations are retained to avoid changing packaging and lockfile dependency contracts in this mission. The static international holiday table is unchanged, including its fixed March 21 Nowruz entry. This is not a comprehensive holiday data audit or official holiday schedule, nor a certification of historical Persian conversion accuracy across all ICU/browser versions.

## Datepicker accepted selection

- Legacy `date` now seeds the editor, selected-day highlight, browser navigation and initial form reset snapshot consistently. Valid later changes to `date` update legacy selections without emitting a user event. In canonical managed mode, `value`/`defaultSelection` still take precedence; `date` does not overwrite an accepted value.
- Invalid initial legacy dates fall back to today. Invalid canonical dates represent an empty selection; the last valid browsing anchor is retained. Invalid action details are rejected before changing view state.
- Browsing remains separate from acceptance; browsing does not submit a new date. Day choices use local civil dates; legacy and canonical event notifications are separate copies. Month card highlight follows accepted selection in all Datepicker modes. Native serialization/reset still use the existing accepted local-date contract.
- Existing legacy text-editor behavior is preserved; typed arbitrary text is not promoted into a parsed accepted date. Datepicker continues to accept actual Date values rather than introducing a string parsing or alternate calendar API.

## Verification and limitations

15 new source regression groups cover early years, malformed month arguments, modern Persian New Year and winter mappings, adjacent-month annotations, malformed event records and packing, multi-day boundaries, invalid geometry, DST membership, invalid date and mode updates, stale navigation callbacks, card events, malformed view inputs and Datepicker ownership/reset. The Calendar hardening suite was also executed under Asia/Tehran and America/New_York. The existing source fixture now exercises the actual holiday mapping rather than stubbing the old Jalali conversion. The existing Month Card identity assertion now verifies equal date content and independent references.

Full source suite: 529 registered tests, 526 passed, 3 existing Sass-dependent skips, zero failures. The four permanent architecture gates pass without changing their baselines. A focused strict TypeScript check using temporary Stencil/Floating UI declarations passed; the full installed-project typecheck is still required. The browser smoke harness was expanded to verify actual compiled Month/Week/Day membership and legacy Datepicker FormData/reset. It is syntax-checked but not run against a freshly compiled build in this environment. Offline npm inventory verification used existing generated outputs with scripts disabled. Full Stencil compilation, package verification and browser smoke execution remain local acceptance checks.
