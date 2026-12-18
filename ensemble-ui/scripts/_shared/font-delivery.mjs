import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { yekanFile } from './font-exclusion.mjs';

// The collection remains on disk for compiler workflows. Only its duplicate
// WOFF2 copies are excluded from npm publication, never the canonical assets.
export async function verifyFontDelivery(root, packed) {
  const source = join(root, 'src/fonts');
  const canonical = 'dist/ensemble-ui/fonts';
  const collection = 'dist/collection/fonts';
  const fonts = (await readdir(source, { withFileTypes: true }))
    .filter(entry => entry.isFile() && entry.name.endsWith('.woff2') && entry.name !== yekanFile);
  assert.ok(fonts.length, 'No source WOFF2 fonts found');
  const sourceNames = new Set(fonts.map(entry => entry.name));
  for (const { name } of fonts) {
    const path = `${canonical}/${name}`;
    assert.ok(packed.has(path), `Missing canonical font: ${path}`);
    assert.ok((await readFile(join(root, path))).equals(await readFile(join(source, name))), `Canonical font differs from source: ${path}`);
  }
  const copies = await readdir(join(root, collection), { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  let duplicateBytes = 0;
  for (const entry of copies.filter(entry => entry.name.endsWith('.woff2'))) {
    const path = `${collection}/${entry.name}`;
    assert.ok(entry.isFile() && sourceNames.has(entry.name), `Unrecognized collection font: ${path}`);
    assert.ok(!packed.has(path), `Redundant collection font in npm package: ${path}`);
    const bytes = await readFile(join(root, path));
    assert.ok(bytes.equals(await readFile(join(root, canonical, entry.name))), `Collection font differs from canonical copy: ${path}`);
    duplicateBytes += bytes.length;
  }
  // Fail conservatively if any collection text output starts referring to these
  // assets. This is a static safeguard, not a proof of all consumer behavior.
  for (const path of packed) {
    if (!path.startsWith('dist/collection/') || !/\.(?:[cm]?js|css|scss|json|html|ts)$/i.test(path)) continue;
    const text = await readFile(join(root, path), 'utf8');
    for (const name of sourceNames) {
      assert.ok(!text.includes(name) && !text.includes(encodeURIComponent(name)), `Collection output references font ${name}: ${path}`);
    }
  }
  return { canonicalCount: fonts.length, duplicateCount: copies.filter(entry => entry.name.endsWith('.woff2')).length, duplicateBytes };
}
