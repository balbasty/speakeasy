import fs from 'node:fs'; const rows=JSON.parse(fs.readFileSync('REPO/src/sounds/words.json')).sentences;
for(const z of ['tiny','base']){ const r=fs.readFileSync(`moon-${z}-sents.jsonl`,'utf8').trim().split('\n').map(JSON.parse); let ok=0,n=0,w=0,e=0,keep=0,m=0; const per=rows.map(()=>[0,0,0,0,{}]); const miss={};
 for(const x of r){ const b=x.file.split('/').at(-1).replace('.wav',''); const wrong=b.endsWith('~'), i=parseInt(b), t=rows[i][1].toLowerCase(); const lost=x.wrong.find(([a])=>a===t);
  if(!wrong){ n++; if(!x.wrong.length) ok++; w+=x.text.split(' ').length; e+=x.wrong.length; per[i][0]++; if(lost) per[i][1]++; for(const [a,b] of x.wrong) (miss[a]??=[]).push(b);} else { m++; per[i][2]++; if(!lost) {keep++; per[i][3]++;} else per[i][4][lost[1]]=(per[i][4][lost[1]]??0)+1; } }
 console.log(`${z}: right sentences without error ${ok}/${n}, words wrong ${(100*e/w).toFixed(1)}%; target word still written right though said with the other sound ${keep}/${m}`);
 console.log(rows.map((s,i)=>`${s[1]}(${s[2]}>${s[3]}) missed ${per[i][1]}/8, repaired ${per[i][3]}/8 ${Object.entries(per[i][4]).map(q=>q.join('×')).join(',')}`).join('\n'));
 console.log(Object.entries(miss).sort((a,b)=>b[1].length-a[1].length).slice(0,20).map(([a,b])=>a+'→'+[...new Set(b)].join('/')+' '+b.length).join('; ')); }
