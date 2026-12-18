# Dependency and security maintenance

> The 1.0.0 publisher policy applies to the npm producer. The full workspace audit still reports every showcase finding. `verify:security` requires a clean live producer audit and no unreviewed producer findings, with exact reviewed disabled-lifecycle identities recorded in the source policy. This is a producer lockfile check; it does not certify fresh consumer resolutions.

A development build is not security acceptance. The producer and four showcase applications have independent npm lockfiles; audit each rather than treating the producer's tree as the whole repository.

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

The first collects npm audit v2 JSON for all five lockfiles, including development, optional and peer dependencies. It fails on any nonzero findings, unavailable, malformed or inconsistent results. The second evaluates the producer-specific release gate; changes to reviewed lifecycle identities are flagged and block the producer. Online commands reject an explicitly offline npm environment and request online rather than cached advisory results. Both use the configured npm registry and send dependency information to that registry; only run them when this disclosure and the registry are approved. Neither runs `npm install`, `npm audit fix`, lifecycle scripts or a browser download. npm may write its ordinary cache/log files. A successful online audit only covers advisories known to the configured registry at execution time. Retain the JSON outside the repository with its timestamp and input digests. Do not use an old report for a changed lockfile or as proof of a fresh install. `prepublishOnly` requires both license and security gates; `private: true` remains mandatory. Neither gate grants publication authorization.

## Original findings (before first-wave remediation)

