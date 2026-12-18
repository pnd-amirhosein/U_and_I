import assert from 'node:assert/strict';
import {readFileSync,realpathSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {digest} from '../quality/quality-provenance.mjs';
import {workspaceFingerprint} from '../quality/quality-checkpoints.mjs';
import {engines,playwrightVersion} from '../browser-adapter.mjs';
const fileIdentity=p=>{const path=realpathSync(p);assert.ok(statSync(path).isFile(),`Not a file: ${path}`);return {path,sha256:digest(readFileSync(path))};};
// Record only a digest of configuration values, never credentials or proxy URLs.
export function releaseEnvironment(scope,npm){
    const env=Object.entries(process.env).filter(([k])=>/^(npm_config_|EUI_|PUPPETEER_|PLAYWRIGHT_|NODE_|HTTP_PROXY$|HTTPS_PROXY$|NO_PROXY$|PATH$|CHROME_BIN$)/i.test(k)&&!/^EUI_RELEASE_WORKSPACE$/i.test(k)).filter(([k])=>!/^npm_config_(local_prefix|prefix|user_agent|npm_version|node_version)$/i.test(k)).sort(([a],[b])=>a<b?-1:a>b?1:0);
    const result={node:fileIdentity(process.execPath),npm:fileIdentity(npm),configurationSha256:digest(JSON.stringify(env)),browsers:null};
    if(scope==='full'){
        assert.ok(process.env.EUI_BROWSER_EXECUTABLE,'Full release requires an explicit EUI_BROWSER_EXECUTABLE (existing Chromium)');
        assert.ok(process.env.EUI_QA_PLAYWRIGHT_ROOT,'Full release requires EUI_QA_PLAYWRIGHT_ROOT');
        const root=realpathSync(resolve(process.env.EUI_QA_PLAYWRIGHT_ROOT));const pkg=join(root,'node_modules','playwright','package.json');
        assert.equal(JSON.parse(readFileSync(pkg,'utf8')).version,playwrightVersion,'Playwright version mismatch');
        const pw=createRequire(pkg)('playwright');
        result.browsers={puppeteer:fileIdentity(process.env.EUI_BROWSER_EXECUTABLE),playwright:{root,tree:workspaceFingerprint(root),engines:engines.map(engine=>({engine,...fileIdentity(pw[engine].executablePath())}))}};
    }
    return result;
}
