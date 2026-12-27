import {readFileSync} from 'fs';import {asksAgain,asksBack} from 'REPO/src/understand/text.ts';import {readTurns,DEV,HELD,R} from './lib.mjs';
export const answers=f=>readFileSync(R+'test/understand/'+f,'utf8').trim().split('\n').map(l=>{const [q,b,f,...t]=l.split(' | ');return{q,b,f,text:t.join(' | ')};});
if(process.argv[1].endsWith('back.mjs')){const w=process.argv[2];let ok=0,n=0;for(const a of answers(`answers-${w}.txt`)){const g=asksAgain(a.text)?'r':asksBack(a.text)?'y':'n';n++;if(g===a.b)ok++;else console.log(g,a.b,a.text);}console.log('back',ok,n);
let tp=0,fp=0,fn=0;for(const x of readTurns(w==='dev'?DEV:HELD)){const g=asksAgain(x.text),r=x.ok.includes('r');if(g&&r)tp++;else if(g){fp++;console.log('false repeat',x.text)}else if(r){fn++;console.log('missed repeat',x.text)}}console.log('repeat',tp,fp,fn);
}
