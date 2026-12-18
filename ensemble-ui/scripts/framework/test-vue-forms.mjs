// Real Vite consumer, isolated diagnostic page. No installation or rebuild.
import { readFileSync, realpathSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { collectPackageFiles } from '../_shared/package-exports.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const app = resolve(root, '../ensemble-vue');
if (!existsSync(app)) { console.log('Skipped: ensemble-vue is not checked out.'); process.exit(0); }
let server, browser, page;
try {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    await collectPackageFiles(root, pkg);
    const installed = join(app, 'node_modules', '@ilecy/ensemble-ui');
    if (!existsSync(installed) || realpathSync(installed) !== realpathSync(root)) throw new Error('Vue showcase is not linked to the current library. Run npm run sync:vue after the complete build.');
    const require = createRequire(join(app, 'package.json'));
    const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
    server = await createServer({ root: app, configFile: join(app, 'vite.config.ts'), server: { host: '127.0.0.1', port: 0, strictPort: true, open: false }, cacheDir: 'node_modules/.vite-eui-contracts', optimizeDeps: { force: true }, clearScreen: false, logLevel: 'error' });
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('No Vite HTTP address');
    const { default: puppeteer } = await import('puppeteer');
    browser = await puppeteer.launch({ headless: true, ...(process.env.EUI_BROWSER_EXECUTABLE ? { executablePath: process.env.EUI_BROWSER_EXECUTABLE } : {}) });
    page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    const browserErrors = [];
    page.on('pageerror', error => browserErrors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') browserErrors.push(message.text()); });
    page.on('response', response => { if (response.status() >= 400) browserErrors.push(`${response.status()} ${response.url()}`); });
    await page.goto(`http://127.0.0.1:${address.port}/vue-contracts.html`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => typeof window.runEuiVueContracts === 'function', { timeout: 60000 });
    let timer;
    let result;
    try { result = await Promise.race([page.evaluate(() => window.runEuiVueContracts()), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Vue fixture deadline exceeded')), 120000); })]); }
    finally { clearTimeout(timer); }
    const passed = result.passed && browserErrors.length === 0;
    console.log(JSON.stringify({ schema: 1, sourceVersion: pkg.version, freshnessVerified: false, browser: await browser.version(), method: 'Actual generated Vue wrappers and Vue Forms entry via the linked Vite consumer; template refs and effect scope disposal; representative native interactions plus synthetic adapter boundary events.', ...result, passed, browserErrors }, null, 2));
    if (!passed) process.exitCode = 1;
} catch (error) { console.error(`Vue contracts failed: ${error.message}`); process.exitCode = 1; }
finally { await page?.close(); await browser?.close(); await server?.close(); }
