import {readTurns,DEV} from './lib.mjs';import {load,curve} from './score.mjs';
const dev=readTurns(DEV);const pc=x=>(100*x).toFixed(0).padStart(3);
const base={bge:.5,minilm:0,multiqa:0,para:0,e5:.7,gte:.7,arctic:.5};
for(const k of ['none',...Object.keys(base)]){const E=k==='none'?null:load(k);const res=[];
 for(const unit of ['whole','lastq','sent'])for(const stmt of unit==='sent'?[.7,.85,.95]:[1])for(const whole of unit==='sent'?[0,.9]:[0])for(const top of [1,2,3])for(const lexw of E?[0,.15,.3]:[1])for(const reply of E?[0,.9]:[0])for(const gen of [-.03,0,.03])for(const T of [.03,.06]){
  const o={unit,stmt,whole,top,lex:lexw,reply,gen:gen*(E?(1-(base[k]||0)):1),T:T*(E?(1-(base[k]||0)):2),base:base[k]||0};const c=curve(E,dev,o);res.push([c,o]);}
 res.sort((a,b)=>b[0].area-a[0].area);console.log(k);for(const [c,o] of res.slice(0,3))console.log('  top1',pc(c.top1),'top3',pc(c.top3),'auto@5%',pc(c.auto5),'area',c.area.toFixed(3),JSON.stringify(o));
 const avg=(f)=>{const g={};for(const [c,o] of res){const v=f(o);(g[v]??=[]).push(c.area);}return Object.entries(g).map(([a,b])=>a+':'+(b.reduce((x,y)=>x+y)/b.length).toFixed(3)).join(' ');};
 console.log('   unit',avg(o=>o.unit+o.stmt+'/'+o.whole),'| top',avg(o=>o.top),'| lex',avg(o=>o.lex),'| reply',avg(o=>o.reply),'| gen',avg(o=>o.gen.toFixed(3)));}
