<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { EuiButton, EuiProgressbar } from '@ilecy/ensemble-ui/vue'
import {
  createThemePlayground, defaultToken, initialState, overrideValue,
  schemeOptions, themePresets, tokenHint, tokenOptions, readBrandForm, readTypographyForm,
} from './theme-playground'

let playground: ReturnType<typeof createThemePlayground> | undefined
const state = shallowRef(initialState)
const token = ref<string>(defaultToken)
const draft = ref('')
const entries = computed(() => Object.entries(state.value.overrides))

onMounted(() => {
  playground = createThemePlayground(document.documentElement)
  state.value = playground.getState()
})
onUnmounted(() => { playground?.dispose(); playground = undefined })

function update(next: typeof initialState | undefined) {
  if (!next) return
  state.value = next
  if (!next.error) draft.value = overrideValue(next, token.value)
}
function changeToken() { draft.value = overrideValue(state.value, token.value) }
function selectScheme(mode: typeof schemeOptions[number]['value']) { update(playground?.selectScheme(mode)) }
function selectPreset(name: string) { update(playground?.selectPreset(name)) }
function applyBrand(event: Event) { update(playground?.applyBrand(readBrandForm(event.currentTarget as HTMLFormElement))) }
function applyTypography(event: Event) { update(playground?.applyTypography(readTypographyForm(event.currentTarget as HTMLFormElement))) }
function resetTypography() { update(playground?.resetTypography()) }
function applyOverride() { update(playground?.setOverride(token.value, draft.value)) }
function removeOverride(name: string) { update(playground?.remove(name)) }
function reset() { update(playground?.reset()) }
</script>

<template>
  <aside class="theme-playground" aria-labelledby="theme-playground-title">
    <details class="playground-disclosure">
      <summary class="playground-summary">
        <span class="playground-summary-text">
          <span class="playground-kicker">Runtime themes</span>
          <span id="theme-playground-title" class="playground-title">Theme playground</span>
        </span>
      </summary>
      <div class="playground-body">
        <p class="playground-note">Changes apply to the entire showcase and remain active when you navigate.</p>
        <div class="playground-group">
          <span class="playground-heading">Appearance</span>
          <div class="playground-schemes" role="group" aria-label="Color scheme">
            <button class="playground-control" v-for="scheme in schemeOptions" :key="scheme.value" type="button"
              :aria-pressed="state.scheme === scheme.value" @click="selectScheme(scheme.value)">{{ scheme.label }}</button>
          </div>
          <p class="playground-note">System follows your OS preference. Switching appearance keeps all token overrides.</p>
        </div>
        <div class="playground-group">
          <span class="playground-heading">Presets</span>
          <div class="playground-presets">
            <button class="playground-control" v-for="preset in themePresets" :key="preset.name" type="button"
              :aria-pressed="state.preset === preset.name" @click="selectPreset(preset.name)">{{ preset.name }}</button>
          </div>
          <p class="playground-note">Selecting a preset replaces the current overrides.</p>
        </div>
        <form class="playground-group" @submit.prevent="applyBrand">
          <span class="playground-heading">Custom branding</span>
          <div class="playground-brand-colors">
            <label for="playground-primary">Primary</label>
            <input class="playground-control" type="color" id="playground-primary" name="primary" value="#0066ff" />
            <label for="playground-secondary">Secondary</label>
            <input class="playground-control" type="color" id="playground-secondary" name="secondary" value="#5fbe71" />
          </div>
          <label class="playground-brand-link"><input type="checkbox" name="linkInfo" /> Link Info to Primary</label>
          <label class="playground-brand-link"><input type="checkbox" name="linkSuccess" /> Link Success to Secondary</label>
          <button type="submit" class="playground-control playground-apply">Generate &amp; apply brand</button>
          <p class="playground-note">Replaces token overrides, keeps appearance. Status colors stay independent unless linked. Edit generated shades below; contrast feedback appears in the status message.</p>
        </form>
        <form class="playground-group" @submit.prevent="applyTypography">
          <span class="playground-heading">Typography</span>
          <div class="playground-fields">
            <label for="playground-font-family">Font family stack</label>
            <input class="playground-control" id="playground-font-family" name="fontFamily" placeholder="system-ui, sans-serif (blank = default)" />
            <label for="playground-font-scale">Size scale (%)</label>
            <input class="playground-control" id="playground-font-scale" name="scale" type="number" min="75" max="150" step="5" value="100" required />
            <label for="playground-font-weight">Weight offset</label>
            <input class="playground-control" id="playground-font-weight" name="weightOffset" type="number" min="-200" max="200" step="100" value="0" required />
          </div>
          <div class="playground-actions">
            <button type="submit" class="playground-control playground-apply">Apply typography</button>
            <button type="button" class="playground-control" @click="resetTypography">Reset typography</button>
          </div>
          <p class="playground-note">Uses the existing font scale. Other color and radius overrides remain active.</p>
        </form>
        <form class="playground-group" @submit.prevent="applyOverride">
          <span class="playground-heading">Token override</span>
          <div class="playground-fields">
            <label for="playground-token">Token</label>
            <select class="playground-control" id="playground-token" v-model="token" @change="changeToken">
              <option v-for="option in tokenOptions" :key="option.name" :value="option.name">{{ option.layer }} · {{ option.name }}</option>
            </select>
            <label for="playground-value">CSS value</label>
            <input class="playground-control" id="playground-value" v-model="draft" :placeholder="tokenHint(token)" />
          </div>
          <div class="playground-actions">
            <button type="submit" class="playground-control playground-apply">Apply override</button>
            <button class="playground-control" type="button" @click="reset">Reset all</button>
          </div>
          <p class="playground-note">Blank removes the token override. Component → semantic → primitive.</p>
          <p class="playground-status" :class="{ 'is-error': state.error }" role="status">{{ state.message }}</p>
        </form>
        <div class="playground-group">
          <span class="playground-heading">Applied overrides ({{ entries.length }})</span>
          <ul v-if="entries.length" class="playground-overrides">
            <li v-for="[name, value] in entries" :key="name">
              <div><code>{{ name }}</code><code>{{ value }}</code></div>
              <button class="playground-control" type="button" :aria-label="`Remove ${name}`" @click="removeOverride(name)">Remove</button>
            </li>
          </ul>
          <p v-else class="playground-note">No overrides. Library defaults are in use.</p>
        </div>
        <div class="playground-preview">
          <span class="playground-heading">Live EUI preview</span>
          <div class="playground-type-preview">
            <span class="playground-type-title">Design system</span>
            <span>Typography and visual identity</span>
            <span lang="fa" dir="rtl">تایپوگرافی و طراحی رابط کاربری</span>
          </div>
          <EuiButton variant="primary" size="md">Primary action</EuiButton>
          <EuiProgressbar size="md" :value="0.65" styleValue="width:100%;" />
          <p class="playground-note">Appearance and token overrides are independent.</p>
        </div>
      </div>
    </details>
  </aside>
</template>

<style src="./theme-playground.css"></style>
