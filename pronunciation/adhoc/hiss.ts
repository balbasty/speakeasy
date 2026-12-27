import { readFileSync, readdirSync } from 'node:fs';
import { hiss } from 'REPO/src/app/check/sound.ts';
import { trim } from 'REPO/src/audio.ts';
import { change, readWav } from 'REPO/scripts/sounds/sound.ts';
const D='SCRATCH/sounds/wav3', out: Record<string, number[]> = {};
for (const v of readdirSync(D)) for (const f of (readdirSync(D+'/'+v,{recursive:true}) as string[]).filter(f=>f.endsWith('.wav')).filter((_,i)=>i%12===0)) {
  const a = readWav(readFileSync(`${D}/${v}/${f}`));
  for (const k of ['clean','echo','noise','phone'] as const) { const x = trim(k==='clean'?a:change(a,k,f))!; (out[`${k}`] ??= []).push(hiss(x)); (out[`${v} ${k}`] ??= []).push(hiss(x)); }
}
for (const [k,x] of Object.entries(out)) { x.sort((a,b)=>a-b); console.log(k.padEnd(28), x.length, 'min', x[0]!.toFixed(1), 'mid', x[x.length>>1]!.toFixed(1), 'max', x.at(-1)!.toFixed(1)); }
const t=Date.now(); hiss(new Float32Array(64000).map(()=>Math.random())); console.log(Date.now()-t,'ms for 4 s');
