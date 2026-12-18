import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { copyFile, lstat, mkdir, mkdtemp, rename, rm, symlink } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

// A linked development library can resolve its own Angular packages instead of
// the consumer's peers. Matching versions alone do not guarantee token identity.
const angularPeers = ['@angular/core', '@angular/common', '@angular/forms', '@angular/platform-browser', 'rxjs'];

export function verifyAngularConsumer(appRoot, expectedVersion) {
  const installed = resolve(appRoot, 'node_modules', '@ilecy/ensemble-ui');
  if (!existsSync(join(installed, 'package.json'))) {
    throw new Error('Ensemble UI is missing from the Angular showcase. Run npm run sync:angular after building EUI.');
  }
  if (lstatSync(installed).isSymbolicLink()) {
    throw new Error('Angular showcase is using a live Ensemble UI link. Run npm run sync:angular to install a packed copy.');
  }
  const pkg = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
  if (pkg.version !== expectedVersion) {
    throw new Error(`Angular showcase has EUI ${pkg.version}; expected ${expectedVersion}.`);
  }
  const consumerRequire = createRequire(join(appRoot, 'package.json'));
  const entries = ['./angular', './angular/forms'];
  const resolvedPeers = new Map();
  for (const entry of entries) {
    const target = pkg.exports?.[entry]?.import;
    if (!target || !existsSync(resolve(installed, target))) {
      throw new Error(`Packed Ensemble UI is missing the compiled ${entry} entrypoint. Run npm run build first.`);
    }
    const libraryRequire = createRequire(resolve(installed, target));
    for (const peer of angularPeers) {
      const consumerPath = realpathSync(consumerRequire.resolve(peer));
      const libraryPath = realpathSync(libraryRequire.resolve(peer));
      if (consumerPath !== libraryPath) {
        throw new Error(`Duplicate Angular peer ${peer}:\n  Consumer: ${consumerPath}\n  Ensemble UI: ${libraryPath}\nAlign the consumer's Angular packages and run npm run sync:angular again.`);
      }
      resolvedPeers.set(peer, consumerPath);
    }
  }
  return Object.fromEntries(resolvedPeers);
}

