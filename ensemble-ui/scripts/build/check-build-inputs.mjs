import { existsSync, readFileSync, realpathSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Read-only local preflight: never installs dependencies, downloads browsers,
// alters assets or deletes an existing build. Does not certify font licensing.
export function inspectBuildInputs(root, { full = false, platform = process.platform } = {}) {
    const issues = [];
    for (const name of ['stencil', 'tsc', 'tsx', ...(full ? ['ng-packagr'] : [])]) {
        const path = join(root, 'node_modules', '.bin', name + (platform === 'win32' ? '.cmd' : ''));
        if (!existsSync(path) || !statSync(path).isFile()) issues.push(`Missing local build executable: ${name} (${path})`);
    }
    for (const name of ['HubotSans[slnt,wdth,wght].woff2']) {
        const path = join(root, 'src', 'fonts', name);
        if (!existsSync(path) || !statSync(path).isFile()) {
            issues.push(`Missing local font asset: src/fonts/${name}`);
            continue;
        }
        const bytes = readFileSync(path);
        if (bytes.length < 48 || bytes.toString('ascii', 0, 4) !== 'wOF2') issues.push(`Invalid WOFF2 header: src/fonts/${name}`);
    }
    const fontDir = join(root, 'src', 'fonts');
    if (existsSync(fontDir)) for (const entry of readdirSync(fontDir, { withFileTypes: true })) {
        if (!['HubotSans[slnt,wdth,wght].woff2', 'YekanBakhNoEn-VF.woff2'].includes(entry.name) || !entry.isFile()) issues.push(`Unapproved source font entry: src/fonts/${entry.name}`);
    }
    return { passed: issues.length === 0, issues };
}

// Compare physical paths, including macOS /var -> /private/var aliases.
if (process.argv[1] && existsSync(process.argv[1]) &&
    realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length && args[0] !== '--full')) {
        console.error('Usage: node scripts/build/check-build-inputs.mjs [--full]');
        process.exitCode = 1;
    } else {
        const root = fileURLToPath(new URL('../../', import.meta.url));
        const result = inspectBuildInputs(root, { full: args.includes('--full') });
        if (!result.passed) {
            console.error(result.issues.join('\n'));
            console.error('Build preflight failed. Restore your existing locked dependencies or local assets before cleanup. No installation was attempted.');
            process.exitCode = 1;
        } else console.log('Local build inputs present.');
    }
}
