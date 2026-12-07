import { spawnSync } from 'node:child_process';
export function runSsrProcess({ root, worker, name, tags, timeout = 30000 }) {
    const child = spawnSync(process.execPath, ['--unhandled-rejections=strict', worker, name, JSON.stringify(tags)], {
        cwd: root, encoding: 'utf8', timeout, maxBuffer: 2 * 1024 * 1024, windowsHide: true,
    });
    const stdout = child.stdout ?? '', stderr = child.stderr ?? '';
    const lines = stdout.split(/\r?\n/);
    const sentinels = lines.filter(line => line.startsWith('EUI_SSR_RESULT '));
    const result = { name, passed: false, stdout: lines.filter(line => !line.startsWith('EUI_SSR_RESULT ')).join('\n').trim(), stderr: stderr.trim() };
    if (child.error || child.status !== 0 || child.signal) {
        result.error = child.error?.message ?? `Node exited with ${child.signal ?? child.status}`;
        return result;
    }
    try {
        if (sentinels.length !== 1) throw new Error('Expected exactly one SSR result');
        const payload = JSON.parse(sentinels[0].slice('EUI_SSR_RESULT '.length));
        if (payload.name !== name || !payload.evidence || typeof payload.evidence !== 'object' || Array.isArray(payload.evidence)) throw new Error('Invalid SSR result');
        return { ...result, passed: true, evidence: payload.evidence };
    } catch (error) { return { ...result, error: error.message }; }
}
