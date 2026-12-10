// Exact direct dependency versions, not claims about every supported peer.
export const profileIds = Object.freeze(['locked', 'compatibility']);
export const peerNames = Object.freeze(['@angular/core', '@angular/common', '@angular/compiler', '@angular/forms', '@angular/platform-browser', 'rxjs', 'react', 'react-dom', 'vue', '@types/react', '@types/react-dom']);
const angular = peerNames.filter(n => n.startsWith('@angular/'));
export function consumerDependencies(lock, profile) {
  if (!profileIds.includes(profile)) throw Error('Unknown consumer profile');
  const deps = Object.fromEntries(peerNames.map(name => [name, lock.packages?.[`node_modules/${name}`]?.version]));
  if (profile === 'compatibility') Object.assign(deps, Object.fromEntries(angular.map(n => [n, '20.0.0'])), { react: '18.3.1', 'react-dom': '18.3.1', vue: '3.4.38', '@types/react': '18.3.12', '@types/react-dom': '18.3.1' });
  Object.assign(deps, { 'react-hook-form': '7.54.2', 'vee-validate': '4.14.7', 'vue-router': '4.5.1', vite: '8.2.0', typescript: lock.packages?.['node_modules/typescript']?.version });
  if (profile === 'compatibility') {
    deps['@stencil/vue-output-target'] =
      lock.packages?.['node_modules/@stencil/vue-output-target']?.version;
  }
  for (const [name, version] of Object.entries(deps)) if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw Error(`Missing exact dependency: ${name}`);
  return deps;
}
export const consumerScenes = Object.freeze([
  { id: 'angular-raw', hydration: false }, { id: 'angular-wrapper', hydration: false },
  { id: 'react-rhf-hydration', hydration: true }, { id: 'vue-vee-hydration', hydration: true },
].map(scene => ({ ...scene, checks: [...(scene.hydration ? ['server-host-retained'] : []), 'initial-model', 'trusted-edit', 'touched', 'external-model', 'disabled', 'reset', 'unmount'] })));
export function parseConsumerArgs(args) {
  const online = args.includes('--online'); const selected = args.filter(a => a !== '--online');
  if (args.filter(a => a === '--online').length > 1 || selected.length > 1) throw Error('Usage: npm run test:framework:matrix -- [--profile=locked|compatibility] [--online]');
  const profile = selected[0]?.startsWith('--profile=') ? selected[0].slice(10) : null;
  if (selected.length && !profileIds.includes(profile)) throw Error('Invalid consumer profile');
  return { online, profiles: profile ? [profile] : [...profileIds] };
}
