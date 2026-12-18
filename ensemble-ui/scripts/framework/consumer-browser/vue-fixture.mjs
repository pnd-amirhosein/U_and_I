import {h,ref} from 'vue';
import {useForm,useField} from 'vee-validate';
import {EuiInput} from '@ilecy/ensemble-ui/vue';
import {useEuiField} from '@ilecy/ensemble-ui/vue/forms';
export function profile(value='server-seed',api){
  return {setup(){
    const {resetForm}=useForm({initialValues:{name:value}});
    const field=useField('name');const disabled=ref(false);
    const binding=useEuiField('eui-input',()=>({value:field.value.value,disabled:disabled.value,onChange:field.setValue,onTouched:()=>field.setTouched(true)}));
    if(api)Object.assign(api,{state:()=>({value:field.value.value,touched:field.meta.touched}),setValue:field.setValue,disable:v=>{disabled.value=v;},reset:()=>{disabled.value=false;resetForm({values:{name:value}});}});
    return ()=>h('form',null,[h(EuiInput,{...binding.fieldProps.value,ref:binding.ref,name:'name'}),h('button',{id:'outside',type:'button'},'Outside')]);
  }};
}
