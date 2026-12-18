# EUI-8.07 · CSS, fonts and assets (v0.0.77)

> Historical measurement: 0.0.117 removes Yekan Bakh from the distributable EUI package. The current policy is one bundled Hubot Sans face; see [typography](TYPOGRAPHY.md) and [performance budgets](PERFORMANCE-BUDGETS.md). Do not restore the old two-font distribution.

## Decision and scope

Start from approved v0.0.76 (v0.0.72 runtime). Do not reinstate the retired overlay patches. Keep all component code, CSS/Sass, design tokens, font bytes, Stencil output configuration, generated-file cleanup, public exports, dependencies and browser tests unchanged.

The `dist` output target copies `src/fonts` into `dist/collection/fonts` and `dist/ensemble-ui/fonts` in the archived distribution. Both WOFF2 pairs are byte-identical to their source. Only `dist/ensemble-ui/fonts` is referenced by the exported standalone stylesheet's relative URLs. The archived collection manifest and collection text files contain no reference to either font filename. The collection manifest and JS entries remain published. Generated runtime JS also embeds global styles; their URLs and behavior are not changed here. Static inspection is not proof of every external asset-copying convention.

Add `!dist/collection/fonts/*.woff2` immediately after `dist/` in the npm `files` array. The exclusion affects publication only, not the local compiler outputs or dev server. It retains all canonical font files, other asset types, the complete collection JS/metadata and all existing exports. No runtime optimization or font subsetting is attempted.

| Asset | Canonical bytes | Identical collection copy removed |
| --- | ---: | ---: |
| Hubot Sans variable WOFF2 | 170,164 | 170,164 |
| Yekan Bakh variable WOFF2 | 124,644 | 124,644 |
| Total | 294,808 | 294,808 |

## Delivery evidence

`performance/baselines/assets-archive-v0.0.77.json` (under `scripts/`) records a controlled actual npm pack comparison on the same archived generated files, same v0.0.77 metadata and documentation, changing only the exclusion rule. Archived output is from the supplied v0.0.50 distribution, not fresh v0.0.77 compilation. It lacks current Angular Forms outputs. All retained tarball file contents (except package.json's exclusion) must match. Compression statistics use the existing independent gzip level 9 and Brotli quality 5 methodology; these are not network bytes. Exact final tarball numbers are in the JSON rather than repeated here.

The archived package contains 30 CSS files totaling 209,038 bytes in the original v0.0.68 inventory, including the 11,848-byte global CSS. The component collection styles serve Stencil tooling and compiled entries contain their runtime style definitions. Removing these, generated JS copies or metadata could break supported consumption modes. Keep these assets. Existing `font-display: swap`, unicode ranges, family stack, variable weight/stretch and CSS URLs remain unchanged. The browser reports through v0.0.72 show the English fixture requesting the 170,164-byte Hubot font; this publication-only change does not reduce that request or guarantee improved browser loading time. Persian font behavior remains unchanged by source equivalence, not by fresh browser measurement.

## Verification

Five new tooling groups exercise actual npm pack selection (including a bracketed variable-font filename), missing/altered canonical fonts, divergent or unique collection fonts, direct collection references, leaked copies and absence of collection copies. `npm run pack:check` now verifies canonical files are packed and identical to source, verifies excluded top-level WOFF2 copies are identical, and rejects direct collection references to the known filenames. This is a conservative static check, not a general JS/CSS dependency resolver. It runs in the explicit pack check, not the ordinary compiler pipeline. Run it before distributing a package. A future unique asset or collection reference requires revisiting the exclusion rather than weakening verification.

## Compatibility and remaining work

A consumer relying on the undocumented `dist/collection/fonts` location in the published tarball must use `dist/ensemble-ui/fonts` instead or restore the exclusion rule. The public `styles.css` export and its relative font URLs remain intact. Fresh Stencil compilation, all current export checks, framework consumer builds and browser validation must be performed locally. This environment lacks the complete compiler dependencies; archived pack evidence is not an authoritative new build. No new browser fixture is added. Do not claim browser latency improvements from package size savings.

Yekan Bakh's existing stylesheet header identifies proprietary licensing and an unfilled license placeholder. Confirm redistribution rights before public distribution. This mission does not verify licenses or modify, subset or redistribute separate font assets in the source patch.

## Local acceptance

Apply over v0.0.76. Run `npm run typecheck`, `npm run build`, `npm run pack:check`, `npm run test:browser:a11y`. Generate a fresh package report using `npm run --silent audit:performance -- --label "v0.0.77 fresh local build" > performance-package-077.json`. Check two canonical fonts in package inventory, no duplicate collection WOFF2 files, all exports present. In your existing showcases verify English/Persian text, light/dark, LTR/RTL and custom font stacks. No extra computation or browser performance reports are required for a packaging-only change.
