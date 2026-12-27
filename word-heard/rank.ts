import { readFileSync } from 'node:fs';
const S='SCRATCH/';
export const V:Record<string,number>=JSON.parse(readFileSync(S+'trial/models/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json','utf8')); export const N=Object.keys(V).length; export const names=Object.fromEntries(Object.entries(V).map(([a,b])=>[b,a]));
export const read=(f:string)=>{const b=readFileSync(f),x=new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));return{count:x[0]!,size:N,data:Float32Array.from(x.subarray(1),v=>v/1000)}};
export const add=(a:number,b:number)=>a===-Infinity?b:b===-Infinity?a:Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
export interface Node{ sym:number; kids:Map<number,Node>; words:number[] }
export const trie=(lists:string[][]):Node=>{const root:Node={sym:-1,kids:new Map(),words:[]};lists.forEach((ways,i)=>{for(const w of ways){let n=root;for(const s of w.split(' ')){const id=V[s];if(id===undefined)throw new Error('no '+s+' in '+w);let k=n.kids.get(id);if(!k)n.kids.set(id,k={sym:id,kids:new Map(),words:[]});n=k;}if(!n.words.includes(i))n.words.push(i);}});return root;};
export function scoreAll(fr:any,root:Node,n:number):Float64Array{const T=fr.count,D=fr.data,Z=fr.size,out=new Float64Array(n).fill(-1e9);
  const rb=new Float64Array(T),rn=new Float64Array(T).fill(-Infinity);let s=0;for(let t=0;t<T;t++){s+=D[t*Z]!;rb[t]=s;}
  const walk=(node:Node,pb:Float64Array,pn:Float64Array,first:boolean)=>{for(const k of node.kids.values()){const b=new Float64Array(T),q=new Float64Array(T);let lb=-Infinity,ln=-Infinity;const same=k.sym===node.sym;
      for(let t=0;t<T;t++){const e=D[t*Z+k.sym]!,z=D[t*Z]!;const from=t===0?(first?0:-Infinity):same?pb[t-1]!:add(pb[t-1]!,pn[t-1]!);const nn=add(ln,from)+e,nb=add(lb,ln)+z;q[t]=ln=nn;b[t]=lb=nb;}
      const tot=add(lb,ln);for(const w of k.words)if(tot>out[w]!)out[w]=tot;walk(k,b,q,false);}};
  walk(root,rb,rn,true);return out;}
export const free=(fr:any)=>{const out:number[]=[];let last=0;for(let t=0;t<fr.count;t++){let b=0;for(let k=1;k<N;k++)if(fr.data[t*N+k]>fr.data[t*N+b])b=k;if(b!==last&&b)out.push(b);last=b;}return out;};
export const textOf=(ids:number[])=>ids.map(i=>names[i]).join(' ');
