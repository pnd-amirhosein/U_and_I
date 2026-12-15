# Asset licensing and third-party notices

## Development versus redistribution

EUI is private and its own MIT license is not a license for third-party assets. `npm run audit:licenses` checks the reviewed inventory and reports outstanding rights; `npm run verify:licenses` is the strict release gate and currently exits nonzero. `npm run build` and `npm run pack:check` check asset/notice integrity but do not grant permission to distribute. `prepublishOnly` invokes the strict gate. Keep `private: true` until final authorization. Do not send tarballs containing restricted assets to third parties. These safeguards are not DRM and cannot prevent a deliberately bypassed npm lifecycle or manual file sharing.

## Asset ownership and open decisions

| Asset | Evidence | Required action |
| --- | --- | --- |
| Hubot Sans | Embedded version 1.001, OFL 1.1, upstream and embedded copyright notices | Keep the full OFL and reserved names; confirm origin/revision when replacing or modifying the font. |
| Yekan Bakh NoEn VF | Embedded version 3.100, proprietary Fontiran notice and unfilled project license in `packages/core/theme/fonts.scss` | Supply written permission for the intended reusable-library distribution model (including downstream consumers), or approve an alternative; a website-only license is not assumed sufficient. |
| Heroicons candidates | Local SVG names and styles resemble Heroicons; upstream MIT notice verified | Confirm source revision, modified artwork and rights; the upstream notice does not prove every local file is derived from it. |
| Additional artwork | Seven brand/framework names and eight nonstandard names, four variants each | Confirm original author/source, applicable artwork permissions and brand guidelines. |
| Bundled dependency code | Lockfile declarations, not a verified bundle bill of materials | 12.04 records actual archived package import, marker and source-map clues; reconcile fresh bundled copies to exact installed license texts before release. See [distribution policy](DISTRIBUTION.md). |
| Other copied source and demo assets | Separate showcases and non-asset source have not been provenance-certified | Confirm origin and permitted source/demo distribution; demo images are outside the npm package. |

Keep the current typography and icon bytes unchanged pending an explicit maintainer decision. Restore missing font assets only from an authorized source. Do not add a fake license number or commit confidential purchase credentials. Record a nonsecret reference to the actual grant and retain the original evidence privately.

## Maintenance and evidence

- `scripts/validation/asset-licenses.json` is the reviewed inventory of standalone assets under `src/` and `packages/` (including every source SVG variant). It pins SHA-256 digests; text SVG and notice line endings are normalized to LF, binary hashes use raw bytes. Do not automatically refresh digests for unreviewed assets.
- `THIRD-PARTY-NOTICES.md` and the full license texts under `licenses/` are explicitly included in npm publication. `pack:check` checks their presence and canonical font identity, rejects unexpected standalone asset file types, and preserves the existing duplicate-font exclusion.
- `npm run --silent audit:licenses` emits JSON (keep output outside the repository). It inventories all locked package entries, including development and optional dependencies, and flags absent license declarations. This does not install packages, query advisories, validate licenses inside installed modules, parse inline SVG/embedded data, or establish compiled bundle provenance.
- If an asset changes, review its origin and applicable permission first, update the inventory and notices deliberately, rerun targeted tests, then check the actual candidate package. Removing or replacing fonts/icons needs explicit approval and visual/runtime verification. There is no command to auto-approve rights. The current mission guard intentionally requires the private flag; revise that guard only during an explicitly authorized later release-policy change.

References: [Hubot Sans license](https://github.com/github/hubot-sans/blob/main/LICENSE), [Heroicons license](https://github.com/tailwindlabs/heroicons/blob/master/LICENSE), [Fontiran licensing](https://fontiran.com/licenses), [Yekan Bakh commercial listing](https://noonfont.com/fonts/yekan-bakh/). The listing describes a newer font version, not a license for the local 3.100 binary. See [production readiness](PRODUCTION-READINESS.md).
