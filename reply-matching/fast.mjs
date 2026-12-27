/* precomputes unit-example similarities once per model, then tries settings quickly */
import {readTurns,DEV,HELD,sentences} from './lib.mjs';import {load,classes,ex,lex,isOk} from './score.mjs';
const cos=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s;};
const base={bge:.5,minilm:0,multiqa:0,para:0,e5:.7,gte:.7,arctic:.5};
export function prep(k,turns,loo){const E=k==='none'?null:load(k),b=base[k]||0,sc=1-b;
 return turns.map(x=>{const s=sentences(x.text),q=s.map(y=>y.includes('?'));const us=[...s.map((y,i)=>[y,q[i]?'q':'s']),[x.text,'w']];
  const m={};for(const c of classes)m[c]=ex[x.task][c].filter(e=>!loo||e!==x.text).map(e=>us.map(([u])=>[E?(cos(E[u],E[e])-b)/sc:0,lex(x.task,u,e)]));
  return{x,kinds:us.map(u=>u[1]),any:q.some(Boolean),last:q.lastIndexOf(true),m};});}
export function run(P,o){const rs=P.map(({x,kinds,any,last,m})=>{
  const w=kinds.map((t,i)=>o.unit==='whole'?(t==='w'?1:-1):o.unit==='lastq'?((last<0?t==='w':i===last)?1:-1):t==='w'?(kinds.length===2?1:o.whole):any&&t==='s'?o.stmt:1);
  const sc={};let best=-9;for(const c of classes){const sims=m[c].map(u=>{let y=-9;u.forEach(([a,l],i)=>{if(w[i]>0)y=Math.max(y,w[i]*((1-o.lex)*a+o.lex*l));});return y;}).sort((a,b)=>b-a);const n=Math.min(o.top,sims.length);let s=0;for(let i=0;i<n;i++)s+=sims[i];sc[c]=s/n+(c==='q'||c==='c'?o.gen:0);best=Math.max(best,sc[c]);}
  let z=0;const p={};for(const c of classes)z+=p[c]=Math.exp((sc[c]-best)/o.T);for(const c of classes)p[c]/=z;
  const r=classes.slice(0,6).map(c=>[c,p[c]]).concat([[p.q>=p.c?'q':'c',p.q+p.c]]).sort((a,b)=>b[1]-a[1]);
  return{x,r,best,conf:r[0][1],ok:isOk(x.ok,r[0][0]),top3:r.slice(0,3).some(([k])=>isOk(x.ok,k))};});
 return rs;}
export function stats(rs,limit=.05){rs=[...rs].sort((a,b)=>b.conf-a.conf);const n=rs.length;let wrong=0,right=0,best=0,at=1,area=0;rs.forEach((r,i)=>{r.ok?right++:wrong++;if(r.ok)area+=1-wrong/(i+1);if(wrong/n<=limit&&right>best){best=right;at=r.conf;}});return{top1:right/n,top3:rs.filter(r=>r.top3).length/n,auto:best/n,at,area:area/n};}
export const noR=ts=>ts.filter(x=>!x.ok.includes('r'));
export const looTurns=Object.entries(ex).flatMap(([task,o])=>classes.flatMap(c=>o[c].map(text=>({task,text,ok:[c]}))));
export const dev=noR(readTurns(DEV)),held=()=>noR(readTurns(HELD));
export const pc=x=>(100*x).toFixed(0).padStart(3);
export const show=s=>`top1 ${pc(s.top1)} top3 ${pc(s.top3)} auto@5% ${pc(s.auto)} (p>=${s.at.toFixed(2)}) area ${s.area.toFixed(3)}`;
