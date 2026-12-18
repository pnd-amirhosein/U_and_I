import {
  existsSync,
  lstatSync,
  readFileSync,
  rmSync,
  mkdirSync,
  symlinkSync
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { log, runMain } from '../_shared/logger.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const UI_ROOT = resolve(SCRIPT_DIR, '../..');
const REACT_ROOT = resolve(UI_ROOT, '..', 'ensemble-react');
const REACT_NODE_MODULES = join(REACT_ROOT, 'node_modules');
const INSTALLED_UI = join(REACT_NODE_MODULES, '@ilecy/ensemble-ui');
const REACT_ENTRY = join(UI_ROOT, 'dist-react', 'components.js');
const REACT_FORMS_ENTRY = join(UI_ROOT, 'dist-react', 'forms', 'react', 'index.js');

function assertEnvironment() {
  if (!existsSync(REACT_NODE_MODULES)) {
    throw new Error(
      'ensemble-react/node_modules does not exist. Run npm install once inside ensemble-react.'
    );
  }

  if (!existsSync(REACT_ENTRY) || !existsSync(REACT_FORMS_ENTRY)) {
    throw new Error(
      'React wrapper or Forms output does not exist. Run npm run build:react before linking.'
    );
  }
}

function createLiveLink() {
  mkdirSync(dirname(INSTALLED_UI), { recursive: true });
  rmSync(INSTALLED_UI, { recursive: true, force: true });
  symlinkSync(
    UI_ROOT,
    INSTALLED_UI,
    process.platform === 'win32' ? 'junction' : 'dir'
  );

  if (!lstatSync(INSTALLED_UI).isSymbolicLink()) {
    throw new Error('Failed to create the live Ensemble UI link.');
  }
}

function verifyLink() {
  const pkg = JSON.parse(
    readFileSync(join(INSTALLED_UI, 'package.json'), 'utf8')
  );

  const reactExport = pkg.exports?.['./react']?.import;
  if (reactExport !== './dist-react/components.js') {
    throw new Error(`Unexpected @ilecy/ensemble-ui/react export: ${String(reactExport)}`);
  }

  if (pkg.exports?.['./react/forms']?.import !== './dist-react/forms/react/index.js' ||
      !existsSync(join(INSTALLED_UI, 'dist-react/forms/react/index.js'))) {
    throw new Error('React Forms export is not visible through the live link.');
  }
  if (!existsSync(join(INSTALLED_UI, 'dist-react', 'components.js'))) {
    throw new Error(
      'The live package is linked, but dist-react/components.js is not visible through it.'
    );
  }
}

await runMain('React development package link', async () => {
  log.title('Ensemble UI · React Live Link');

  if (!existsSync(REACT_ROOT)) { log.warn('Skipped: ensemble-react is not checked out.'); return; }

  log.step('Validating React demo and wrapper output');
  assertEnvironment();

  log.step('Replacing installed package with a live filesystem link');
  createLiveLink();

  log.step('Verifying package exports through the live link');
  verifyLink();

  log.done(
    `${relative(REACT_ROOT, INSTALLED_UI)} → ${UI_ROOT}`
  );
});
