import {held,looTurns,stats} from './fast.mjs';import {load} from './score.mjs';import {fit,fin,loo,scores} from './krr2.mjs';
const H=held(),T=.2,p=x=>(100*x).toFixed(1).padStart(5);console.log('model    threshold (5% wrong when an example is left out) | top1 | alone right, wrong | wrong<=5%: right');
for(const k of ['none','minilm','para','multiqa','arctic','gte','bge','e5']){const E=k==='none'?null:load(k),M=fit(E,{lam:k==='none'?.5:1,lx:k==='none'?1:0});const th=stats(loo(M,T)).at;const r=H.map(x=>fin(x,scores(M,x,{whole:.95,stmt:.8}),T)),s=stats(r);
 const at=t=>{const q=r.filter(x=>x.conf>=t);return `${p(q.filter(x=>x.ok).length/r.length)} ${p(q.filter(x=>!x.ok).length/r.length)}`;};
 const w17=stats(r,.02);console.log(k.padEnd(8),th.toFixed(2),'|',p(s.top1),'top3',p(s.top3),'|',at(th),'| at .4:',at(.4),'| best with wrong<=5%:',p(s.auto),' <=2%:',p(w17.auto));}
