import { readdir, stat } from 'node:fs/promises';
import { resolve, relative, isAbsolute, sep } from 'node:path';

// The package publishes explicit entry points and component wildcard aliases.
// Keep validation independent of Stencil so it can also inspect existing builds.
export async function collectPackageFiles(root, pkg) {
  const files = new Set();
  const errors = [];

  async function check(target, label) {
    if (typeof target !== 'string' || !target.startsWith('./') || target.includes('\\')) {
      errors.push(`${label}: invalid package target ${String(target)}`);
      return;
    }
    const absolute = resolve(root, target);
    const local = relative(root, absolute);
    if (!local || local === '..' || local.startsWith(`..${sep}`) || isAbsolute(local)) {
      errors.push(`${label}: target must stay inside the package`);
      return;
    }
    const file = await stat(absolute).catch(() => null);
    if (!file?.isFile()) {
      errors.push(`${label}: missing ${target}`);
      return;
    }
    files.add(local.replaceAll('\\', '/'));
  }

  const componentDir = resolve(root, 'dist/components');
  const componentFiles = await readdir(componentDir).catch(() => []);
  const components = componentFiles
    .filter(name => /^(?:eui-[\w-]+|index)\.(?:js|d\.ts)$/.test(name))
    .map(name => name.replace(/\.(?:js|d\.ts)$/, ''));
  const componentNames = [...new Set(components)].sort();
  if (!componentNames.includes('index') || !componentNames.some(name => name.startsWith('eui-'))) {
    errors.push('dist/components: missing custom-element barrel or component outputs');
  }

  const exports = pkg.exports ?? {};
  const requiredEntries = [
    '.', './loader', './styles.css', './react', './react/forms', './angular', './angular/forms', './vue', './vue/forms',
    './metadata', './metadata/manifest.json', './theme', './components', './components/*.js',
    './components/*', './dist/components', './dist/components/*.js', './dist/components/*'
  ];
  for (const entry of requiredEntries) {
    if (!Object.hasOwn(exports, entry)) errors.push(`Missing public export: ${entry}`);
  }
  for (const [entry, conditions] of Object.entries(exports)) {
    const targets = typeof conditions === 'string' ? [['default', conditions]] : Object.entries(conditions);
    const keys = targets.map(([key]) => key);
    if (keys.includes('types') && keys[0] !== 'types') errors.push(`${entry}: types must be the first condition`);
    if (keys.includes('default') && keys.at(-1) !== 'default') errors.push(`${entry}: default must be the last condition`);

    for (const [condition, target] of targets) {
      const label = `${entry} (${condition})`;
      if (entry.includes('*')) {
        if (typeof target !== 'string' || !target.includes('*')) {
          errors.push(`${label}: wildcard target is required`);
          continue;
        }
        for (const name of componentNames) await check(target.replaceAll('*', name), `${label}: ${name}`);
      } else {
        await check(target, label);
      }
    }
  }

  for (const field of ['main', 'module', 'types', 'collection', 'collection:main', 'unpkg']) {
    if (typeof pkg[field] !== 'string') errors.push(`package.json: missing ${field}`);
    else await check(`./${pkg[field].replace(/^\.\//, '')}`, field);
  }

  if (errors.length) throw new Error(errors.join('\n'));
  return [...files].sort();
}
