import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inventory, compareContracts, countContracts } from '../_shared/api-contracts.mjs';
import { log, runMain } from '../_shared/logger.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
await runMain('API compatibility verification', async () => {
  const current = inventory(root);
  if (process.argv.includes('--snapshot')) {
    // Candidate only. Never overwrite the approved baseline automatically.
    console.log(JSON.stringify(current, null, 2));
    return;
  }
  const baseline = JSON.parse(readFileSync(new URL('./api-baseline.json', import.meta.url), 'utf8'));
  const issues = compareContracts(baseline, current);
  if (issues.length) throw new Error(`Public contract review required:\n${issues.join('\n')}`);
  const counts = countContracts(current);
  log.success(`${counts.components} tags, ${counts.Prop} props, ${counts.Event} events, ${counts.Method} methods: baseline retained.`);
});
