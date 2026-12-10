// Loaded from the unrelated npm-installed consumer; no source aliases.
import 'ensemble-ui/styles.css';
const scene=document.body.dataset.scene;
const root=document.querySelector('#app');
const original=root.querySelector('eui-input');
const api=window.euiConsumer={trustedInputs:0,hydrationErrors:[],ready:false};
api.hydrationTrace = [];

api.captureHydration = stage => {
    const host = root.querySelector('eui-input');

    api.hydrationTrace.push({
        stage,
        registered: !!customElements.get('eui-input'),
        originalPresent: !!original,
        originalConnected: !!original?.isConnected,
        retained: !!original && host === original,
        originalMarkup: original?.outerHTML.slice(0, 4000) ?? null,
        currentMarkup: host?.outerHTML.slice(0, 4000) ?? null,
        hostValue: host?.value ?? null,
        nativeValue: host?.querySelector('input')?.value ?? null
    });
};

api.captureHydration('before-imports');
document.addEventListener('input',e=>{if(e.isTrusted)api.trustedInputs++;},true);
if(scene==='react-rhf-hydration'){
  const React=(await import('react')).default;
  const {hydrateRoot}=await import('react-dom/client');
  const {Profile}=await import('./react-fixture.mjs');
  api.captureHydration('before-hydrateRoot');
  const app=hydrateRoot(root,React.createElement(Profile,{api}),{onRecoverableError:e=>api.hydrationErrors.push(e.message)});
  api.unmount=()=>app.unmount();
}else if(scene==='vue-vee-hydration'){
  const {createSSRApp}=await import('vue');const {profile}=await import('./vue-fixture.mjs');
  const app=createSSRApp(profile('server-seed',api));
  app.config.warnHandler=message=>api.hydrationErrors.push(message);
  app.config.errorHandler=error=>api.hydrationErrors.push(String(error));
  app.mount(root);api.unmount=()=>app.unmount();
}else if(scene==='angular-raw'||scene==='angular-wrapper'){
  await import('@angular/compiler');
  const ng=await import('@angular/core');const {bootstrapApplication}=await import('@angular/platform-browser');
  const {FormControl,ReactiveFormsModule}=await import('@angular/forms');
  const {EuiValueAccessor}=await import('ensemble-ui/angular/forms');
  const imports=[ReactiveFormsModule,EuiValueAccessor];
  if(scene==='angular-wrapper')imports.push((await import('ensemble-ui/angular')).EuiInput);
  else await (await import('ensemble-ui/components/eui-input.js')).defineCustomElement();
  class Profile{control=new FormControl('server-seed',{nonNullable:true});}
  ng.Component({selector:'qa-profile',standalone:true,imports,schemas:scene==='angular-raw'?[ng.CUSTOM_ELEMENTS_SCHEMA]:[],template:'<form><eui-input name="name" [formControl]="control"></eui-input><button id="outside" type="button">Outside</button></form>'})(Profile);
  root.innerHTML='<qa-profile></qa-profile>';
  const zoneless=ng.provideZonelessChangeDetection??ng.provideExperimentalZonelessChangeDetection;
  if(typeof zoneless!=='function')throw Error('Angular zoneless provider unavailable');
  const app=await bootstrapApplication(Profile,{providers:[zoneless()]});
  const control=app.components[0].instance.control;
  Object.assign(api,{state:()=>({value:control.value,touched:control.touched}),setValue:v=>control.setValue(v),disable:v=>v?control.disable():control.enable(),reset:()=>{control.enable();control.reset('server-seed');},unmount:()=>app.destroy()});
}else throw Error('Unknown consumer scene');
api.retained=()=>!!original&&root.querySelector('eui-input')===original;
api.ready=true;
