import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {launchPlaywrightBrowser,launchMode,playwrightVersion} from './browser-adapter.mjs';
import {consumerScenes} from './consumer-plan.mjs';
import {withDeadline} from './deadline.mjs';
const fixtureFiles=['react-fixture.mjs','vue-fixture.mjs','server-render.mjs','client.mjs'];
export function extractServerHtml(output){
  const lines=output.split(/\r?\n/).filter(l=>l.startsWith('EUI_HYDRATION_HTML '));
  assert.equal(lines.length,1,'Missing or duplicate hydration markup');
  const html=JSON.parse(lines[0].slice('EUI_HYDRATION_HTML '.length));
  assert.equal(typeof html,'string');assert.match(html,/<eui-input(?:\s|>)/);assert.match(html,/Outside/);return html;
}
export async function runConsumerBrowser({root,consumer,run,report}){
  const installed=join(consumer,'node_modules/ensemble-ui');
  for(const file of fixtureFiles)copyFileSync(join(root,'scripts/framework/consumer-browser',file),join(consumer,file));
  // Fonts referenced by runtime-injected CSS resolve relative to the document.
  mkdirSync(join(consumer,'public/fonts'),{recursive:true});
  for(const font of ['HubotSans[slnt,wdth,wght].woff2','YekanBakhNoEn-VF.woff2'])copyFileSync(join(installed,'dist/ensemble-ui/fonts',font),join(consumer,'public/fonts',font));
  const browserReport=report.browserMatrix={engine:'chromium',launchMode:launchMode('chromium'),playwrightVersion,rows:[]};
  for(const scene of consumerScenes){
    const html=scene.hydration?extractServerHtml(run(join(consumer,'server-render.mjs'),[scene.id],consumer,`SSR ${scene.id}`)):'';
    writeFileSync(join(consumer,`${scene.id}.html`),`<!doctype html><html lang="en" data-eui-scheme="light"><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>body{margin:24px}form{display:grid;gap:20px;width:360px}</style></head><body data-scene="${scene.id}"><div id="app">${html}</div><script type="module" src="/client.mjs"></script></body></html>`);
  }
  const require=createRequire(join(consumer,'package.json'));
  const {createServer}=await import(pathToFileURL(require.resolve('vite')).href);
  let server,browser;
  try{
    const vueFlags = {
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true'
};

server = await createServer({
    root: consumer,
    configFile: false,
    logLevel: 'silent',
    clearScreen: false,

    define: vueFlags,

    optimizeDeps: {
        rolldownOptions: {
            transform: {
                define: vueFlags
            }
        }
    },

    server: {
        host: '127.0.0.1',
        port: 0,
        strictPort: true,
        open: false,
        hmr: false
    },

    resolve: {
        dedupe: [
            'react',
            'react-dom',
            'vue',
            '@angular/core',
            '@angular/forms'
        ]
    }
});
    await server.listen();const address=server.httpServer?.address();assert.ok(address&&typeof address!=='string');
    browser=await launchPlaywrightBrowser('chromium');browserReport.browser=browser.version();
    for(const scene of consumerScenes){
      const row={id:scene.id,passed:false,checks:[],browserErrors:[],trustedInputs:0,hydrationErrors:[]};browserReport.rows.push(row);
      const context=await browser.newContext({viewport:{width:1000,height:840},locale:'en-US'});
      try{
        if (scene.id === 'vue-vee-hydration') {
    await context.addInitScript(() => {
        Object.assign(globalThis, {
            __VUE_OPTIONS_API__: true,
            __VUE_PROD_DEVTOOLS__: false,
            __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: true
        });
    });
}

const page = await context.newPage();
page.setDefaultTimeout(15000);
        page.on('pageerror',e=>row.browserErrors.push(e.message));
        page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/hydrat|mismatch/i.test(m.text()))row.browserErrors.push(m.text());});
        page.on('response',r=>{if(r.status()>=400)row.browserErrors.push(`${r.status()} ${r.url()}`);});
        page.on('requestfailed',r=>row.browserErrors.push(`${r.url()}: ${r.failure()?.errorText}`));
        await withDeadline(async()=>{
          await page.goto(`http://127.0.0.1:${address.port}/${scene.id}.html`,{waitUntil:'load',timeout:60000});
          await page.waitForFunction(()=>window.euiConsumer?.ready&&typeof window.euiConsumer.state==='function'&&!!document.querySelector('eui-input input'),null,{timeout:60000});
          const check=async(id,fn)=>{await fn();row.checks.push(id);};
          const field=page.locator('eui-input input');
          const expectValue=async(value)=>page.waitForFunction(v=>{const h=document.querySelector('eui-input');return h?.value===v&&h.querySelector('input')?.value===v&&window.euiConsumer.state().value===v;},value);
          if (scene.hydration) {
    await check('server-host-retained', async () => {
        const evidence = await page.evaluate(() => {
            const api = window.euiConsumer;

            api.captureHydration('after-render');

            return {
                retained: api.retained(),
                errors: [...api.hydrationErrors],
                trace: api.hydrationTrace,
                state: api.state()
            };
        });

        row.hydrationErrors = evidence.errors;
        row.hydrationTrace = evidence.trace;
        row.hydrationState = evidence.state;

        assert.equal(
            evidence.retained,
            true,
            'Server-rendered host was not retained'
        );
    });
}
          await check('initial-model',()=>expectValue('server-seed'));
          await check('trusted-edit',async()=>{await field.fill('edited');await expectValue('edited');row.trustedInputs=await page.evaluate(()=>window.euiConsumer.trustedInputs);assert.ok(row.trustedInputs>0);});
          await check('touched',async()=>{await page.locator('#outside').click();await page.waitForFunction(()=>window.euiConsumer.state().touched===true);});
          await check('external-model',async()=>{await page.evaluate(()=>window.euiConsumer.setValue('external'));await expectValue('external');});
          await check('disabled',async()=>{await page.evaluate(()=>window.euiConsumer.disable(true));await page.waitForFunction(()=>document.querySelector('eui-input')?.disabled===true&&document.querySelector('eui-input input')?.disabled===true);await expectValue('external');});
          await check('reset',async()=>{await page.evaluate(()=>window.euiConsumer.reset());await expectValue('server-seed');await page.waitForFunction(()=>!document.querySelector('eui-input input')?.disabled&&!window.euiConsumer.state().touched);});
          await check('unmount',async()=>{await page.evaluate(()=>window.euiConsumer.unmount());await page.waitForFunction(()=>!document.querySelector('#app eui-input'));});
          row.hydrationErrors=await page.evaluate(()=>window.euiConsumer.hydrationErrors);assert.deepEqual(row.hydrationErrors,[]);assert.deepEqual(row.browserErrors,[]);
        },scene.id,120000);
        row.passed=true;
      }catch(error){row.error=error.message;throw error;}
      finally{await context.close();console.error(`${row.passed?'PASS':'FAIL'} ${report.profile}/${scene.id}: ${row.checks.length}/${scene.checks.length}`);}
    }
  }finally{try{await browser?.close();}finally{await server?.close();}}
}