- Nested `@stencil/postcss` uses PostCSS 8.3.11. Review a compatible plugin upgrade or narrowly scoped override to a verified patched version; compile tokens/CSS and run visual regressions after a change. Do not process untrusted external CSS with the existing tooling. [GHSA-7fh5-64p2-3v2j](https://github.com/advisories/GHSA-7fh5-64p2-3v2j) and [GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) are selected findings, not the entire PostCSS advisory history.
- The showcase Vite versions are affected by [GHSA-p4f5-76q4-ffq7](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7) when exposed to the network. Angular's transitive Vite 7.1.11 must be updated via a compatible Angular build tool or reviewed override; React 8.2.0 and Vue 8.2.1 require compatible patched Vite builds. The advisory lists minimum fixes 7.3.8 and 8.2.5; for npm installation on the 8.2 line use 8.2.6 with Rolldown 1.2.18. Neither is a statement that these versions are free of other advisories. Keep all showcase dev servers on localhost; do not override with `--host`, proxy/tunnel them or serve them to untrusted users. Loopback defaults are exposure reduction, not a vulnerability fix. [GHSA-p9ff-h696-f583](https://github.com/advisories/GHSA-p9ff-h696-f583) and [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) are also tracked.
- Three producer Angular tarballs (`@angular/common`, `@angular/forms`, `@angular/platform-browser` 20.3.30) lack integrity strings. Recover verified registry metadata in an isolated workspace; do not manufacture checksums or mark them approved without bytes/provenance.
- Install-script flags require exact package path, version, integrity and documented review before approval in the policy. Native binaries, esbuild, Puppeteer downloads and platform-specific optional packages need particular attention. A flag is not proof of malicious code. Inspect installed package manifests, scripts, package contents and download origins before permitting any lifecycle execution. Keep approvals scoped to exact identities; an upgrade invalidates the old approval.
- The obsolete Angular wrapper link was removed from both showcase locks. Local `file:../ensemble-ui` links remain intentional; npm can retain historical linked-package metadata. A clean isolated installation is still required to verify lockfile and link reproducibility. Do not hand-edit registry resolutions or assume a local link snapshot represents the current producer.
- Declared dependency licenses are not installed license texts. Map actual compiled third-party code, collect required notices and review source/asset rights with [Asset licensing](ASSET-LICENSING.md) and the packaging mission.

## Updating dependencies safely

Work in a disposable checkout with the correct Node/npm versions, approved registry/cache and no secrets. Capture current inventory and audit output first. Review exact requested ranges and transitive changes; resolve the relevant package only, regenerate lockfiles using npm, compare every resolution and integrity change, and re-audit. Inspect lifecycle scripts before enabling them. A deliberate clean install may remove an existing installation; never use it on a working checkout merely to validate this audit. Do not use `npm audit fix --force` or blind upgrades. Validate affected consumer builds, full source tests and relevant browser matrices; repeat exact-candidate acceptance before stable distribution. No automatic acceptance or security exception is introduced here.

## Historical first-wave remediation proposal (v0.0.119)

The selected advisory fixes are a **candidate**, not installed or approved changes. The source manifest and lockfile resolutions remain unchanged in this tooling increment. Review the [upstream Vite advisory](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7) (2026-11-10) and [PostCSS advisory](https://github.com/postcss/postcss/security/advisories/GHSA-fxqj-rqcc-2cmp) (2026-07-24). The proposed exact versions are intentionally constrained to the existing framework/compiler generations, not claimed to be the latest or free of other vulnerabilities:

| Project | Proposed change |
| --- | --- |
| Producer | Override the deprecated Stencil PostCSS plugin's nested PostCSS to 8.5.26, already locked at the producer root. Validate CSS compilation; replacement of the deprecated adapter is separate work. |
| Angular and Angular Web | Override Vite to 7.3.8 and PostCSS to 8.5.26 in each independent application; test actual Angular CLI integration because the builder currently pins Vite. |
| React and Vue | Pin direct Vite to 8.2.6 and scope a Rolldown 1.2.18 override to Vite. The advisory names 8.2.5, but that version was not published on npm; 8.2.6 uses the published Rolldown 1.2.18 patch. The upstream Vite fix relies on the native Rolldown fix; check resolved native binding versions as well. |

The three missing Angular integrity fields must be obtained from exact-version registry metadata matching the existing tarball URL. Do not copy hashes from different versions or hand-edit dependency trees. The offline policy is still a selected advisory check; live audits, package provenance, lifecycle review, compatibility and full quality evidence remain mandatory.

Read-only plan (includes discovered installed lifecycle commands, not execution or approval):

```sh
npm run --silent audit:remediation
```

Explicit network-enabled resolution to a **new external directory** whose parent already exists (example for macOS/Linux):

```sh
npm run --silent audit:remediation -- --resolve "$HOME/Desktop/EUI-security-119"
```

The resolver copies only the five package manifests and lockfiles and the dependency policy. It proposes constrained manifest changes in that external tree, verifies published exact target metadata before any resolution, queries missing integrity metadata, and runs npm `install --package-lock-only --ignore-scripts` with strict peer resolution, explicit notice-level logging (even under a silent parent), and public registry flags. It performs no dependency installation, browser download, script execution, source changes, or publication. npm may write its ordinary cache/log files and use user-level npm configuration; only run against an approved registry environment. The resolver records every changed lockfile row, rejects unexpected direct dependency changes and checks exact target resolutions and the selected advisory policy. It then requests separate live npm audit results for all five candidate locks. `resolutionPassed` and `onlineAuditPassed` are separate; an unavailable or non-clean audit yields a nonzero exit. `releaseReady` is always false. A failed run leaves the candidate and diagnostic report in place; do not overwrite or use a failed candidate.

Send `security-resolution-report.json` and the candidate's ten package/lock files for review before adopting any changes. The report can contain registry diagnostics, installed command strings and dependency metadata: review it for sensitive information before sharing. Do not copy candidate files back automatically. Verify resolved artifact bytes via a clean `npm ci` in an isolated checkout, inspect install-script bodies and native/optional binaries, run actual build and consumer tests, then repeat security and licensing audits. Keep the four showcase servers on loopback; do not expose them to the network. The three deprecated-dependency warnings are not resolved merely by an override; migrate obsolete adapters and review transitive dependencies separately rather than force upgrades.

## First-wave lockfile adoption (v0.0.120)

The reviewed MacBook registry resolution from v0.0.119 is adopted as a **private development checkpoint**, not release approval. The five manifest/lock pairs match their reported SHA-256 values; all original package records reconcile against the reported change rows. The Angular Web original raw fingerprint differs, but parsed original records and non-package lock headers reconcile. Only the producer version and four local-link version snapshots are bumped after adoption; registry resolutions and integrity strings are retained. The uploaded audit is historical evidence for the original candidate, not a fresh audit of these version-bumped inputs.

The previous 14 selected advisory matches and three missing integrity fields are resolved in the candidate lockfiles. Two new nested esbuild instances increase unreviewed install-script occurrences from 17 to 19. Four completed audits reported 164 package-level findings (2 low, 70 moderate, 83 high, 9 critical), not distinct advisories; the React audit timed out. No clean audit is claimed. The additional offline advisory intervals track selected stable-version branches from the registry report for cross-spawn, piscina, proxy-addr and tar; they do not represent the complete advisory database or certify any version as safe. The online audit now allows 120 seconds per project, with a 30-second fetch timeout and explicit notice logging, but still fails closed on timeout or findings.

Do not rerun the historical first-wave resolver expecting security clearance: its target set is intentionally limited, and the expanded policy will expose the remaining findings. Do not run automatic fix, force install, expose dev servers, or approve lifecycle scripts from command names alone. Review remaining critical/high findings and their parent dependencies, including supported major upgrades where needed; resolve further targets outside the repository. Validate fresh installs in an isolated checkout with no credentials, scripts disabled initially, and inspect lifecycle bodies before execution. Fresh compilation, browser/consumer QA, current audits and all licensing clearance remain required.


## Second-wave candidate preparation (v0.0.121)

The 2026-12-16 live audit of 0.0.120 completed on all five lockfiles (181 package-level entries, including 10 critical, 86 high, 83 moderate and 2 low). The counts include repeated projects and downstream dependency warnings. The policy records selected stable-version intervals for the targeted package families and tar; it is not an exhaustive advisory database or prerelease range engine.

From the producer, inspect the proposal without network access:

```sh
npm run --silent audit:remediation -- --wave2
```

To resolve it in a new external directory (requires authorized public npm registry access):

```sh
npm run --silent audit:remediation -- --resolve-wave2 "$HOME/Desktop/EUI-security-121"
```

For coordinated framework upgrades, stale Angular direct cohort records (and their nested package subtrees) are removed only from the disposable lock seed before npm resolution. The corresponding Vue runtime/compiler cohort is refreshed when its direct Vue version changes. Unrelated records and the original source lockfiles are preserved; the report records `seedRefreshes` and computes final changes against the original locks. This prevents old exact-version peer anchors from obstructing coordinated resolution, without disabling strict peer checks. A failed candidate is not usable.

The resolver retains the first-wave pins; coordinates Angular framework packages at 20.3.34 and CLI/build at 20.3.43, and aligns Vue at 3.5.42. These are candidate patch-line targets, not a claim of latest releases or ongoing vendor support. Selected version-scoped transitive pins cover cross-spawn, piscina, proxy-addr, source-map-js, ws, fast-uri and additional Angular tooling dependencies. Every exact version must first have published registry metadata with valid SHA-512 integrity. No source resolution or lifecycle execution occurs. The report retains manifest/lock fingerprints, complete lock record diffs, direct-dependency drift, candidate static findings and independent online audits. Resolution success covers the selected target set only. Remaining static advisories, including tar, are not waived and all online findings remain blockers. Unrelated direct changes require explicit review. Override compatibility with parent package APIs, native binaries and fresh consumer builds remains unverified.

`tar` 6/7 remains a blocker; the 7.5.19 fix is insufficient for the later high-severity findings. See [GHSA-7c32-79xj-j3jp](https://github.com/advisories/GHSA-7c32-79xj-j3jp) and the [tar migration notes](https://github.com/isaacs/node-tar/blob/main/CHANGELOG.md). Version 8 changes stream and extraction APIs; review parent consumers and upgrade them before forcing any archive-library replacement. Other major-version migrations (including legacy Jest/glob, minimatch, Zod, CSS selectors, archive extraction and browser tooling) are not automatically attempted. Keep localhost-only dev servers and do not process untrusted archives. Angular 20 support status requires a separate maintenance decision before production; do not silently change the published peer range.

Upload the staged `security-resolution-report.json` and five manifest/lock pairs for review, even on failure. Do not copy candidate locks into the working repository or run a full install/build before review. No rights or lifecycle approval is granted. The normal strict release gate is unchanged.

### Retry a fully resolved wave-two candidate with stale scoped overrides

If all five npm resolutions finished but some scoped overrides retained old lock records, use the prior **external** candidate as a read-only seed. Keep its original report and all five manifest/lock pairs plus the dependency policy intact:

```sh
npm run --silent audit:remediation -- --retry-wave2 "$HOME/Desktop/EUI-security-121-retry" "$HOME/Desktop/EUI-security-121-retry2"
```

The retry verifies the original source fingerprints, prior manifest/lock digests, exact proposed manifests, dependency inventory and direct-drift constraints. It only accepts stale scoped target issues, not failed/incomplete npm resolutions or unrelated target mismatches. It removes the stale major-scoped records and their nested subtrees from the disposable seed, rechecks just the affected exact registry pins, and resolves only affected projects. Unaffected manifest/lock bytes are copied unchanged. All five audits run anew. Complete lock changes are still computed against working source, not the previous candidate. Previous and source inputs must remain unchanged. No adoption, lifecycle execution or release authorization occurs. Use a new external destination, keep prior evidence, and share the new report and manifest/lock files. A clean audit does not waive remaining static advisories or licensing and lifecycle review.


## Second-wave adoption (v0.0.122)

The reviewed retry2 candidate passed all selected wave-two targets. All 11 original source digests and ten candidate manifest/lock digests match; every reported lock change row and the direct dependency constraints reconcile. The actual registry records are retained exactly; only producer version headers and the four local producer link version snapshots are bumped. The existing policy and strict publication checks remain unchanged. The prior resolver commands are historical and should not be rerun to chase remaining findings.

The candidate online audit reported 106 package-level findings (28 high, 78 moderate, no critical or low), including downstream warnings and repeated projects. Vue reported zero. This is historical evidence for the submitted candidate, not installed-code certification or a new audit of the bumped inputs. The offline inventory retains 30 tar advisory matches (28 high, two moderate) and 19 lifecycle reviews. No approvals are granted.

Prioritize remaining directly affected package chains: producer browser tooling (basic-ftp, extract-zip, zod), React router and Zod, Angular archive/tooling and request parsing dependencies, and shared brace-expansion/minimatch/semver/glob families. Inspect the parent APIs and supported versions before choosing new targets; do not use npm's suggested major upgrades/downgrades blindly or force tar 8 into older consumers. Preserve the existing public peer ranges pending a separate supported-framework decision. Keep localhost-only servers and avoid untrusted archives.

After applying the adoption patch, run the focused dependency-security tests and read-only `npm run --silent audit:dependencies`. No fresh dependency installation or build is required to validate this lockfile checkpoint. Fresh isolated install, lifecycle body review, full build and consumer QA, current clean audits and licensing clearance remain mandatory before release. Do not publish or deploy.


## Third-wave preparation (v0.0.123)

The accepted 0.0.122 inventory matches all ten uploaded manifest/lock fingerprints. The last candidate audit reported 106 package-level findings (28 high, 78 moderate). Third-wave preparation adds direct advisory intervals from that evidence and reviewed semver/tmp follow-ups; it does not change installed or locked registry versions. Use `npm run --silent audit:remediation -- --wave3` for an offline plan and `npm run --silent audit:remediation -- --resolve-wave3 <new external directory>` for the isolated network-authorized candidate. Exact registry metadata is checked before resolution. All five projects are resolved because the producer manifest is linked by each showcase; all five audits are collected. The previous wave targets and strict peer, integrity, drift and release gates are retained.

Puppeteer 26.2.0 is a proposed development-tool migration (Node 22 or newer required for that tool; verify exact registry engine constraints, use a supported Node version). Await the Angular wrapper runner's executablePath for compatibility with both the existing and proposed Puppeteer. No public consumer engine/peer change. Browser smoke tests, native and Angular consumers, performance and visual verification must run after adoption; browser downloads are not performed during lock resolution. The `moment` patch is a runtime transitive change under jalali-moment: verify Persian/Gregorian calendar and date input behavior after adoption. Same-major overrides still require integration validation (notably Angular CLI's exact semver pins and body-parser/qs).

Do not force tar 8 into the existing pacote 21.5.1 / node-gyp 12.4.0 consumers. Glob 7/13, minimatch 10 and css-what 7 also require parent compatibility work; leave their advisories explicitly open rather than override incompatible major versions. A successful partial resolution is not security clearance. All audit findings remain recorded, 19 lifecycle reviews require independent evidence, and no publication is authorized.


### Third-wave registry correction (v0.0.123 hotfix)

The first wave-three preflight returned E404 for `follow-redirects@1.15.12` before any seed refresh or resolution. The reviewed advisory [GHSA-r4q5-vmmm-2653](https://github.com/advisories/GHSA-r4q5-vmmm-2653) actually fixes the issue in 1.16.0; the later [GHSA-q3jh-wrc6-jgq8](https://github.com/advisories/GHSA-q3jh-wrc6-jgq8), [GHSA-8r9p-f939-6h3c](https://github.com/advisories/GHSA-8r9p-f939-6h3c) and [GHSA-mrwp-f3q8-3g9p](https://github.com/advisories/GHSA-mrwp-f3q8-3g9p) require 1.16.1 or 1.16.2. The proposed same-major pin is now 1.16.3 (listed on the public npm package page); actual registry metadata and compatibility still require validation. Correct the earlier advisory interval and retain all three follow-up rules. No manifest or source lock change is made. Wave three checks all 18 exact targets and reports `registryPreflight.passed` and `registryPreflight.failed` together with raw stage diagnostics, then refuses resolution if any check failed, including invalid integrity metadata. Checks remain sequential and bounded. Use a new external output directory and keep the original failed evidence. Review logs before sharing. All other release blockers remain open.


## Third-wave adoption (v0.0.124)

The maintainer's retry candidate passed all 18 registry preflights and five strict resolutions, with matching source and candidate fingerprints, complete lock-record diffs, no unexpected direct drift, no selected-target mismatch and no stale linked producer metadata. Adopt the registry-generated package records without alteration; only the producer and local link version headers advance to 0.0.124. This is a private checkpoint, not security clearance. All five submitted audits completed: 69 reported package-level findings (4 high, 65 moderate, no critical or low), including downstream warning chains. These are historical candidate audits, not a fresh audit of the renamed checkpoint. The remaining direct advisory groups are tar, glob, minimatch and css-what. Selected offline matches remain 90 advisory-to-path occurrences and 19 unreviewed install-script entries. No approvals are implied.

Puppeteer 26.2.0 and @puppeteer/browsers 3.3.3 require Node >=22.12.0. The installed toolchain is not validated by lockfile review; do not assume an old node_modules tree corresponds to the new locks. The consumer engine contract is unchanged. Before release, review the actual locked lifecycle scripts and package tarballs, perform fresh locked installs and compile/test the complete framework matrix (including Puppeteer launch, Angular wrappers and Moment/Jalali calendar behavior). Keep browser tooling on trusted local inputs; no external dev-server exposure. Remaining major migrations require review of actual parent requirements and APIs, not a blanket override or npm audit fix --force. Keep the four independent rights reviews and all release gates active.

## Fourth-wave major migration trial (v0.0.125)

Run `npm run --silent audit:remediation -- --wave4` for a read-only plan, or `npm run --silent audit:remediation -- --resolve-wave4 <new external directory>` for the isolated lockfile-only candidate. The fourth wave proposes minimatch 11.0.13, glob 15.0.3 (only modern glob 13), css-what 8.1.0, node-gyp 13.2.0 and tar 8.1.9 (only tar 8). All are candidate pins, not installed or verified compatible changes. Verify all five registry targets before resolution; retain strict peer and engine checks. Vue's unchanged lock is reused; audit all five trees. Preserve the earlier wave target checks and linked producer metadata.

These major-scoped overrides intentionally cross declared parent ranges and are an experiment, not approval. [Minimatch migration notes](https://github.com/isaacs/minimatch/blob/main/changelog.md) document removed APIs; [css-what releases](https://github.com/fb55/css-what/releases) document ESM-only output. [Node-gyp releases](https://github.com/nodejs/node-gyp/releases) document tar 8 support in 13.2.0. Do not blanket-upgrade callback-based glob 7 used by Jest/Karma/rimraf, or pacote's tar 7 stream dependency. Keep the two legacy advisory groups visible, including in the full release gate. Verify the actual node-gyp-to-tar edge.

`resolutionPassed` is lockfile-only acceptance for this experiment, not approval to adopt. Review changed parent package records, actual npm audit and runtime API compatibility. In a separate controlled workspace inspect lifecycle scripts before allowing any execution; validate Jest, Angular CLI/Karma, native tooling, SVG processing, React lint and all consumer builds against the exact candidate. The next checkpoint must record these results; do not copy this candidate over the working source merely because resolution succeeds. Maintain `private: true`, no forced install, no security exception.

### Fourth-wave candidate installation evidence (v0.0.125 trial)

The submitted candidate passed all five exact registry preflights and four resolutions, with Vue reused. Its five audits report 32 package-level findings (2 high, 30 moderate). The offline candidate has 47 deferred advisory matches (44 tar 7, three glob 7) and 19 lifecycle reviews. Resolution acceptance is not compatibility acceptance.

Use `npm run --silent audit:remediation -- --prepare-trial <verified candidate directory> <new external directory> [--install | --online]`. The default only creates a disposable source workspace. `--install` attempts offline locked installation; `--online` explicitly permits registry downloads, preferring cached content. All five installs use `npm ci --ignore-scripts`, strict peer and engine checks, no browser download, no forced upgrades. Neither mode builds or runs package lifecycle code. Verify source fingerprints, candidate hashes, all lock-record changes, target metadata, actual node-gyp/tar edge, all previous targets and deferred-path limits before copying. The workspace excludes old outputs, node_modules, optional development fonts, local npm configuration and env files. The original source and previous candidate remain unchanged. Review `security-trial-report.json` before sharing: it includes bounded text files and hashes from installed lifecycle packages and npm logs. Text capture is limited to 256 KiB per file and 2 MiB per package occurrence, and excludes nested dependencies; it is not a complete transitive code review. Platform-specific absent packages are not approved. Keep the workspace for later reviewed execution and compatibility checks. No compatibility or lifecycle approvals, no release authorization, no adoption. Existing candidate and source manifest/lock versions stay 0.0.125. Legacy Glob 7 and Pacote/tar 7 remain blockers.

## Fourth-wave adoption (v0.0.126)

Conditionally adopt the reviewed candidate after five script-disabled locked installs and successful compatibility evidence across all 26 stages (25 in the latest full run and three consecutive unmodified Angular Forms reruns, 7/7 each). The original Angular reset-view timeout has not been root-caused and remains an open quality blocker. Repeat it with fresh installs, retain failure evidence, and resolve or explicitly disposition before production acceptance; do not silently retry away failures.

The registry package records are identical to the reviewed candidate; only local producer/consumer link version headers advance. Permanently remove the two unused Angular-only service copies from the React and Vue showcases and guard the exposed Vue diagnostic method. Explicit stale inputs preserve the historical remediation tests and the adopted-lock checkpoint checks all four waves, linked metadata, and the node-gyp/tar edge.

The previously submitted audit is historical (32 package-level findings, 2 high and 30 moderate); the adopted offline inventory retains 47 advisory-to-path occurrences (44 tar 7, three glob 7), 19 lifecycle rows and no release clearance. Four rights reviews remain open. No lifecycle approvals, registry exception, risk acceptance or publication authorization. Fresh cache-only installation/build evidence must be collected for the new version, with optional authorized cache-first registry access only when needed. Never enable installation scripts automatically.

Lifecycle evidence: compare exact installed manifests, script maps and hashes of the 495 previously reviewed package files on the same macOS architecture. There are 19 occurrences across nine name/version identities: @parcel/watcher (3), esbuild (6), fsevents (5), Puppeteer (1), lmdb (2), msgpackr-extract (2). Retain disabled hooks. The delegated native build helpers, native binary provenance and full archive integrity still require independent review. Explicit build/test commands execute installed dependency code; this is not an OS sandbox. A byte match or native probe is diagnostic evidence, not approval. Keep the existing private publication and licensing/security guards intact.
