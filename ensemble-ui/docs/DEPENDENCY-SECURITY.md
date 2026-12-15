# Dependency and security maintenance

Ensemble UI is private. A development build is not security acceptance. The producer and four showcase applications have independent npm lockfiles; audit each rather than treating the producer's tree as the whole repository.

## Read-only inventory and advisory checks

From `ensemble-ui/`:

```sh
npm run --silent audit:dependencies
```

This works without installation, browser downloads or network access. It fingerprints all five manifests and lockfiles, inventories declared dependency roles, locked entries, local links, install-script flags, registry origins, license declarations and integrity fields, compares root declarations to lockfile headers, and matches the selected advisory ranges in `scripts/validation/dependency-policy.json`. `inventoryPassed` means the inventory is structurally usable, not that all dependencies are safe. `releaseReady` is false without live evidence and resolution of static findings. Non-development lockfile entries are not a list of code bundled into EUI. The audit does not verify tarball bytes, full semver graph resolution, installed package contents, registry signatures, or actual install-script bodies.

For a network-enabled, authorized registry environment, run:

```sh
npm run --silent audit:security
npm run --silent verify:security
```

The first collects npm audit v2 JSON for all five lockfiles, including development, optional and peer dependencies. It fails on any nonzero findings, unavailable, malformed or inconsistent results. The second additionally blocks unresolved static findings. Online commands reject an explicitly offline npm environment and request online rather than cached advisory results. Both use the configured npm registry and send dependency information to that registry; only run them when this disclosure and the registry are approved. Neither runs `npm install`, `npm audit fix`, lifecycle scripts or a browser download. npm may write its ordinary cache/log files. A successful online audit only covers advisories known to the configured registry at execution time. Retain the JSON outside the repository with its timestamp and input digests. Do not use an old report for a changed lockfile or as proof of a fresh install. `prepublishOnly` requires both license and security gates; `private: true` remains mandatory. Neither gate grants publication authorization.

## Current open reviews and remediation

- Nested `@stencil/postcss` uses PostCSS 8.3.11. Review a compatible plugin upgrade or narrowly scoped override to a verified patched version; compile tokens/CSS and run visual regressions after a change. Do not process untrusted external CSS with the existing tooling. [GHSA-7fh5-64p2-3v2j](https://github.com/advisories/GHSA-7fh5-64p2-3v2j) and [GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) are selected findings, not the entire PostCSS advisory history.
- The showcase Vite versions are affected by [GHSA-p4f5-76q4-ffq7](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7) when exposed to the network. Angular's transitive Vite 7.1.11 must be updated via a compatible Angular build tool or reviewed override; React 8.2.0 and Vue 8.2.1 require compatible patched Vite builds. The corresponding minimum patches for that advisory are 7.3.8 and 8.2.5, not a statement that those versions are free of other advisories. Keep all showcase dev servers on localhost; do not override with `--host`, proxy/tunnel them or serve them to untrusted users. Loopback defaults are exposure reduction, not a vulnerability fix. [GHSA-p9ff-h696-f583](https://github.com/advisories/GHSA-p9ff-h696-f583) and [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) are also tracked.
- Three producer Angular tarballs (`@angular/common`, `@angular/forms`, `@angular/platform-browser` 20.3.30) lack integrity strings. Recover verified registry metadata in an isolated workspace; do not manufacture checksums or mark them approved without bytes/provenance.
- Install-script flags require exact package path, version, integrity and documented review before approval in the policy. Native binaries, esbuild, Puppeteer downloads and platform-specific optional packages need particular attention. A flag is not proof of malicious code. Inspect installed package manifests, scripts, package contents and download origins before permitting any lifecycle execution. Keep approvals scoped to exact identities; an upgrade invalidates the old approval.
- The obsolete Angular wrapper link was removed from both showcase locks. Local `file:../ensemble-ui` links remain intentional; npm can retain historical linked-package metadata. A clean isolated installation is still required to verify lockfile and link reproducibility. Do not hand-edit registry resolutions or assume a local link snapshot represents the current producer.
- Declared dependency licenses are not installed license texts. Map actual compiled third-party code, collect required notices and review source/asset rights with [Asset licensing](ASSET-LICENSING.md) and the packaging mission.

## Updating dependencies safely

Work in a disposable checkout with the correct Node/npm versions, approved registry/cache and no secrets. Capture current inventory and audit output first. Review exact requested ranges and transitive changes; resolve the relevant package only, regenerate lockfiles using npm, compare every resolution and integrity change, and re-audit. Inspect lifecycle scripts before enabling them. A deliberate clean install may remove an existing installation; never use it on a working checkout merely to validate this audit. Do not use `npm audit fix --force` or blind upgrades. Validate affected consumer builds, full source tests and relevant browser matrices; repeat exact-candidate acceptance before stable distribution. No automatic acceptance or security exception is introduced here.
