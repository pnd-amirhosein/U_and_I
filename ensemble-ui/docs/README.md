# EUI documentation (pre-LAB)

The active guides, generated reference documents and CI example remain at stable paths until Ensemble LAB is built. They describe the library, integration contracts, accessibility, design tokens, maintenance workflows and compatibility scope. Keep generated metadata and authored reference data authoritative.

Historical audits and Overdrive phase reports are in `archive/`, retained as reference material for LAB and engineering history. The archive is not included in the published npm package. Versioned API migration guides remain active because the installation and API guides link to them. Some hardening guides contain current behavioral contracts and are retained for LAB.

When LAB is ready, migrate user-facing prose there, retain machine-readable metadata and essential repository/maintenance guides here, and review publication contents. Do not treat old reports as current compatibility evidence.

For consumer onboarding and upgrade/rollback guidance, see [installation and migration](../installation.md). Use the generated metadata and existing framework examples as LAB reference material rather than duplicating contracts.

For the current development workflow and release blockers, see [Production readiness](PRODUCTION-READINESS.md). Engineering reports remain external or archived; do not add them to the published package.

For dependency inventories, advisory and lifecycle review, see [Dependency and security maintenance](DEPENDENCY-SECURITY.md).

For asset provenance, third-party notices and the strict publication gate, see [Asset licensing](ASSET-LICENSING.md).

- [Distribution and publication policy](DISTRIBUTION.md): repository-maintainer guidance, reviewed package composition and outstanding authorization.

- [Public compatibility and versioning policy](COMPATIBILITY-POLICY.md): supported contracts, deprecation and reviewed baseline workflow.

For candidate preparation, prerequisite inventory and exact-artifact acceptance boundaries, see [Release candidate readiness](RELEASE-CANDIDATE.md).
