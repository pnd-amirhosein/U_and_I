// Ordered checkpoints are the reviewed acceptance contract, not test counts.
export const e2ePlan = [
  {id:'profile-form',tags:['eui-input','eui-textarea','eui-button'],checks:['initial-invalid','invalid-submit-blocked','typed-values','valid-submit','disabled-omission','reset-silent'],minimum:{click:3,key:2,input:2}},
  {id:'controlled-input',tags:['eui-input'],checks:['rejected-request','accepted-request','external-write-silent','readonly-blocked'],minimum:{click:2,key:3,input:2}},
  {id:'dropdown-selection',tags:['eui-dropdown'],checks:['open-options','escape-closes','object-selection','outside-closes','reset-silent'],minimum:{click:4,key:1,input:0}},
  {id:'chips-selection',tags:['eui-chips'],checks:['initial-selection','menu-removal','input-removal','form-data'],minimum:{click:3,key:1,input:0}},
  {id:'datepicker-selection',tags:['eui-datepicker','eui-month-card'],checks:['initial-inert','open-visible','date-selected','escape-closes','reset-silent'],minimum:{click:4,key:1,input:0}},
  {id:'calendar-navigation',tags:['eui-calendar','eui-calendar-header','eui-calendar-navigator','eui-dropdown','eui-month-view','eui-week-view','eui-day-view'],checks:['month-events','week-events','day-events','next-day-events','previous-day-events'],minimum:{click:6,key:0,input:0}},
  {id:'navigation',tags:['eui-tab','eui-paginator','eui-stepper'],checks:['tab-pointer','tab-keyboard','page-next','page-previous','step-pointer','stepper-fit'],minimum:{click:4,key:1,input:0}},
  {id:'side-nav-hover',tags:['eui-side-nav','eui-icon'],checks:['collapsed','expanded','single-line','collapsed-again','remount'],minimum:{click:0,key:0,input:0,move:2}},
];
