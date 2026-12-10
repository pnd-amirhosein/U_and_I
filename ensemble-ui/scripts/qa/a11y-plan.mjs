// Targeted accessibility contracts, not a WCAG conformance scanner.
export const a11yProfiles=Object.freeze([
  {id:'light-ltr',width:1000,height:840,scheme:'light',direction:'ltr',forcedColors:'none'},
  {id:'dark-rtl',width:1000,height:840,scheme:'dark',direction:'rtl',forcedColors:'none'},
  {id:'reflow-320',width:320,height:840,scheme:'light',direction:'ltr',forcedColors:'none'},
  {id:'forced-colors',width:1000,height:840,scheme:'light',direction:'ltr',forcedColors:'active'},
]);
export const a11yScenes=Object.freeze([
  {id:'text',tags:['eui-input','eui-textarea','eui-button'],checks:['names-and-states','forward-tab','input-focus-style','reverse-tab','keyboard-activation','text-contrast']},
  {id:'checkbox',tags:['eui-checkbox'],checks:['named-mixed-checkbox','keyboard-focus','space-checked','disabled-tab-skip']},
  {id:'slider',tags:['eui-slider'],checks:['named-range','keyboard-focus','directional-arrow','end-max','home-min','tab-exit']},
  {id:'tabs',tags:['eui-tab'],checks:['named-tablist','roving-entry','directional-focus','selection-deferred','enter-selection','tab-exit']},
  {id:'dropdown',tags:['eui-dropdown','eui-input'],checks:['named-combobox','keyboard-focus','arrow-open','active-option','escape-close','focus-retained','tab-exit']},
]);
export const a11yCases=Object.freeze(['lazy','individual'].flatMap(mode=>a11yProfiles.flatMap(profile=>a11yScenes.map(scene=>({id:`${mode}--${profile.id}--${scene.id}`,mode,profile,scene,checks:[...scene.checks.filter(c=>c!=='text-contrast'||profile.forcedColors==='none'),...(profile.forcedColors==='active'?['forced-colors-active','forced-focus-indicator']:[]),'viewport-reflow']})))));
export const contrastTargets=Object.freeze(['input','textarea','button']);
export const manualItems=Object.freeze([
  {id:'keyboard',title:'Keyboard-only navigation',procedure:'Tab and Shift+Tab through actual consumer forms, Calendar, Chips, Datepicker and Side Nav; use Space, Enter, arrows and Escape; confirm focus stays visible and no keyboard trap.'},
  {id:'zoom',title:'Actual browser zoom and text resize',procedure:'At 1280 CSS px starting width use browser zoom 200% and 400%; check form labels, text, menus, dialogs, and controls for clipping, reachability and horizontal scrolling; inspect text enlargement separately.'},
  {id:'forced-colors',title:'Operating-system high contrast',procedure:'Enable a real OS contrast theme if available. Check input borders, focus, checkbox/slider states, active tabs, icons and popup options; distinguish selection without color alone.'},
  {id:'contrast',title:'Visual contrast beyond sampled pairs',procedure:'Review placeholder, validation, hover, selected, status and icon/control boundary colors on light and dark themes; inspect complex/transparent surfaces manually.'},
  {id:'screen-reader',title:'Real assistive technology',procedure:'With an available screen reader (record name/version and browser), navigate labelled form controls, errors, mixed checkbox, slider, tablist, detached dropdown and Datepicker. Confirm announced names, roles, states, updates and focus.'},
]);
