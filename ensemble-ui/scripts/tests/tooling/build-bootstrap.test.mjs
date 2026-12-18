import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, symlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { inspectBuildInputs } from '../../build/check-build-inputs.mjs';

const pkg = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'));
function scratch(t) {
    const root = mkdtempSync(join(tmpdir(), 'eui-bootstrap-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    return root;
}
function write(root, path, data) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
}
function inputs(root, platform, full = true) {
    for (const name of ['stencil', 'tsc', 'tsx', ...(full ? ['ng-packagr'] : [])]) {
        write(root, `node_modules/.bin/${name}${platform === 'win32' ? '.cmd' : ''}`, 'fixture');
    }
    const header = Buffer.alloc(48); header.write('wOF2');
    for (const name of ['HubotSans[slnt,wdth,wght].woff2']) write(root, `src/fonts/${name}`, header);
}

test('clean-source build generates core and all wrappers before reading compiled metadata in either suite', () => {
    assert.deepEqual(pkg.scripts.build.split(' && '), [
        'node scripts/build/check-build-inputs.mjs --full', 'npm run build:core', 'npm run build:react',
        'npm run build:vue', 'npm run build:angular', 'npm run test:tooling', 'npm run test:unit', 'npm run verify:package'
    ]);
    const prepare = pkg.scripts['build:prepare'].split(' && ');
    assert.deepEqual(prepare.slice(0, 5), ['node scripts/build/check-build-inputs.mjs', 'npm run verify:tokens', 'npm run verify:css', 'npm run verify:accessibility', 'npm run clean']);
    assert.equal(pkg.scripts.prepack, 'npm run build && npm run pack:check');
});
test('preflight recognizes local Windows and POSIX executables and does not require existing dist', t => {
    for (const platform of ['win32', 'linux']) {
        const root = scratch(t); inputs(root, platform);
        assert.deepEqual(inspectBuildInputs(root, { full: true, platform }), { passed: true, issues: [] });
        assert.equal(existsSync(join(root, 'dist')), false);
    }
});
test('core-only preflight does not require Angular packaging tool; full build does', t => {
    const root = scratch(t); inputs(root, 'linux', false);
    assert.equal(inspectBuildInputs(root, { platform: 'linux' }).passed, true);
    const full = inspectBuildInputs(root, { full: true, platform: 'linux' });
    assert.equal(full.passed, false); assert.equal(full.issues.length, 1); assert.match(full.issues[0], /ng-packagr/);
});
test('missing tools or font assets fail before cleanup and never modify existing output', t => {
    const root = scratch(t); inputs(root, 'linux');
    write(root, 'dist/keep.txt', 'preserve');
    rmSync(join(root, 'node_modules/.bin/stencil'));
    write(root, 'src/fonts/HubotSans[slnt,wdth,wght].woff2', 'not a font');
    const result = inspectBuildInputs(root, { full: true, platform: 'linux' });
    assert.equal(result.passed, false); assert.equal(result.issues.length, 2);
    assert.match(result.issues.join('\n'), /Missing local build executable: stencil/);
    assert.match(result.issues.join('\n'), /Invalid WOFF2 header/);
    assert.equal(readFileSync(join(root, 'dist/keep.txt'), 'utf8'), 'preserve');
});
test('preflight executable returns nonzero on missing inputs independently of cwd', t => {
    const root = scratch(t);
    const script = 'scripts/build/check-build-inputs.mjs';
    write(root, script, readFileSync(new URL('../../build/check-build-inputs.mjs', import.meta.url)));
    write(root, 'dist/keep.txt', 'preserve');
    const aliasRoot = scratch(t);
    const alias = join(aliasRoot, 'linked-project');
    symlinkSync(root, alias, 'junction');
    for (const entry of [join(root, script), join(alias, script)]) {
        const run = spawnSync(process.execPath, [entry, '--full'], { cwd: tmpdir(), encoding: 'utf8' });
        assert.equal(run.status, 1, run.stdout + run.stderr);
        assert.match(run.stderr, /No installation was attempted/);
    }
    assert.equal(readFileSync(join(root, 'dist/keep.txt'), 'utf8'), 'preserve');
});

test('Hubot is required; optional Yekan source is allowed but unreviewed names fail', t => {
    const root = scratch(t); inputs(root, 'linux');
    rmSync(join(root, 'src/fonts/HubotSans[slnt,wdth,wght].woff2'));
    assert.match(inspectBuildInputs(root, { platform: 'linux' }).issues.join('\n'), /Missing local font asset/);
    inputs(root, 'linux');
    write(root, 'src/fonts/YekanBakhNoEn-VF.woff2', 'fixture only');
    assert.equal(inspectBuildInputs(root, { platform: 'linux' }).passed, true);
    write(root, 'src/fonts/unknown.woff2', 'fixture only');
    assert.match(inspectBuildInputs(root, { platform: 'linux' }).issues.join('\n'), /Unapproved source font entry/);
});


test('version synchronization handles core alone or one checkout, but rejects a broken present checkout', async t => {
    const { syncReleaseVersion } = await import('../../build/sync-release-version.mjs');
    const root = scratch(t);
    const manifest = { name: '@ilecy/ensemble-ui', version: '1.0.1' };
    write(root, 'ensemble-ui/package.json', JSON.stringify(manifest));
    write(root, 'ensemble-ui/package-lock.json', JSON.stringify({...manifest, packages: {'': manifest}}));
    assert.equal(syncReleaseVersion(root), 0);
    const consumer = {'../ensemble-ui': {...manifest, version:'1.0.0'}, 'node_modules/@ilecy/ensemble-ui': {link:true,resolved:'../ensemble-ui'}};
    write(root,'ensemble-react/package-lock.json', JSON.stringify({packages:consumer}));
    assert.equal(syncReleaseVersion(root), 1);
    assert.equal(JSON.parse(readFileSync(join(root,'ensemble-react/package-lock.json'),'utf8')).packages['../ensemble-ui'].version,'1.0.1');
    assert.equal(syncReleaseVersion(root), 0);
    mkdirSync(join(root,'ensemble-vue'));
    assert.throws(()=>syncReleaseVersion(root), /ENOENT/);
});
