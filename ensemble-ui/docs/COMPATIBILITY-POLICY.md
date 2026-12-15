# Public compatibility and versioning policy

Ensemble UI is pre-stable until the approved 1.0.0 release. The following policy is the proposed maintenance contract for that release and our conservative review practice during the remaining Overdrive missions. Passing a static gate does not authorize distribution.

## Versioning

Follow [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html) for the public contract after 1.0.0. The private 0.0.x mission numbers identify development milestones, not stable compatibility promises. Preserve published version contents; corrections require a new version. Use normal `MAJOR.MINOR.PATCH` versions for the current gate; formal prerelease-tag handling is a future release-pipeline extension, not silently accepted by this checker.

| Version change after 1.0 | Meaning | Examples |
| --- | --- | --- |
| Patch | Backward-compatible corrections and maintenance | Fix documented behavior, internal performance, compatible dependency fix. |
| Minor | Backward-compatible additions or deprecations | Optional prop, new component, new opt-in token, documented deprecation with existing behavior preserved. |
| Major | Backward-incompatible public changes | Remove or rename a tag/export/token, require a formerly optional prop, change event payload or ownership semantics, narrow supported peer ranges, remove a supported metadata schema. |

A bug fix can be breaking if existing supported consumer code depends on behavior being changed. Changes to types, defaults, overloads, supported engines, runtime behavior, CSS variable semantics or schema shape require review rather than automatic classification. Additions are not automatically compatible (for example a required property or a new overload that changes inference). Review the highest impact across all integration approaches; reset lower version parts for a minor or major transition. A major bump does not by itself approve a change. Record the impact in the changelog and, where needed, a migration guide. Retain the prior released snapshot in version control and explicitly review a new baseline for each approved release; a stable baseline must represent the last accepted release, not arbitrary local output.

## Supported surfaces

- All registered `eui-*` elements, including supporting registrations; documented properties, attributes, defaults, methods, events and their payloads/flags, named and unnamed slots, supported native form behavior, keyboard/interaction and accessibility contracts.
- Documented root, Native loader, individual component and legacy alias paths, Angular/React/Vue wrappers and Forms, runtime theme, global stylesheet and metadata exports. TypeScript public declarations and referenced types, registration ownership, SSR/hydration boundaries and Forms value ownership are part of consumer compatibility. Existing public aliases remain supported until formally deprecated and removed.
- Named public design tokens, their layer/meaning/default relationships, supported external override and icon variant/name combinations. Internal CSS selectors, private variables, shadow implementation details and raw asset file locations are not general customization contracts. A visual change may still require compatibility review if it violates documented behavior or approved accessibility expectations.
- Metadata schema version, documented field meanings, public type descriptors, names and contracts; additive optional fields require compatible handling. Example text, editor recipes, descriptive copy and source paths are reference material, not fixed behavioral API. Do not execute recipe source strings. For breaking schema changes provide a migration and, where feasible, a parallel compatible reader/export; coordinate the package major version with schema versioning. Consumers should check the schema and feature-detect optional fields.
- Published peer dependency and Node engine ranges define supported installation boundaries, not proof every combination has been tested. The tested consumer/browser profiles remain the evidence boundary. Dropping support requires major-version review.

Private helpers, unexported modules, generated chunk names and compiler layouts, build/test scripts and undocumented internal DOM structure are not promised public interfaces. Shipped declarations are scanned conservatively even where a file is only transitively referenced; changes to internal declarations may require review without being breaking. Package composition is separately guarded. See [API conventions](API-CONVENTIONS.md), [metadata contract](METADATA-CONSUMER.md), [token reference](TOKEN-STYLE-REFERENCE.md), [framework usage](FRAMEWORK-USAGE-REFERENCE.md) and [SSR and hydration](SSR-AND-HYDRATION.md).

## Deprecation lifecycle

For stable releases, announce a deprecation in a minor release, record the affected symbol, first deprecated version, replacement (or reason none exists), migration and earliest removal major. Use supported JSDoc/metadata deprecation annotations where available. Preserve existing behavior and wrappers; do not remove an API in a patch/minor release. Allow at least one released minor containing the deprecation before removal in a later major; document the removal and provide migration tests. Security emergencies require explicit maintainer review and communication, not silent policy bypass. Existing legacy APIs are not newly deprecated by this mission.

## Maintainer verification

After a complete build, `npm run --silent audit:contracts` compares source declarations, package fields and ordered export conditions, peer and engine ranges, verified metadata contracts, token definitions, icon names and reviewed packaged declaration fingerprints against `scripts/validation/compatibility-baseline.json`. The existing source-only `verify:api` and metadata checks remain independent. Package verification (and therefore the ordinary build and prepack) requires the broader compatibility comparison. `pack:check` separately verifies that the reviewed declaration paths actually appear in the pack inventory.

The initial snapshot records v0.0.112 source and archived compiled declarations with metadata reconciled to source. Its compiled provenance is not fresh-build evidence. Fingerprints ignore ordinary comments and whitespace outside syntax, while retaining syntax, reference directives and JSDoc tag names. Semantic type equivalence and prose meanings are not inferred. A regenerated declaration may legitimately differ; review the reported path instead of automatically accepting it.

A candidate can be written outside the checkout with `npm run --silent audit:contracts -- --snapshot` redirected to a file. This does not overwrite the baseline. All additions, removals and changed entries block the normal comparison until explicitly reviewed. Compare the candidate to the prior snapshot, inspect source/declaration diffs, classify impact, validate the chosen version, update changelog/migration guidance, run relevant regression tests and only then deliberately commit a reviewed snapshot. Baseline changes do not replace behavioral tests or grant release approval. Same-version comparisons are allowed for verifying an existing baseline, not republishing changed content.

The checker is not a TypeScript assignability engine, browser matrix, exhaustive semantic comparison, package freshness proof or license/security gate. It cannot infer behavioral breaks from unchanged signatures, CSS accessibility regressions or external dependency interactions. Final same-artifact acceptance, legal/security clearance and distribution authorization remain mandatory.
