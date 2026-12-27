import { readFileSync, writeFileSync } from 'node:fs';
const R='/home/user/speakeasy-single/'; const { swapsOf }=await import(R+'src/app/general/swaps.ts') as any; const g=JSON.parse(readFileSync(R+'content/general.json','utf8'));
writeFileSync('swaps.json',JSON.stringify(Object.fromEntries(Object.keys(g.words).map(w=>[w,swapsOf(g,w).map((s:any)=>[s.swap,s.at])]))));
