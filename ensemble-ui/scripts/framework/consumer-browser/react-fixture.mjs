import React from 'react';
import {useForm,useController} from 'react-hook-form';
import {EuiInput} from '@ilecy/ensemble-ui/react';
import {useEuiField} from '@ilecy/ensemble-ui/react/forms';
const h=React.createElement;
export function Profile({value='server-seed',api}){
  const {control,setValue,reset}=useForm({defaultValues:{name:value}});
  const {field,fieldState}=useController({control,name:'name'});
  const [disabled,setDisabled]=React.useState(false);
  const binding=useEuiField('eui-input',{value:field.value,disabled,onChange:field.onChange,onTouched:field.onBlur});
  React.useEffect(()=>{
    if(api)Object.assign(api,{state:()=>({value:field.value,touched:fieldState.isTouched}),setValue:v=>setValue('name',v),disable:setDisabled,reset:()=>{setDisabled(false);reset({name:value});}});
  },[api,field.value,fieldState.isTouched,reset,setValue,value]);
  return h('form',null,h(EuiInput,{...binding.fieldProps,name:'name'}),h('button',{id:'outside',type:'button'},'Outside'));
}
