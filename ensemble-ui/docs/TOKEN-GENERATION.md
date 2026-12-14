# Token generation and validation (EUI-4.09)

## Source of truth

- `packages/core/tokens/{colors,spacing,radii,shadows,typography,transitions}.ts`: primitive values and case-sensitive names.
- `packages/core/tokens/semantic.json`: light/dark primitive mappings for semantic hooks.
- `packages/core/tokens/component.json`: component ownership and fallback mappings.
- `scripts/validation/audit-tokens.mjs`: the explicit external hook list (`--icon-color`), literal reference scanner and shared metadata definitions.

The 91 primitive definitions, 40 semantic roles, 67 component hooks and one external Icon hook are unchanged in v0.0.35. Semantic and component hooks remain unset in the generated root stylesheet, so local primitive overrides are not masked. The 23 unused primitives are retained for downstream applications.

## Developer workflow

1. Edit the canonical source or registry, not a generated file. Preserve existing token names unless a compatibility change has been explicitly reviewed.
2. Run `npm run tokens`. The unified generator compiles the primitive source with the existing TypeScript compiler into a temporary directory, validates the candidate and renders both checked-in outputs: `packages/core/theme/tokens.scss` and `packages/core/theme/tokenNames.ts`. It removes the temporary compilation directory and writes only changed outputs. Invalid input is rejected before either generated source is written.
3. Review both generated outputs in Git. Run `npm run verify:tokens` to check the sources and compare the expected outputs without writing to the repository. Missing or stale output fails with a nonzero exit status. CRLF and LF checkout line endings are treated as equivalent, but other content differences are not ignored.
4. Run `npm run test:unit`, `npm run verify:api` and `npm run build`. The new permanent source tests check generation from canonical sources. `build:prepare` invokes `verify:tokens` before cleaning or regenerating build artifacts, so stale checked-in output is not silently repaired by a normal production build. Development asset generation validates and updates outputs as before.

`npm run audit:tokens` remains the read-only, non-failing inventory command for source statistics. For JSON without npm log output, run `node scripts/validation/audit-tokens.mjs`. It is not a substitute for the strict gate.

`generate:assets` now invokes the unified `tokens` command before icon generation. The old `generate:tokens` script is still available for compilation into the legacy `dist-tokens` scratch folder; `generate:dist-tokens` and the old `node scripts/generation/generate-theme-token-names.mjs` entry both delegate to the unified generator, which always compiles fresh sources. The old direct invocation of compiled `dist-tokens/generate-tokens.js` is no longer a generation command: it exports pure rendering functions. No compiled generator artifacts are shipped in this source patch.

## What the gate checks

| Check | Policy |
| --- | --- |
| Primitive source | Reject malformed leaf values, empty groups, cycles, duplicate flattened names and invalid keys; preserve the case and insertion order of existing names. |
| Generated primitive CSS | Only literal custom-property declarations in `:root`; no duplicate names, `var()` dependencies or `!important`. Typography sizes must be positive px values, except the three rem-based Button size primitives added in EUI-5.05; weights are integers 100–900. |
| Registry structure | Both JSON registries must exist and be nonempty; reject duplicate JSON keys (including escaped equivalents), malformed entries, invalid names and collisions across layers. |
| Fallback graph | Semantic roles point to primitives. Component roles point to primitives or semantic roles, not other component roles. Owner names and references must match. |
| Reference integrity | Reject missing required names, undeclared external fallback hooks and unregistered `--eui-*` roles. The explicit `--icon-color` hook requires a fallback. |
| Scheme correctness | Verify the actual light/dark fallback of every literal semantic reference in supported stylesheet declarations using the existing PostCSS parser. As of EUI-5.05, shared semantic roles are verified after explicit declaration-mixin expansion in each consumer context. |
| CSS ownership | Registered semantic and component hooks remain unset by library defaults; no unconditional aliases may mask local overrides. |
| Typography | Detect the known font-size-as-font-family mistake. |
| Generated output drift | Compare freshly rendered primitive CSS and runtime names/typography defaults with both checked-in files. |
| Metadata | Use the same primitive and fallback definitions; preserve light fallback expressions and the existing schema. |
| Unused tokens | Report, retain; never delete automatically. |

A static check does not evaluate arbitrary Sass expressions, dynamically assembled names, CSS value grammars, import graphs, runtime inheritance, or actual computed styles. Local declaration presence is not proof of cascade availability. The existing Sass compilation regression and real framework builds remain required. The gate is scoped to the core component SCSS/TSX and global theme SCSS/TSX source inventory, not application-owned CSS or showcase token maps.

## Metadata

Metadata extraction follows each included component's literal `@Component` `styleUrl` / `styleUrls` associations (single path, array or mode object), including paths outside its immediate directory, plus literal references in its own TSX source. It no longer attributes arbitrary sibling stylesheets to a component just because they share a directory. Shared styles are attributed in full, not split by selector. Recursive Sass imports, computed style paths and complete nested-component manifest discovery are not included in this release. The existing top-level component manifest inventory and `{ name, value? }` schema remain unchanged. The Icon external hook still has no fabricated value.

## Release compatibility

This is a generation and tooling release: no component implementation, SCSS declaration, public runtime method, registry value, generated CSS, generated runtime type, showcase source, or dependency version changes. `createThemeController`, `createBrandTheme`, `createTypographyTheme`, color scheme behavior and existing token precedence are unchanged. Metadata output is regenerated by the normal build, not edited manually. Full typed metadata schema and discovery improvements belong to Phase 10.
