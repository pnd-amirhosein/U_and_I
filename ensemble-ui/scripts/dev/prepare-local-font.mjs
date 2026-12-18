// Explicitly opt in to a local-only showcase font. Never invoked by build/pack.
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { yekanFile, excludedDigest } from '../_shared/font-exclusion.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const apps = ['ensemble-angular','ensemble-angular-web','ensemble-react','ensemble-vue'];
const regular = path => lstatSync(path).isFile() && !lstatSync(path).isSymbolicLink();
function directory(path) { assert.ok(lstatSync(path).isDirectory() && !lstatSync(path).isSymbolicLink(), `Expected local directory: ${path}`); }
export function prepareLocalFont(producer) {
  const font = join(producer,'src/fonts',yekanFile), stylesheet = join(producer,'src/yekan-bakh.dev.css');
  assert.ok(regular(font) && regular(stylesheet), 'Expected original font and your vendor-noticed src/yekan-bakh.dev.css');
  const bytes = readFileSync(font), css = readFileSync(stylesheet);
  assert.equal(sha(bytes), excludedDigest, 'Development font differs from the inventoried version');
  assert.match(css.toString('utf8'), /This set of fonts are used in this project under the license:\s*\S+/i, 'Add your actual vendor license notice');
  assert.match(css.toString('utf8'), /url\(["']?\.\/fonts\/YekanBakhNoEn-VF\.woff2["']?\)/, 'Use the relative ./fonts/ URL');
  const targets = apps.filter(app => existsSync(join(producer,'..',app))).map(app => join(producer,'..',app,'public'));
  // Validate all destinations before copying. Do not follow links or overwrite existing differing bytes.
  const plans = targets.map(publicDir => {
    directory(resolve(publicDir,'..')); directory(publicDir);
    const dir = join(publicDir,'eui-dev-fonts'), fonts = join(dir,'fonts');
    for (const p of [dir,fonts]) if(lstatSync(p,{throwIfNoEntry:false})) directory(p);
    const entries = [[join(dir,'font.css'),css],[join(fonts,yekanFile),bytes]];
    for(const [p,data] of entries) if(lstatSync(p,{throwIfNoEntry:false})) assert.ok(regular(p)&&readFileSync(p).equals(data), `Existing different local font asset: ${p}`);
    return {dir,fonts,entries};
  });
  for(const plan of plans){
    mkdirSync(plan.fonts,{recursive:true});
    for(const [p,data] of plan.entries) if(!existsSync(p)) writeFileSync(p,data,{flag:'wx'});
  }
  return plans.map(p=>p.dir);
}
if(process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1])===realpathSync(fileURLToPath(import.meta.url))){
  try { assert.equal(process.argv.length,2,'Usage: node scripts/dev/prepare-local-font.mjs'); prepareLocalFont(root); console.log('Private local showcase assets prepared. Open a loopback showcase URL with ?euiDevFont=1. Do not deploy these local showcase assets.'); }
  catch(error){console.error(error.message);process.exitCode=1;}
}
