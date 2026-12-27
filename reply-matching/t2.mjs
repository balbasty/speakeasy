import {prep,run,stats,dev,looTurns,show} from './fast.mjs';
for(const k of process.argv[2].split(',')){const D=prep(k,dev),L=prep(k,looTurns,true);const res=[];
 for(const [unit,stmt,whole] of [['whole',1,1],['lastq',1,1],['sent',.7,0],['sent',.85,0],['sent',.7,.95],['sent',.85,.95]])for(const top of [1,2,3])for(const lx of k==='none'?[1]:[0,.15,.3,.45])for(const gen of [0,.03,.06])for(const T of [.04,.07,.12]){const o={unit,stmt,whole,top,lex:lx,gen,T};const a=stats(run(D,o)),b=stats(run(L,o));res.push([a.area+b.area,a,b,o]);}
 res.sort((a,b)=>b[0]-a[0]);console.log(k);for(const [,a,b,o] of res.slice(0,2))console.log('  DEV',show(a),'\n  LOO',show(b),JSON.stringify(o));
 const avg=f=>{const g={};for(const [s,,,o] of res)(g[f(o)]??=[]).push(s/2);return Object.entries(g).map(([a,b])=>a+':'+Math.max(...b).toFixed(3)).join(' ');};
 console.log('   best by unit',avg(o=>o.unit+o.stmt+'/'+o.whole),'| top',avg(o=>o.top),'| lex',avg(o=>o.lex),'| gen',avg(o=>o.gen),'| T',avg(o=>o.T));}
