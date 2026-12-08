import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { documentationGuidePath, renderDocumentationGuide } from './metadata/documentation-reference.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const manifest=JSON.parse(readFileSync(join(root,'dist/metadata/manifest.json'),'utf8'));
if(!manifest.packageVersion||!manifest.typeCatalog||!manifest.interactive) throw Error('Run npm run metadata first.');
writeFileSync(join(root,documentationGuidePath),renderDocumentationGuide(manifest));
console.log(`Generated ${documentationGuidePath}.`);
