# Changelog

## 0.0.8

### EUI-2.01 · Shared native attribute forwarding

- Centralized host attribute filtering in `packages/core/utils/helpers/nativeAttributes.ts` and migrated all 39 existing forwarding implementations.
- Component-owned exclusions now match case-insensitively, including camelCase names and their kebab-case aliases. Shared exclusions are `class`, `styleValue` and `nativeAttrs`.
- Preserved native attribute values, per-component exclusion lists, target elements, public props and events, and explicit `nativeAttrs` spread precedence.
- Added seven focused unit tests and integrated `npm run test:unit` into the existing build pipeline.
- Synchronized the root package version and lockfile. No dependency versions changed.

Host ID duplication, native boolean interpretation, runtime attribute observation and component-specific forwarding destinations are unchanged; they require separate compatibility review.

## 0.0.7

### EUI-1 · Foundation and packaging

- Repaired public package exports and declaration resolution; removed obsolete starter exports and unused dependencies.
- Kept the bundled icon generator independent of sibling projects and hardened build cleanup.
- Added package verification and seven tooling regression tests.
