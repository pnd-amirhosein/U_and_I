import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

import { verifyPackageLayout } from '../_shared/package-layout.mjs';
import { verifyMetadata } from '../metadata/verify.mjs';
import { inspectContracts } from '../validation/audit-contracts.mjs';
import { verifyFontDelivery } from '../_shared/font-delivery.mjs';
import { inspectCompiledFonts, hubotFile } from '../_shared/font-exclusion.mjs';
import { collectPackageFiles } from '../_shared/package-exports.mjs';
import { inspectLicenses, inspectPackedLicenses } from '../validation/audit-licenses.mjs';
import { dryRunPack, inspectPack } from '../validation/audit-distribution.mjs';
import { log, runMain } from '../_shared/logger.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);

await runMain('Package verification', async () => {
  log.title('Ensemble UI · Verify Package');
  const pkg = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));

  const licensing = inspectLicenses(ROOT);
  assert.deepEqual(licensing.issues, [], 'Asset/notice integrity failed');
  if (!licensing.releaseReady) log.warn(`Distribution blocked by ${licensing.blockers.length} unresolved licensing reviews; development verification only.`);

  log.step('Checking export targets and legacy entry fields');
  const files = await collectPackageFiles(ROOT, pkg);
  log.success(`${files.length} unique export targets exist.`);
  verifyPackageLayout(ROOT);
  assert.deepEqual(inspectCompiledFonts(ROOT), [], 'Proprietary or unapproved font in compiled outputs');

  log.step('Checking actual package resolution');
  for (const entry of ['','/loader','/react','/react/forms','/angular','/angular/forms','/vue','/vue/forms','/styles.css','/metadata/manifest.json',
    '/theme','/components/eui-button.js','/components/eui-button','/dist/components/eui-button.js','/dist/components/eui-button']) {
    const resolved = import.meta.resolve(`${pkg.name}${entry}`);
    assert.ok(resolved.startsWith('file:'), `Cannot resolve ${entry}`);
    assert.ok(files.includes(relative(ROOT, fileURLToPath(resolved)).replaceAll('\\', '/')), `Unexpected target for ${entry}`);
  }
  assert.equal(typeof require(pkg.name).setNonce, 'function');
  assert.equal(typeof require(`${pkg.name}/loader`).defineCustomElements, 'function');
  const loader = await import(`${pkg.name}/loader`);
  assert.equal(typeof loader.defineCustomElements, 'function');
  const root = await import(pkg.name);
  assert.equal(typeof root.setNonce, 'function');
  const button = await import(`${pkg.name}/components/eui-button.js`);
  assert.equal(typeof button.defineCustomElement, 'function');
  assert.equal(typeof button.EuiButton, 'function');

  const theme = await import(`${pkg.name}/theme`);
  assert.equal(typeof theme.createThemeController, 'function');
  assert.equal(typeof theme.createBrandTheme, 'function');
  assert.equal(typeof theme.getColorContrast, 'function');
  assert.equal(typeof theme.createTypographyTheme, 'function');
  assert.equal(theme.createTypographyTheme({ scale: 1.25 })['--font-form-fontSize'], '20px');
  assert.equal(theme.createBrandTheme({ primary: '#123' })['--color-primary-300'], '#112233');
  const themeFiles = ['dist/theme/package.json', 'dist/theme/themeStyle.js', 'dist/theme/themeStyle.d.ts',
    'dist/theme/tokenNames.js', 'dist/theme/tokenNames.d.ts', 'dist/theme/themeScheme.js', 'dist/theme/themeScheme.d.ts',
    'dist/theme/branding.js', 'dist/theme/branding.d.ts', 'dist/theme/typographyTheme.js', 'dist/theme/typographyTheme.d.ts'];
  for (const file of themeFiles) await readFile(new URL(`../../${file}`, import.meta.url));

  const manifest = JSON.parse(await readFile(new URL('../../dist/metadata/manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest && typeof manifest === 'object', 'Metadata manifest must be a JSON object');
  const metadata = verifyMetadata(ROOT, manifest);
  log.success(`${metadata.components} components and ${metadata.props} properties in the verified discovery manifest.`);

  const contracts = inspectContracts(ROOT, { metadataVerified: true });
  assert.deepEqual(contracts.issues, [], `Public contract review required: ${JSON.stringify(contracts.changes)}`);
  log.success(`Public compatibility baseline ${contracts.baselineVersion} retained.`);

  if (process.argv.includes('--pack')) {
    log.step('Checking npm tarball contents (dry run; no lifecycle rebuild)');
    const pack = dryRunPack(ROOT);
    const distribution = inspectPack(ROOT, pack);
    assert.deepEqual(distribution.issues, [], 'Reviewed package inventory failed');
    log.success(`Reviewed package content SHA-256: ${distribution.contentSha256}`);
    const packed = new Set(pack.files.map(file => file.path));
    verifyPackageLayout(ROOT, packed);
    assert.deepEqual(inspectPackedLicenses(ROOT, packed), [], 'Packed asset/notice integrity failed');
    for (const file of [...files, ...themeFiles, 'dist-react/forms/shared/field.js', 'dist-react/forms/shared/field.d.ts', 'dist-vue/forms/shared/field.js', 'dist-vue/forms/shared/field.d.ts', 'docs/VUE-FORMS.md']) assert.ok(packed.has(file), `Missing from npm tarball: ${file}`);
    const fontFiles = [`dist/ensemble-ui/fonts/${hubotFile}`];
    for (const file of ['package.json', 'LICENSE', 'readme.md', 'installation.md', 'overview.md', 'ANGULAR-APF.md', 'docs/ANGULAR-FORMS.md', 'docs/ACCESSIBLE-VISUAL-STATES.md', 'docs/ACCESSIBILITY-COMPATIBILITY.md', 'docs/SLOT-COMPOSITION-REFERENCE.md', 'docs/TOKEN-STYLE-REFERENCE.md', 'docs/FRAMEWORK-USAGE-REFERENCE.md', 'docs/INTERACTIVE-PLAYGROUND.md', ...fontFiles]) {
      assert.ok(packed.has(file), `Missing from npm tarball: ${file}`);
    }
    for (const file of [...(metadata.documentationReference?.linkedFiles ?? []), 'docs/METADATA-CONSUMER.md']) assert.ok(packed.has(file), `Metadata guide link missing from npm tarball: ${file}`);
    for (const file of metadata.installationReference?.linkedFiles ?? []) assert.ok(packed.has(file), `Installation guide link missing from npm tarball: ${file}`);
    for (const file of packed) {
      assert.ok(!/^(src|scripts|packages|angular-build|node_modules)\//.test(file), `Internal file leaked: ${file}`);
      assert.ok(!file.endsWith('.ts') || file.endsWith('.d.ts'), `Raw TypeScript leaked: ${file}`);
    }
    const fontDelivery = await verifyFontDelivery(ROOT, packed);
    log.success(`${fontDelivery.canonicalCount} canonical WOFF2 fonts; ${fontDelivery.duplicateBytes} duplicate collection bytes excluded.`);
    log.success(`${pack.entryCount} files in the dry-run tarball (${pack.size} bytes compressed).`);
  }
  log.done('Package verification passed.');
});
