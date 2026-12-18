import { createHash } from 'node:crypto';
import { gzipSync, brotliCompressSync, constants } from 'node:zlib';

export function sizeOf(bytes) {
  return { raw: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length,
    sha256: createHash('sha256').update(bytes).digest('hex') };
}

export function summarizeSamples(samples) {
  if (!samples.length || samples.some(n => !Number.isFinite(n) || n < 0)) throw new Error('Expected nonempty finite nonnegative samples');
  const sorted = [...samples].sort((a,b) => a-b);
  const mid = Math.floor(sorted.length / 2);
  return { count: sorted.length, min: sorted[0], median: sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2,
    p95: sorted[Math.ceil(sorted.length*.95)-1], max: sorted.at(-1), samples: [...samples] };
}

export function benchmarkOptions(args) {
  const options = { runs: 10, warmups: 2, label: 'unverified-existing-artifacts' };
  for (let i=0;i<args.length;i++) {
    const arg=args[i], value=args[++i];
    if (arg==='--label' && value?.trim() && !value.startsWith('--')) options.label=value;
    else if (['--runs','--warmups'].includes(arg) && /^\d+$/.test(value??'') && Number(value)<=100 && Number(value)>=(arg==='--runs'?1:0)) options[arg.slice(2)]=Number(value);
    else throw new Error(`Invalid argument: ${arg}. Use --runs 1..100, --warmups 0..100, --label TEXT.`);
  }
  return options;
}
