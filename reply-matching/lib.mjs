import {readFileSync} from 'fs';
export const R='REPO/';
export const exam=JSON.parse(readFileSync(R+'content/gese-7.json'));
export function readEx(){const o={};let t;for(const l of readFileSync('data/ex.txt','utf8').trim().split('\n')){if(l[0]==='#'){t=o[l.slice(2)]={};continue;}const i=l.indexOf(' ');t[l.slice(0,i)]=l.slice(i+1).split(' | ');}return o;}
export function readTurns(f){const o=[];let t;for(const l of readFileSync(f,'utf8').trim().split('\n')){if(l[0]==='#'){t=l.slice(2);continue;}const i=l.indexOf(' | ');o.push({task:t,ok:l.slice(0,i).split(','),text:l.slice(i+3)});}return o;}
export const sentences=s=>(s.match(/[^.!?]+[.!?]*/g)||[s]).map(x=>x.trim()).filter(x=>/[a-z]/i.test(x));
export const DEV=R+'test/understand/turns-dev.txt',HELD=R+'test/understand/turns-held-out.txt';
