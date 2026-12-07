import { createApp } from 'vue';
import Fixture from './vue-contracts.vue';
// Only the diagnostic page invokes this function.
Object.assign(window, { runEuiVueContracts: async () => {
    const app = createApp(Fixture);
    const instance = app.mount('#root');
    try { return await instance.run(() => app.unmount()); }
    catch (error) { return { passed: false, checks: [], stage: 'mount', error: String(error) }; }
} });
