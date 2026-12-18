<script setup lang="ts">

import { ref } from 'vue';
import { useEuiField } from '@ilecy/ensemble-ui/vue/forms';
import { EuiInput } from '@ilecy/ensemble-ui/vue';

const successValidation = {
  custom: (value: string): boolean | string => value.trim().length > 0 || 'Enter a value.'
}
const name = ref('');
const touched = ref(false);
const field = useEuiField('eui-input', () => ({
  value: name.value,
  onChange: value => { name.value = value; },
  onTouched: () => { touched.value = true; },
}));
const fieldProps = field.fieldProps;
function resetField() { name.value = ''; touched.value = false; }
</script>

<template>
  <div class="doc">

    <!-- Optional controlled Vue Forms integration -->
    <span class="flex">
      <h4 class="title">Controlled Vue Forms field</h4>
      <EuiInput v-bind="fieldProps" :ref="field.ref" placeholder="Name" />
      <span>Accepted: {{ name }} · Touched: {{ touched }}</span>
      <button type="button" @click="field.focus()">Focus</button>
      <button type="button" @click="resetField">Reset</button>
    </span>

    <!-- Simple Input -->
    <span class="flex">
      <h4 class="title">Simple Input</h4>

      <EuiInput
        styleValue="width:25vw;"
        :nativeAttrs="{ placeHolder: 'simple input' }"
      />
    </span>

    <!-- Compact Input -->
    <span class="flex">
      <h4 class="title">Compact Input</h4>

      <EuiInput
        compact
        styleValue="width:25vw;"
        :nativeAttrs="{ placeHolder: 'simple input' }"
      />
    </span>


    <!-- Numeric Input -->
    <span class="flex">
      <h4 class="title">Simple numeric Input</h4>

      <EuiInput
        styleValue="width:25vw;"
        type="number"
        :nativeAttrs="{ placeHolder: 'simple input' }"
      />
    </span>


    <!-- Numeric Input with min/max -->
    <span class="flex">
      <h4 class="title">Numeric Input with min max (2,8)</h4>

      <EuiInput
        styleValue="width:25vw;"
        :min="2"
        :max="8"
        type="number"
        :nativeAttrs="{ placeHolder: 'simple input' }"
      />
    </span>


    <!-- Validation -->
    <span class="flex">
      <h4 class="title">
        Input with validation (maxlength:10)
      </h4>

      <EuiInput
        styleValue="width:25vw;"
        :validation="{ maxLength: 10 }"
        type="text"
      />
    </span>


    <!-- Success message -->
    <span class="flex">
      <h4 class="title">Success message</h4>

      <EuiInput
        styleValue="width:25vw;"
        type="text"
        value="Ready"
        :validation="successValidation"
        :alert="{
          message: 'There is a success!',
          type: 'success'
        }"
      />
    </span>


    <!-- Password -->
    <span class="flex">
      <h4 class="title">Password input</h4>

      <EuiInput
        styleValue="width:25vw;"
        :nativeAttrs="{ placeHolder: 'enter password' }"
        type="password"
      />
    </span>

  </div>
</template>