<script setup lang="ts">

import { EuiInput } from 'ensemble-ui/vue';

const successValidation = {
  custom: (value: string): boolean | string => value.trim().length > 0 || 'Enter a value.'
}
</script>

<template>
  <div class="doc">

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