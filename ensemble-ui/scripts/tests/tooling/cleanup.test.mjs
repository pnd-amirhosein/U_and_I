import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

test('cleanup is idempotent, independent of cwd, and preserves source and sibling apps', async t => {
  const workspace = await mkdtemp(join(tmpdir(), 'eui-cleanup-'));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  const root = join(workspace, 'ensemble-ui');
  const generated = ['dist', 'dist-angular', 'dist-react', 'dist-vue', 'www', 'loader', 'dist-tokens',
    'scripts/metadata/generated', 'packages/react', 'packages/vue', 'angular-build/src/generated'];
  const preserved = ['src/components/icons/source.ts', 'packages/icons/source.svg', 'packages/core/source.ts', 'packages/framework-forms/react/index.ts', 'packages/framework-forms/vue/index.ts', 'packages/framework-forms/shared/field.ts',
    'angular-build/src/public-api.ts', '../ensemble-angular/.angular/cache'];
  for (const file of [...generated.map(dir => `${dir}/fixture`), ...preserved]) {
    const target = join(root, file);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, 'fixture');
  }
  const scripts = ['build/delete-old.mjs', 'build/clean-output.mjs', '_shared/logger.mjs'];
  for (const file of scripts) {
    const target = join(root, 'scripts', file);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(new URL(`../../${file}`, import.meta.url), target);
  }
  for (let pass = 0; pass < 2; pass++) {
    for (const script of scripts.slice(0, 2)) {
      execFileSync(process.execPath, [join(root, 'scripts', script)], { cwd: workspace });
    }
  }
  for (const dir of generated) await assert.rejects(access(join(root, dir)), { code: 'ENOENT' });
  for (const file of preserved) await access(join(root, file));
});
