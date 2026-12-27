import {readFileSync} from 'fs';import {exam,readEx,sentences} from './lib.mjs';
export const ex=readEx();export const tasks=Object.fromEntries(exam.interactive.tasks.map(t=>[t.id,t]));
export const classes=['0','1','2','3','4','5','q','c'];
for(const t of exam.interactive.tasks)ex[t.id].reply=t.replies.map(r=>`${r.about}. ${r.line.text}`);
const cos=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s;};
export const load=k=>JSON.parse(readFileSync(`emb-${k}.json`));
export const REPEAT=/\b(repeat|say (that|it|this) again|pardon|didn'?t (understand|hear|catch)( (everything|you|that|it))?)\b/i;
const STOP=new Set('a an the to of in on at for and or but so is are was were be been it its i you he she they we him her his them your my their this that there do does did have has had with as if not no yes oh well um uh would could should can will about what how when where who why which'.split(' '));
const stem=w=>w.replace(/'s$/,'').replace(/(ing|ed|es|s|ly)$/,m=>'').replace(/(.)\1$/,'$1').replace(/e$/,'');
export const words=(s,stop=true)=>(s.toLowerCase().replace(/[’]/g,"'").match(/[a-z']+/g)||[]).filter(w=>!stop||!STOP.has(w)).map(stem).filter(w=>w.length>1);
/* bag of words with idf within the task, cosine */
const idf={};for(const t in ex){const df={};let n=0;for(const k of classes)for(const e of ex[t][k]){n++;for(const w of new Set(words(e,false)))df[w]=(df[w]||0)+1;}idf[t]=w=>Math.log(1+n/(df[w]||.3));}
const vec=(t,s)=>{const v={};for(const w of new Set(words(s,false)))v[w]=idf[t](w);const l=Math.hypot(...Object.values(v))||1;for(const w in v)v[w]/=l;return v;};
const vc=new Map(),V=(t,s)=>{const k=t+s;let v=vc.get(k);if(!v)vc.set(k,v=vec(t,s));return v;};
export const lex=(t,a,b)=>{const x=V(t,a),y=V(t,b);let s=0;for(const w in x)if(w in y)s+=x[w]*y[w];return s;};
export function units(text,o){const s=sentences(text),q=s.map(x=>x.includes('?'));let u=[];
 if(o.unit==='whole')u=[[text,1]];
 else if(o.unit==='lastq'){const i=q.lastIndexOf(true);u=[[i<0?text:s[i],1]];}
 else {const any=q.some(Boolean);u=s.map((x,i)=>[x,any&&!q[i]?o.stmt:1]);if(o.whole)u.push([text,o.whole]);if(o.pair)s.forEach((x,i)=>{if(i)u.push([s[i-1]+' '+x,(any&&!q[i]?o.stmt:1)*o.pair]);});}
 return u;}
export function score(E,t,text,o){const us=units(text,o),out={};
 for(const k of classes){const sims=ex[t][k].map(e=>Math.max(...us.map(([u,w])=>w*((E?(1-o.lex)*(cos(E[u],E[e])-o.base):0)+o.lex*lex(t,u,e)))));
  if(o.reply&&+k<6&&E){const e=ex[t].reply[k];sims.push(Math.max(...us.map(([u,w])=>w*o.reply*(1-o.lex)*(cos(E[u],E[e])-o.base))));}
  sims.sort((a,b)=>b-a);const n=Math.min(o.top,sims.length);let s=0;for(let i=0;i<n;i++)s+=sims[i];out[k]=s/n+((k==='q'||k==='c')?o.gen:0);}
 return out;}
export const norm=(sc,T)=>{const m=Math.max(...Object.values(sc)),p={};let z=0;for(const k in sc)z+=p[k]=Math.exp((sc[k]-m)/T);for(const k in p)p[k]/=z;return p;};
export const isOk=(ok,k)=>k==='q'||k==='c'?ok.includes('q')||ok.includes('c'):ok.includes(k);
/** general classes merged into g */
export function predict(E,x,o){const p=norm(score(E,x.task,x.text,o),o.T);const g=p.q+p.c,r=Object.entries(p).filter(([k])=>+k<6).concat([[p.q>=p.c?'q':'c',g]]).sort((a,b)=>b[1]-a[1]);return r;}
export function curve(E,turns,o,limit=.05){const rs=turns.filter(x=>!x.ok.includes('r')).map(x=>{const r=predict(E,x,o);return{conf:r[0][1],ok:isOk(x.ok,r[0][0]),top3:r.slice(0,3).some(([k])=>isOk(x.ok,k)),x,r};});const n=rs.length;rs.sort((a,b)=>b.conf-a.conf);
 let wrong=0,right=0,best=0,at=0,area=0;rs.forEach((r,i)=>{if(r.ok)right++;else wrong++;area+=r.ok?1-(wrong/(i+1)):0;if(wrong/n<=limit&&right>best){best=right;at=r.conf;}});
 return{top1:right/n,top3:rs.filter(r=>r.top3).length/n,auto5:best/n,at,area:area/n,rs};}
