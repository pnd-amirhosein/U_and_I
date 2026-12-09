
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { createHash } from 'node:crypto';

const root = resolve(process.argv[2] ?? process.cwd());
const source = 'packages/core/utils/helpers/nativeAttributes.ts';

const signature = /\[\s*(['"])class\1\s*,\s*(?:(['"])style\2\s*,\s*)?(['"])styleValue\3\s*,\s*(['"])nativeAttrs\4\s*\]/g;

const scan = file => {
    const bytes = readFileSync(file);
    const matches = [...bytes.toString('utf8').matchAll(signature)];

    if (!matches.length) return null;

    return {
        file: relative(root, file).replaceAll('\\', '/'),
        old: matches.filter(m => !m[2]).length,
        corrected: matches.filter(m => !!m[2]).length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        modified: statSync(file).mtime.toISOString()
    };
};

function* walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);

        if (entry.isDirectory()) {
            yield* walk(path);
        } else if (
            entry.isFile() &&
            /\.(?:mjs|cjs|js)$/.test(entry.name)
        ) {
            yield path;
        }
    }
}

const report = {
    root,
    node: process.version,
    version: null,
    source: null,
    groups: [],
    passed: false,
    scope: 'Static signature scan of this repository, not a proof of loaded browser modules or freshness. Unknown means inconclusive.'
};

try {
    report.version = JSON.parse(
        readFileSync(join(root, 'package.json'), 'utf8')
    ).version;

    report.source = scan(join(root, source));
} catch (e) {
    report.error = e.message;
}

const groups = [
    ['lazy', 'dist/esm', true],
    ['individual', 'dist/components', true],
    ['public-esm', 'dist/ensemble-ui', false],
    ['compiled-helper', 'dist/packages', false]
];

for (const [name, dir, required] of groups) {
    const group = {
        name,
        dir,
        required,
        files: [],
        status: 'unknown'
    };

    try {
        for (const path of walk(join(root, dir))) {
            const found = scan(path);

            if (found) group.files.push(found);
        }

        group.status = group.files.some(f => f.old > 0)
            ? 'old-signature-found'
            : group.files.some(f => f.corrected > 0)
                ? 'corrected-signature-found'
                : 'unknown';
    } catch (e) {
        group.error = e.message;
    }

    report.groups.push(group);
}

report.passed =
    !!report.source?.corrected &&
    !report.source.old &&
    report.groups
        .filter(g => g.required)
        .every(g => g.status === 'corrected-signature-found');

console.log(JSON.stringify(report, null, 2));

if (!report.passed) process.exitCode = 1;
