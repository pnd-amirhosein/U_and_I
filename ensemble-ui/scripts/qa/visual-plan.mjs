// Reviewed, representative visual scenarios; not an exhaustive Cartesian product.
export const visualProfiles=Object.freeze([
  {id:'desktop-light-ltr',width:1000,height:840,scheme:'light',direction:'ltr'},
  {id:'desktop-dark-rtl',width:1000,height:840,scheme:'dark',direction:'rtl'},
  {id:'narrow-dark-ltr',width:390,height:844,scheme:'dark',direction:'ltr'},
  {id:'narrow-light-rtl',width:390,height:844,scheme:'light',direction:'rtl'},
]);
export const visualScenes=Object.freeze([
  {id:'text-controls',tags:['eui-input','eui-textarea','eui-button'],checks:['text-controls','textarea-layout','keyboard-focus']},
  {id:'stepper',tags:['eui-stepper'],checks:['stepper-fit']},
  {id:'chips-menu',tags:['eui-chips','eui-icon'],checks:['chips-menu','chip-artwork']},
  {id:'datepicker-hover',tags:['eui-datepicker','eui-month-card'],checks:['datepicker-popup','day-hover']},
  ...['month','week','day'].map(view=>({id:`calendar-${view}`,tags:['eui-calendar',`eui-${view}-view`,'eui-calendar-header'],checks:['calendar-events','calendar-arrows']})),
  ...['collapsed','midpoint','expanded'].map(state=>({id:`side-nav-${state}`,tags:['eui-side-nav','eui-icon'],checks:['nav-layout',`nav-${state}`]})),
]);
export const visualCases=Object.freeze(['lazy','individual'].flatMap(mode=>visualProfiles.flatMap(profile=>visualScenes.map(scene=>({id:`${mode}--${profile.id}--${scene.id}`,mode,profile,scene})))));
export const visualSettings=Object.freeze({fixedTime:'2024-02-08T12:00:00.000Z',locale:'en-US',timezoneId:'UTC',deviceScaleFactor:1});
// Compare decoded pixels, not PNG encoder bytes. No masks or antialias exemptions.
// A channel delta > 2 is counted as changed; both aggregate limits must hold.
export const visualTolerance=Object.freeze({channelDelta:2,maxChangedFraction:0.0001,maxMeanDelta:0.02});
