import assert from 'node:assert/strict';
import { resolve, join } from 'node:path';

// No skip switches. A core run is useful CI evidence, not release acceptance.
export function parseQualityArgs(args) {
    const o={scope:'core',install:false,online:false};
    const seen=new Set();
    for(let i=0;i<args.length;i++){
        const a=args[i]; assert.ok(!seen.has(a),`Duplicate option: ${a}`);seen.add(a);
        if(['--install','--online','--checkpoint','--resume'].includes(a))o[a.slice(2)]=true;
        else if(a==='--scope'||a==='--output'||a==='--visual-baseline'||a==='--performance-reference'||a==='--manual-review'||a==='--review'){
            const v=args[++i];assert.ok(v&&!v.startsWith('--'),`Missing value: ${a}`);
            const key={'--scope':'scope','--output':'output','--visual-baseline':'visualBaseline','--performance-reference':'performanceReference','--manual-review':'manualReview','--review':'review'}[a];
            o[key]=key==='scope'?v:resolve(v);
        }else throw Error(`Unknown quality option: ${a}`);
    }
    if(o.review){assert.equal(seen.size,1,'Review accepts only --review <evidence directory>');return o;}
    assert.ok(!(o.checkpoint&&o.resume),'Choose checkpoint or resume, not both');
    assert.ok(!(o.checkpoint||o.resume)||o.install,'Checkpointed quality requires a clean isolated installation');
    assert.ok(['core','full'].includes(o.scope),'Expected core or full scope');assert.ok(o.output,'Specify --output <new directory outside ensemble-ui>');
    for(const k of ['visualBaseline','performanceReference','manualReview'])assert.equal(!!o[k],o.scope==='full',`${k}: required only for full scope`);
    return o;
}
const command=(id,script,args=[],kind='text',app='ensemble-ui')=>({id,script,args,kind,app});
export const cleanOutputs=['dist','loader','dist-angular','dist-react','dist-vue','dist-tokens','www','packages/react','packages/vue','angular-build/src/generated','scripts/metadata/generated'];
export function qualityPlan(o){
    const installArgs=['ci','--loglevel=error','--no-audit','--no-fund','--strict-peer-deps','--legacy-peer-deps=false','--force=false',...(o.online?[]:['--offline'])];
    return [
        ...(o.install?['ensemble-ui',...(o.scope==='full'?['ensemble-angular','ensemble-react','ensemble-vue']:[])].map(app=>command(`install-${app}`,null,installArgs,'install',app)):[]),
        command('assets','generate:assets'),command('clean','clean'),
        command('core-build','build:core'),command('react-build','build:react'),command('vue-build','build:vue'),command('angular-build','build:angular'),
        command('typecheck','typecheck'),command('api','verify:api'),command('metadata','verify:metadata'),command('examples','check:examples:types'),command('package','verify:package'),command('pack','pack:check'),
        command('inventory','audit:qa',[],'inventory'),command('node','test:qa:node',[],'node'),command('browser-build','verify:browser-build',[],'build'),
        command('framework-audit','audit:frameworks',[],'audit'),command('package-performance','audit:performance',['--label','Unified quality run'],'performance'),
        command('package-budgets','verify:performance',['@package-performance'],'budgets'),
        ...(o.scope==='full'?[
            command('behavior','test:browser:matrix',[],'matrix'),command('native-upgrade','test:browser:upgrade',[],'upgrade'),
            command('sync-angular','sync:angular'),command('sync-react','sync:react'),command('sync-vue','sync:vue'),
            command('angular-wrappers','test:angular:wrappers',[],'angular-wrappers'),command('angular-forms','test:angular:forms',[],'angular-forms'),
            command('react-forms','test:react:forms',[],'react'),command('vue-forms','test:vue:forms',[],'vue'),
            command('framework-matrix','test:framework:matrix',o.online?['--online']:[],'consumer-matrix'),
            command('a11y','test:browser:a11y:matrix',[],'a11y'),command('manual-a11y','test:browser:a11y:matrix',['--review-manual','@manual-review'],'manual'),
            command('visual','test:browser:visual',['compare','chromium','@visual-baseline','@visual-output'],'visual'),
            command('browser-performance','test:browser:performance',[],'browser-performance'),
            command('performance-compare','test:browser:performance',['--compare','@performance-reference','@browser-performance'],'performance-compare')
        ]:[])
    ];
}

export function qualityArgs(stage,o,output){
    const paths={'@package-performance':join(output,'package-performance.stdout.log'),'@manual-review':join(output,'manual-review.json'),'@performance-reference':join(output,'performance-reference.json'),'@browser-performance':join(output,'browser-performance.stdout.log'),'@visual-baseline':o.visualBaseline,'@visual-output':join(output,'visual')};
    return stage.script?['run','--silent',stage.script,...(stage.args.length?['--',...stage.args.map(a=>Object.hasOwn(paths,a)?paths[a]:a)]:[])]:stage.args;
}