// Use npm's actual publish file selection without installing or resolving any
// dependency tree. Invoking npm's JS entrypoint works on Windows without cmd.exe.
export function listAngularSnapshotFiles(uiRoot, expectedVersion, npmPath = process.env.npm_execpath) {
  if (!npmPath) throw new Error('Run synchronization through npm run sync:angular.');
  const output = execFileSync(process.execPath, [npmPath, 'pack', '--dry-run', '--offline', '--ignore-scripts', '--json'], {
    cwd: uiRoot, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  const packs = JSON.parse(output);
  if (packs.length !== 1 || packs[0].name !== '@ilecy/ensemble-ui' || packs[0].version !== expectedVersion) {
    throw new Error('Unexpected package in npm pack file inventory.');
  }
  return packs[0].files.map(file => file.path);
}

function within(root, target) {
  const local = relative(root, target);
  return !!local && !isAbsolute(local) && local !== '..' && !local.startsWith(`..${sep}`);
}

// Check the installed snapshot against the current npm publication inventory.
// A version match alone does not detect rebuilding or editing the same release.
// This compares published bytes, not dependency installations or build freshness.
export function verifyAngularSnapshotContents(uiRoot, appRoot, files) {
  const sourceRoot = realpathSync(uiRoot);
  const installed = resolve(appRoot, 'node_modules', '@ilecy/ensemble-ui');
  if (!existsSync(installed) || lstatSync(installed).isSymbolicLink()) {
    throw new Error('Angular snapshot is absent or linked. Run npm run sync:angular.');
  }
  const snapshotRoot = realpathSync(installed);
  if (!Array.isArray(files) || !files.includes('package.json') || new Set(files).size !== files.length) {
    throw new Error('Invalid Angular snapshot inventory.');
  }
  const mismatches = [];
  for (const file of files) {
    if (typeof file !== 'string' || file.includes('\\') || file.split('/').some(part => !part || part === '.' || part === '..' || part === 'node_modules')) {
      throw new Error(`Invalid packed file: ${file}`);
    }
    const source = resolve(sourceRoot, file);
    const target = resolve(snapshotRoot, file);
    if (!within(sourceRoot, source) || !within(snapshotRoot, target)) throw new Error(`Packed file escapes the package: ${file}`);
    try {
      if (!within(sourceRoot, realpathSync(source)) || !within(snapshotRoot, realpathSync(target)) ||
          !lstatSync(source).isFile() || !lstatSync(target).isFile()) {
        mismatches.push(`${file}: not a local regular file`);
      } else if (!readFileSync(source).equals(readFileSync(target))) {
        mismatches.push(`${file}: bytes differ`);
      }
    } catch (error) {
      mismatches.push(`${file}: ${error.code ?? error.message}`);
    }
  }
  if (mismatches.length) throw new Error(`Angular snapshot differs from the current package (${mismatches.length} files). Run npm run sync:angular after building.\n${mismatches.slice(0, 20).join('\n')}`);
  return files.length;
}

async function pathEntry(path) {
  try { return await lstat(path); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}

// A development-only snapshot: copy only published files and reuse individual
// already-installed runtime packages. Do not copy or link the library's entire
// node_modules, nor any Angular/RxJS peers. Transitive runtime dependencies stay
// with their original installed package, with no npm install/registry access.
export async function syncAngularSnapshot(uiRoot, appRoot, expectedVersion, files) {
  const modules = resolve(appRoot, 'node_modules');
  const installed = join(modules, '@ilecy/ensemble-ui');
  if (!existsSync(modules)) throw new Error('Run npm install inside ensemble-angular before synchronizing.');
  const pkg = JSON.parse(readFileSync(join(uiRoot, 'package.json'), 'utf8'));
  if (pkg.name !== '@ilecy/ensemble-ui' || pkg.version !== expectedVersion || !files.includes('package.json')) {
    throw new Error('Invalid Ensemble UI snapshot inventory.');
  }
  const consumerRequire = createRequire(join(appRoot, 'package.json'));
  // Fail before replacing anything if mandatory consumer peers are missing.
  for (const peer of angularPeers) {
    try { consumerRequire.resolve(peer); }
    catch { throw new Error(`Missing consumer peer ${peer}. Run npm install inside ensemble-angular.`); }
  }
  const temporary = await mkdtemp(join(modules, '.eui-sync-'));
  const staged = join(temporary, 'snapshot');
  const backup = join(temporary, 'previous');
  let backedUp = false;
  let activated = false;
  let keepBackup = false;
  try {
    await mkdir(staged);
    const sourceRoot = realpathSync(uiRoot);
    for (const file of files) {
      if (typeof file !== 'string' || file.includes('\\') || file.split('/').some(part => !part || part === '.' || part === '..' || part === 'node_modules')) {
        throw new Error(`Invalid packed file: ${file}`);
      }
      const source = resolve(sourceRoot, file);
      const destination = resolve(staged, file);
      if (!within(sourceRoot, source) || !within(staged, destination) || !within(sourceRoot, realpathSync(source))) {
        throw new Error(`Packed file escapes the package: ${file}`);
      }
      await mkdir(dirname(destination), { recursive: true });
      await copyFile(source, destination);
    }
    const linked = [];
    for (const name of Object.keys(pkg.dependencies ?? {})) {
      if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || name.split('/').some(part => part === '.' || part === '..')) {
        throw new Error(`Invalid runtime dependency name: ${name}`);
      }
      // Framework peers must always resolve from the consumer. tslib is also
      // shared when available, rather than introducing a second helper copy.
      if (angularPeers.includes(name) || name.startsWith('@angular/') || Object.hasOwn(pkg.peerDependencies ?? {}, name)) continue;
      if (name === 'tslib') {
        try { consumerRequire.resolve(name); continue; } catch { /* use installed library runtime below */ }
      }
      const source = join(sourceRoot, 'node_modules', name);
      if (!existsSync(join(source, 'package.json'))) {
        throw new Error(`Missing installed EUI runtime dependency ${name}. Run npm install --include=dev inside ensemble-ui.`);
      }
      const target = join(staged, 'node_modules', name);
      await mkdir(dirname(target), { recursive: true });
      await symlink(realpathSync(source), target, process.platform === 'win32' ? 'junction' : 'dir');
      linked.push(name);
    }
    // Rename even a dangling junction instead of traversing or deleting its
    // target. Keep the old installation until peer verification succeeds.
    if (await pathEntry(installed)) {
      await rename(installed, backup);
      backedUp = true;
    }
    await mkdir(dirname(installed), { recursive: true });
    await rename(staged, installed);
    activated = true;
    const peers = verifyAngularConsumer(appRoot, expectedVersion);
    return { peers, linked, files: files.length };
  } catch (error) {
    try {
      if (activated) await rm(installed, { recursive: true, force: true });
      if (backedUp) await rename(backup, installed);
    } catch (rollbackError) {
      keepBackup = true;
      throw new Error(`Synchronization failed: ${error.message}. Rollback failed: ${rollbackError.message}. Previous installation backup: ${backup}`);
    }
    throw error;
  } finally {
    if (!keepBackup) await rm(temporary, { recursive: true, force: true });
  }
}
