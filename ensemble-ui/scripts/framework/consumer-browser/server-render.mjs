// Fresh Node process without DOM globals, using the exact component tree the client hydrates.
import assert from 'node:assert/strict';
const scene=process.argv[2];
for(const name of ['window','document','HTMLElement','customElements'])assert.equal(typeof globalThis[name],'undefined');
let html;
if(scene==='react-rhf-hydration'){
  const React=(await import('react')).default;
  const {renderToString}=await import('react-dom/server');
  const {Profile}=await import('./react-fixture.mjs');
  html=renderToString(React.createElement(Profile));
}else if(scene==='vue-vee-hydration'){
  const {createSSRApp}=await import('vue');const {renderToString}=await import('vue/server-renderer');
  const {profile}=await import('./vue-fixture.mjs');html=await renderToString(createSSRApp(profile()));
}else throw Error('Unknown hydration scene');
assert.match(html,/<eui-input(?:\s|>)/);assert.match(html,/Outside/);
for(const name of ['window','document','HTMLElement','customElements'])assert.equal(typeof globalThis[name],'undefined');
console.log('EUI_HYDRATION_HTML '+JSON.stringify(html));
