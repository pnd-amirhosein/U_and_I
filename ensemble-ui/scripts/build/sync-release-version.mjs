import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const projects = ['ensemble-angular', 'ensemble-angular-web', 'ensemble-react', 'ensemble-vue'];
const read = path => JSON.parse(readFileSync(path, 'utf8'));

// npm version updates the producer lockfile. A version-only change needs the
// four existing file: links' version headers updated as well. Never resolve
// dependencies, silently adopt changed dependency ranges, or run installs.
export function syncReleaseVersion(root = repo) {
    const pkg = read(join(root, 'ensemble-ui/package.json'));
    const lock = read(join(root, 'ensemble-ui/package-lock.json'));
    if (pkg.name !== '@ilecy/ensemble-ui' || lock.name !== pkg.name ||
        lock.version !== pkg.version || lock.packages?.['']?.version !== pkg.version)
        throw new Error('Producer manifest and lock version must match');
    const pending = [];
    for (const project of projects) {
        if (!existsSync(join(root, project))) { console.log('Skipped absent showcase: ' + project); continue; }
        const path = join(root, project, 'package-lock.json');
        const consumerLock = read(path);
        const local = consumerLock.packages?.['../ensemble-ui'];
        const link = consumerLock.packages?.['node_modules/' + pkg.name];
        if (!local || local.name !== pkg.name || link?.link !== true || link.resolved !== '../ensemble-ui')
            throw new Error('Invalid local EUI lock reference in ' + project);
        for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'peerDependenciesMeta', 'engines']) {
            if (!isDeepStrictEqual(local[field], pkg[field]))
                throw new Error('Dependency metadata changed in ' + project + '; refresh its lockfile with the existing local dependency.');
        }
        if (local.version !== pkg.version) {
            local.version = pkg.version;
            pending.push([path, consumerLock]);
        }
    }
    for (const [path, value] of pending)
        writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
    return pending.length;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    console.log('Updated local showcase version headers: ' + syncReleaseVersion());
}
