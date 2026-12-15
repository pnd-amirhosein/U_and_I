import {createHash} from 'node:crypto';
import {lstatSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

export const hubotFile = 'HubotSans[slnt,wdth,wght].woff2';
export const hubotDigest = '6fde78d84ace752ab0b71969ac2ce66021934cf18c2d435b692ce23b5f726ed5';
export const yekanFile = 'YekanBakhNoEn-VF.woff2';
export const excludedDigest = 'bdd4a5f0782eebc0d2362ba3b3bf9c1f752937b5705f11fd999a421a5080f102';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const knownFont = path => path === `dist/ensemble-ui/fonts/${hubotFile}` || path === `dist/collection/fonts/${hubotFile}`;
const fontExtension = /\.(?:woff2?|ttf|otf|eot|ttc)$/i;
const rawFont = bytes => bytes.length >= 4 && (['wOF2','wOFF','OTTO','ttcf'].includes(bytes.toString('ascii',0,4)) || bytes.readUInt32BE(0) === 0x00010000);
// Reject unexpected standalone fonts, known excluded bytes even under another
// filename, and embedded font data or proprietary runtime loading declarations.
// This is an ordinary distribution guard, not a proof against obfuscation/DRM bypass.
export function inspectFontBytes(path, bytes, {packed = false} = {}) {
  const issues = [];
  if (sha(bytes) === excludedDigest) issues.push(`Excluded proprietary font bytes: ${path}`);
  // Check an exact historical WOFF2 payload appended to or embedded in a file.
  for (let offset=bytes.indexOf('wOF2',1); offset>=0; offset=bytes.indexOf('wOF2',offset+4)) {
    if (offset+124644<=bytes.length && sha(bytes.subarray(offset,offset+124644))===excludedDigest) {
      issues.push(`Embedded excluded proprietary font bytes: ${path}`);break;
    }
  }
  if (fontExtension.test(path) || rawFont(bytes)) {
    if (!knownFont(path) || (packed && path.startsWith('dist/collection/'))) issues.push(`Unapproved font payload: ${path}`);
    else if (sha(bytes) !== hubotDigest) issues.push(`Reviewed Hubot font bytes differ: ${path}`);
    return issues;
  }
  const text = bytes.toString('utf8');
  if (/This set of fonts are used in this project under the license\s*:/i.test(text)) issues.push(`Private font license notice leaked: ${path}`);
  // Data URLs and raw base64 font headers are not supported in distributed assets.
  if (/data:(?:font\/|application\/(?:font|x-font|vnd\.ms-fontobject))/i.test(text) || /(?:d09GM[g-j]|d09GR[g-j]|T1RUT[w-z])(?:[A-Za-z0-9+/]{40,})/.test(text)) issues.push(`Embedded font data is not allowed: ${path}`);
  // Documentation may teach the consumer-side @font-face declaration. Runtime
  // assets and source maps must not contain a proprietary URL or owned face.
  if (!/\.md$/i.test(path)) {
    const css = text.replace(/\\(["'])/g,'$1');
    if (/yekan[\w%.,_ -]*\.(?:woff2?|ttf|otf|eot|ttc)/i.test(css) || /@font-face\s*\{[^}]*font-family\s*:\s*["']?Yekan\s+Bakh/i.test(css)) issues.push(`Proprietary font loading reference: ${path}`);
  }
  return issues;
}
export function inspectCompiledFonts(root) {
  const issues=[];
  function walk(path) {
    const absolute=join(root,path), entry=lstatSync(absolute,{throwIfNoEntry:false});
    if (!entry) return;
    if (entry.isSymbolicLink()) {issues.push(`Linked compiled font/output path: ${path}`);return;}
    if (entry.isDirectory()) for (const name of readdirSync(absolute)) walk(`${path}/${name}`);
    else if (entry.isFile()) issues.push(...inspectFontBytes(path,readFileSync(absolute)));
  }
  for (const path of ['dist','dist-angular','dist-react','dist-vue','loader']) walk(path);
  return issues;
}

// These files are local development assets, never release-workspace inputs.
export function isLocalDevelopmentFontPath(path) {
  return path === `ensemble-ui/src/fonts/${yekanFile}` || path === 'ensemble-ui/src/yekan-bakh.dev.css' || /^(ensemble-angular|ensemble-angular-web|ensemble-react|ensemble-vue)\/public\/eui-dev-fonts(?:\/|$)/.test(path);
}
