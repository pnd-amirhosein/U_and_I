import { validPublicationIdentity } from '../_shared/publication-policy.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hubotFile, hubotDigest, yekanFile, excludedDigest } from '../_shared/font-exclusion.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const assetPattern = /\.(?:svg|woff2?|ttf|otf|eot|ttc|png|jpe?g|gif|ico|webp|avif|bmp|tiff?|pdf|mp[34]|wav)$/i;
// Normalize text line endings for Git/Windows portability; font hashes are raw bytes.
const sha = (path, bytes) => createHash('sha256').update(/\.(svg|md|txt)$/i.test(path) ? bytes.toString('utf8').replace(/\r\n/g, '\n') : bytes).digest('hex');
const read = (root, path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const requiredGroups = ['hubot-sans', 'yekan-bakh', 'heroicons-candidates', 'additional-icons'];
const requiredReviews = ['bundled-dependencies', 'source-and-demo-provenance'];
export const noticePaths = ['THIRD-PARTY-NOTICES.md', 'licenses/Hubot-Sans-OFL-1.1.txt', 'licenses/Heroicons-MIT.txt'];
function walk(root, dir, issues) {
  const paths = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isSymbolicLink()) issues.push(`Unreviewed symlink: ${path}`);
    else if (entry.isDirectory()) paths.push(...walk(root, path, issues));
    else if (entry.isFile()) {
      if (assetPattern.test(path)) paths.push(path);
      else if (lstatSync(join(root,path)).size === 124644 && createHash('sha256').update(readFileSync(join(root,path))).digest('hex') === 'bdd4a5f0782eebc0d2362ba3b3bf9c1f752937b5705f11fd999a421a5080f102') issues.push(`Renamed excluded proprietary font: ${path}`);
    }
  }
  return paths.sort();
}
function verifyBytes(root, path, expected, issues) {
  try {
    if (!/^[a-f0-9]{64}$/.test(expected) || !lstatSync(join(root, path)).isFile() || sha(path, readFileSync(join(root, path))) !== expected) issues.push(`Digest mismatch: ${path}`);
  } catch { issues.push(`Missing or unreadable: ${path}`); }
}
export function inspectLicenses(root = ROOT) {
  const ledger = read(root, 'scripts/validation/asset-licenses.json');
  const pkg = read(root, 'package.json');
  const lock = read(root, 'package-lock.json');
  const issues = [], blockers = [];
  if (ledger.schema !== 1) issues.push('Unsupported asset ledger schema');
  const actual = [...walk(root, 'src', issues), ...walk(root, 'packages', issues)].sort();
  const actualSet = new Set(actual);
  const expectedFont = `src/fonts/${hubotFile}`;
  const devFont = `src/fonts/${yekanFile}`;
  if (ledger.assets[expectedFont]?.group !== 'hubot-sans' || ledger.assets[expectedFont]?.sha256 !== hubotDigest || actual.filter(path => /\.(woff2?|ttf|otf|eot|ttc)$/i.test(path)).some(path => path !== expectedFont && path !== devFont) || !actualSet.has(expectedFont)) issues.push('Only reviewed Hubot and optional development Yekan source fonts are permitted');
  const devRow = ledger.assets[devFont];
  if (devRow?.group !== 'yekan-bakh' || devRow?.sha256 !== excludedDigest || devRow?.optional !== true || devRow?.distribution !== 'excluded') issues.push('Invalid optional proprietary development asset policy');
  for (const path of actual) {
    const row = ledger.assets[path];
    if (!row) { issues.push(`Uninventoried asset: ${path}`); continue; }
    if (!Object.hasOwn(ledger.groups, row.group)) issues.push(`Unknown asset group: ${path}`);
    verifyBytes(root, path, row.sha256, issues);
  }
  for (const path of Object.keys(ledger.assets)) if (!actualSet.has(path) && path !== devFont) issues.push(`Stale asset record: ${path}`);
  for (const [kind, rows, required] of [['asset', ledger.groups, requiredGroups], ['review', ledger.releaseReviews, requiredReviews]]) {
    for (const id of required) if (!Object.hasOwn(rows, id)) issues.push(`Missing ${kind} group: ${id}`);
    for (const [id, row] of Object.entries(rows)) {
      if (!['reviewed-license', 'blocked', 'approved', ...(kind === 'asset' && id === 'yekan-bakh' ? ['excluded'] : [])].includes(row.status) || typeof row.evidence !== 'string' || !row.evidence.trim()) issues.push(`Invalid ${kind} review: ${id}`);
      // Status labels alone are not review evidence. Require explicit human
      // ownership and nonsecret references; this validates shape, not legal rights.
      if (row.status === 'approved') {
        const review = row.approval;
        if (!review || typeof review.reviewer !== 'string' || !review.reviewer.trim() ||
            typeof review.reviewedOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(review.reviewedOn) ||
            typeof review.scope !== 'string' || !review.scope.trim() ||
            !Array.isArray(review.evidenceRefs) || !review.evidenceRefs.length || review.evidenceRefs.some(ref => typeof ref !== 'string' || !ref.trim())) {
          issues.push(`Missing structured approval evidence: ${id}`);
        }
      }
      // A license identification is not a signed release review.
      if (row.status !== 'approved' && row.status !== 'reviewed-license' && row.status !== 'excluded') blockers.push({ id, reason: row.evidence });
      if (id === 'yekan-bakh' && (row.status !== 'excluded' || Object.entries(ledger.assets).some(([path, asset]) => asset.group === id && path !== devFont))) issues.push('Proprietary font must be excluded, not approved for distribution');
      if (row.status === 'reviewed-license' && id !== 'hubot-sans') blockers.push({ id, reason: 'Explicit release review required' });
    }
  }
  for (const path of noticePaths) {
    if (!pkg.files.includes(path)) issues.push(`Notice not explicitly allowlisted: ${path}`);
    if (!Object.hasOwn(ledger.notices, path)) issues.push(`Missing notice digest: ${path}`);
    else verifyBytes(root, path, ledger.notices[path], issues);
  }
  if (pkg.scripts.prepublishOnly !== 'npm run verify:licenses && npm run verify:security') issues.push('Missing publish lifecycle license guard');
  if (!validPublicationIdentity(pkg)) issues.push('Invalid producer publication identity');
  if (lock.lockfileVersion !== 3 || lock.version !== pkg.version || lock.packages?.['']?.version !== pkg.version) issues.push('Lockfile format or producer version mismatch');
  const dependencies = Object.entries(lock.packages ?? {}).filter(([path]) => path).map(([path, row]) => ({ path, version: row.version ?? null, declaredLicense: row.license ?? null, devOnly: row.dev === true, optional: row.optional === true }));
  const runtimeInventory = Object.fromEntries(Object.entries(lock.packages ?? {}).filter(([path,row]) => path && !row.dev));
  const runtimeDigest = createHash('sha256').update(JSON.stringify(runtimeInventory)).digest('hex');
  if (ledger.reviewedRuntimeDigest !== runtimeDigest) blockers.push({id:'runtime-dependency-review',reason:'Runtime lock inventory changed; reconcile third-party notices before publishing.'});
  const licenseCounts = {};
  for (const row of dependencies) { const key = row.declaredLicense ?? 'NOASSERTION'; licenseCounts[key] = (licenseCounts[key] ?? 0) + 1; }
  const groups = Object.fromEntries(Object.entries(ledger.groups).map(([id, row]) => [id, { ...row, count: actual.filter(path => ledger.assets[path]?.group === id).length }]));
  return { schema: 1, sourceVersion: pkg.version, integrityPassed: issues.length === 0, releaseReady: issues.length === 0 && blockers.length === 0, private: pkg.private === true, issues, blockers, groups, assetCount: actual.length, assets: ledger.assets, dependencyInventory: { scope: 'Lockfile declarations only; not an installed or bundled-code license audit', count: dependencies.length, nonDevCount: dependencies.filter(row => !row.devOnly).length, licenseCounts, missing: dependencies.filter(row => !row.declaredLicense), packages: dependencies } };
}

// Dry-run package contents only: no claim about inline assets, generated JS
// provenance, actual tarball contents, or authorization to distribute.
export function inspectPackedLicenses(root, packed) {
  const issues = [];
  const ledger = read(root, 'scripts/validation/asset-licenses.json');
  for (const path of noticePaths) {
    if (!packed.has(path)) issues.push(`Missing packed notice: ${path}`);
    else verifyBytes(root, path, ledger.notices[path], issues);
  }
  const fonts = new Map([[`dist/ensemble-ui/fonts/${hubotFile}`, hubotDigest]]);
  for (const [path, digest] of fonts) {
    if (!packed.has(path)) issues.push(`Missing packed font: ${path}`);
    else verifyBytes(root, path, digest, issues);
  }
  for (const path of packed) if (assetPattern.test(path) && !fonts.has(path)) issues.push(`Unreviewed packed standalone asset: ${path}`);
  return issues;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length === 1 && args[0] !== '--release')) throw Error('Usage: audit-licenses.mjs [--release]');
    const report = inspectLicenses();
    console.log(JSON.stringify(report, null, 2));
    if (!report.integrityPassed || (args.includes('--release') && !report.releaseReady)) process.exitCode = 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
