import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { renderThemeTokenNames } from './generate-theme-token-names.mjs';
import { validateTokenSources } from '../validation/validate-tokens.mjs';

export function synchronizeTokens(root, css, { check = false } = {}) {
    const { errors, report } = validateTokenSources(root, css);
    if (errors.length) throw new Error(errors.join('\n'));
    const outputs = new Map([
        ['packages/core/theme/tokens.scss', css],
        ['packages/core/theme/tokenNames.ts', renderThemeTokenNames(root, css)],
    ]);
    const changed = [];
    for (const [file, content] of outputs) {
        let existing;
        try { existing = readFileSync(join(root, file), 'utf8'); }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
        // Git checkouts on Windows may use CRLF. Other whitespace is significant.
        if (existing?.replace(/\r\n/g, '\n') !== content) changed.push(file);
    }
    if (check && changed.length) throw new Error(`Stale generated token files:\n${changed.join('\n')}\nRun npm run tokens and review the diff.`);
    if (!check) for (const file of changed) writeFileSync(join(root, file), outputs.get(file));
    return { changed, report };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        const root = fileURLToPath(new URL('../../', import.meta.url));
        const require = createRequire(import.meta.url);
        const scratch = mkdtempSync(join(tmpdir(), 'eui-token-compiler-'));
        let css;
        try {
            writeFileSync(join(scratch, 'package.json'), '{"type":"commonjs"}\n');
            // Compile fresh canonical sources, never trust an old dist-tokens artifact.
            execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'),
                'packages/core/tokens/generate-tokens.ts', '--outDir', scratch,
                '--target', 'ES2020', '--module', 'commonjs', '--strict', '--skipLibCheck', '--noEmitOnError'],
                { cwd: root, stdio: 'inherit' });
            css = require(join(scratch, 'generate-tokens.js')).renderPrimitiveTokens();
        } finally {
            rmSync(scratch, { recursive: true, force: true });
        }
        const check = process.argv.includes('--check');
        const { changed, report } = synchronizeTokens(root, css, { check });
        console.log(`${check ? 'Verified' : 'Generated'} ${report.definitions.length} primitives, ${report.semanticDefinitions.length} semantic roles and ${report.componentDefinitions.length} component hooks; ${changed.length} output files changed.`);
        console.log(`${report.unused.length} internally unused primitive tokens retained; ${report.optionalExternal.length} optional external references.`);
    } catch (error) {
        console.error(`Token validation failed:\n${error.message}`);
        process.exitCode = 1;
    }
}
