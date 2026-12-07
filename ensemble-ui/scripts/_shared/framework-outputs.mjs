import { statSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep } from 'node:path';

// Distinguish wrapper source generation from compilation. A partial core +
// framework dev build legitimately leaves other framework distributions absent.
const stages = {
  core: ['.', './loader', './styles.css', './metadata/manifest.json', './theme'],
  react: ['./react', './react/forms'],
  vue: ['./vue', './vue/forms'],
  angular: ['./angular', './angular/forms'],
};

export function inspectFrameworkOutputs(root, pkg) {
  const groups = {};
  for (const [stage, entries] of Object.entries(stages)) {
    const missing = [], present = new Set(), expected = new Set();
    for (const entry of entries) {
      const conditions = pkg.exports?.[entry];
      if (!conditions) { missing.push({ entry, condition: null, target: null, reason: 'missing export' }); continue; }
      for (const [condition, target] of typeof conditions === 'string' ? [['default', conditions]] : Object.entries(conditions)) {
        if (typeof target !== 'string' || !target.startsWith('./') || target.includes('\\')) {
          missing.push({ entry, condition, target, reason: 'invalid target' }); continue;
        }
        const absolute = resolve(root, target), local = relative(root, absolute);
        if (!local || local === '..' || local.startsWith(`..${sep}`) || isAbsolute(local)) {
          missing.push({ entry, condition, target, reason: 'invalid target' }); continue;
        }
        expected.add(target);
        let file = false;
        try { file = statSync(absolute).isFile(); } catch { /* missing/inaccessible */ }
        if (file) present.add(target);
        else missing.push({ entry, condition, target, reason: 'missing file' });
      }
    }
    groups[stage] = { passed: missing.length === 0, expectedFiles: expected.size, presentFiles: present.size, missing };
  }
  const missingStages = Object.keys(groups).filter(stage => !groups[stage].passed);
  return {
    complete: missingStages.length === 0, groups, missingStages,
    // Never suggest a new core build alone: it clears all framework outputs.
    recoveryCommands: missingStages.includes('core') ? ['npm run build'] : missingStages.map(stage => `npm run build:${stage}`),
    note: 'Explicit entrypoint presence only, not freshness or successful compilation. exportTargets also checks wildcard and legacy fields. Invalid export configuration requires review. For release validation run npm run build followed by npm run pack:check. Core builds remove all prior framework output directories.',
  };
}
