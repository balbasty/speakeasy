import {dev,looTurns,stats,show} from './fast.mjs';import {load,classes,ex,isOk} from './score.mjs';import {sentences} from './lib.mjs';
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s;};
const inv=A=>{const n=A.length,M=A.map((r,i)=>[...r,...r.map((_,j)=>+(i===j))]);for(let i=0;i<n;i++){let p=i;for(let j=i;j<n;j++)if(Math.abs(M[j][i])>Math.abs(M[p][i]))p=j;[M[i],M[p]]=[M[p],M[i]];const d=M[i][i];for(let k=0;k<2*n;k++)M[i][k]/=d;for(let j=0;j<n;j++)if(j!==i){const f=M[j][i];if(f)for(let k=0;k<2*n;k++)M[j][k]-=f*M[i][k];}}return M.map(r=>r.slice(n));};
for(const k of process.argv[2].split(','))for(const lam of [.1,.3,1])for(const shrink of [1]){const E=load(k);const model={};
 for(const t in ex){const xs=classes.flatMap(c=>ex[t][c].map(e=>[e,c]));const mu=E[xs[0][0]].map((_,i)=>xs.reduce((s,[e])=>s+E[e][i],0)/xs.length*shrink);const cen=v=>{const w=v.map((a,i)=>a-mu[i]),l=Math.hypot(...w);return w.map(a=>a/l);};
  const X=xs.map(([e])=>cen(E[e])),K=X.map((a,i)=>X.map((b,j)=>dot(a,b)+(i===j?lam:0)+1)),Ki=inv(K),n=Object.fromEntries(classes.map(c=>[c,ex[t][c].length]));
  const Y=classes.map(c=>xs.map(([,d])=>d===c?1:-0));const al=Y.map(y=>Ki.map(r=>dot(r,y)));model[t]={xs,X,cen,al,Ki,Y,E};}
 const fin=(x,s,T)=>{let z=0;const b=Math.max(...s),p={};classes.forEach((c,i)=>z+=p[c]=Math.exp((s[i]-b)/T));for(const c of classes)p[c]/=z;const r=classes.slice(0,6).map(c=>[c,p[c]]).concat([[p.q>=p.c?'q':'c',p.q+p.c]]).sort((a,b)=>b[1]-a[1]);return{x,r,conf:r[0][1],ok:isOk(x.ok,r[0][0]),top3:r.slice(0,3).some(([k])=>isOk(x.ok,k))};};
 for(const T of [.1,.2]){
 const L=looTurns.map(x=>{const m=model[x.task],i=m.xs.findIndex(([e])=>e===x.text);return fin(x,m.al.map((a,c)=>m.Y[c][i]-a[i]/m.Ki[i][i]),T);});
 const D=dev.map(x=>{const m=model[x.task],s=sentences(x.text),any=s.some(y=>y.includes('?'));const us=[[x.text,.95],...s.map(y=>[y,any&&!y.includes('?')?.8:1])];const S=us.map(([u,w])=>{const v=m.cen(E[u]);const kx=m.X.map(a=>dot(a,v)+1);return m.al.map(a=>w*dot(a,kx));});return fin(x,classes.map((_,c)=>Math.max(...S.map(r=>r[c]))),T);});
 console.log(k,lam,T,'DEV',show(stats(D)),'| LOO',show(stats(L)));}}
