# Interactive playground (EUI-10.08)

The repository playground renders the real lazy Stencil components using the same build and styles as native consumers. It is not a new public component, export, production documentation website, or framework runtime compiler. The guide is packaged; the server and playground UI are deliberately not packaged.

**Scope clarification (v0.0.97):** this UI is an experimental metadata consumer, not a public product deliverable. Preserve its reusable recipes, renderer, policies and static checks; do not extend the standalone UI as part of Overdrive. Its browser diagnostic remains available and is not certified by static metadata parity.

## Start locally

From `ensemble-ui/`, with Node.js 22.12+ and installed project dependencies:

```sh
npm run build
npm run verify:metadata
npm run playground
```

Open `http://127.0.0.1:4173/`. Press Ctrl+C in the terminal to stop. If necessary set `EUI_PLAYGROUND_PORT` before starting (PowerShell: `$env:EUI_PLAYGROUND_PORT='4174'`; POSIX shell: `EUI_PLAYGROUND_PORT=4174 npm run playground`). Only loopback is bound, GET/HEAD are supported, and the server serves an allowlisted set of playground assets plus the browser build directories. Do not expose this development server to the network. The server requires current metadata and a built core, but cannot prove build freshness. Rebuild and restart after changing recipes, API or generated metadata.

## What the UI supports

- Select or search the 30 primary components by title, tag, category or keyword. The nine supporting Calendar registrations are loaded but not independently listed.
- 128 curated property editors, derived from the declared metadata and a component-specific safety/ownership policy. Boolean, string, finite number, literal choice, color, local date and structured JSON editors preserve domain types. Numeric ratios remain 0–1, page numbers one-based and selection indices zero-based.
- Complex sample data can be edited in JSON using the same keys and value types as the initial example. Arrays are bounded to 20 items. Calendar dates in JSON use local `YYYY-MM-DDTHH:mm` strings that are revived to actual Date objects; date fields use `YYYY-MM-DD` and can clear Datepicker selection to null. The callback in Autocomplete and the Tree callback are trusted authored fixtures, not arbitrary editable JavaScript. Other declared properties remain visible as reference-only. `nativeAttrs`, `styleValue`, URLs, arbitrary callbacks and ownership mode switches are intentionally not editable.
- Edit existing default/named slot text, including nested text in the authored composition. This is plain text, not an HTML editor; template-expression delimiters are rejected to protect generated source. Existing structured children and slot attributes remain intact. Card uses the playground's local illustration instead of the consumer-provided example image URL. Replace that URL with your own asset when copying the sample into an application.
- Native TypeScript, React TSX, Angular standalone and Vue SFC source is regenerated from the current configuration by the same renderer used for the framework usage reference. Copy uses the Clipboard API where permitted; select the source manually if the browser blocks it. The preview always uses native components. Source snippets for frameworks are not compiled in the browser. Angular uses the normal application-level stylesheet setup.
- A bounded, newest-first 50-entry log records native click and known EUI events bubbling from the preview, including their safely formatted detail. Programmatic events are not represented as browser user actions. Controlled Input accepts its valueChange requests and Snackbar accepts dismissing by setting open=false. Other recipes preserve their original ownership. Uncontrolled accepted interactions are not written back as initialization source.
- Public zero-argument methods may be invoked against the current hydrated host; parameterized methods are listed but disabled. The result or error appears in the status area.
- Switch the document scheme (light/dark/system) or the preview direction (LTR/RTL). Choose a registered semantic or component token referenced by the selected component, enter a simple hex color, number or CSS length, and apply it through the public scoped theme controller. The CSS fragment is separate from framework source. Token value shape is not full CSS grammar or contrast validation. Reset tokens restores owned declarations; reset example and selection changes also clear token overrides and event history. Theme and direction preferences are retained across selection/reset.

## Lifecycle and source boundaries

Each inspector change remounts the example with fresh property values before insertion, so initialization-only defaults remain valid. Applying an edit intentionally resets transient uncontrolled interaction state. Event listeners are released on remount. A generation counter prevents a stale hydration completion from updating a newer preview. Preview token overrides use the existing runtime theme controller and its overlay bridge; this does not add another overlay implementation.

The server validates the manifest against the source inventory and canonical recipes. At startup TypeScript transpiles only checked-in recipe expressions into a static browser module. User-entered text, data and token values are never compiled or executed; native DOM properties and textContent are used for rendering. The source generator is browser-safe and shares the existing deterministic renderer. It serializes changed values into text snippets, not executable editor code. No new dependencies, package exports, core styles or component APIs are introduced.

## Verification

```sh
npm run test:tooling
npm run check:examples:types
npm run verify:metadata
npm run --silent test:playground:browser > playground-browser-096.json
npm run --silent audit:metadata > metadata-audit-096.json
npm run pack:check
```

The browser gate uses the existing Puppeteer development dependency, starts a loopback server on an ephemeral port, and reports actual lazy hydration for all 30 previews, all four code selections, representative property and slot editing, controlled value acceptance, Snackbar dismissal, local dates, structured data validation, scoped theming, public methods and discovery. `EUI_BROWSER_EXECUTABLE` may select an installed Chromium-compatible browser. Run after a fresh build. The report's `freshnessVerified:false` is intentional: it describes the build that was present, not proof it was freshly generated. The metadata audit's `playgroundReference` is a static contract, not browser certification. The browser check is separate from the mandatory existing accessibility smoke; additional responsive, keyboard and cross-browser QA belongs to Phase 11.
