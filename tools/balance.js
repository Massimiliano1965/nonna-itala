#!/usr/bin/env node
/* Simulatore di bilanciamento di "Nonna Itala Acchiappaladri".
 *
 * Esegue il codice VERO del gioco (index.html) in Chromium senza disegnare, con un giocatore automatico
 * a tre livelli di abilita', e misura per ogni livello: durata, cuori persi, scippi e quota di tempo in Supernonna.
 * Non e' dentro l'APK (sta in tools/: l'APK prende solo index.html, img, audio, fonts) e non modifica il gioco.
 *
 * Uso:   npm i playwright   (una volta, fuori dal progetto)    poi    node tools/balance.js [opzioni]
 *   --runs N            partite per livello e profilo (default 12)
 *   --levels A-B        livelli da simulare, base 1 (default: tutti)
 *   --profiles a,b,c    novice,normal,expert (default: tutti)
 *   --nosuper           confronta anche la partita SENZA Supernonna (misura quanto aiuta)
 *   --set L.campo=v,..  prova modifiche alla tabella livelli senza toccare il gioco, es. --set 10.goal=48,7.flee=0.465,10.spawn=1.2/2.0 (le liste con /)
 *   --json              stampa i risultati grezzi in JSON
 * Colonne: "arriva" = % partite che finiscono il livello rifornendo i cuori (misura il tempo puro); "sopravv." = % che lo finirebbero
 * con soli 3 cuori (meno di 3 persi). La durata e' la mediana delle partite arrivate in fondo.
 * Obiettivo di progetto: durata mediana del profilo "normal" tra 150 e 180 s nei livelli finali (vedi TARGET).
 */
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Manca playwright: npm i playwright');process.exit(1);}
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);if(i<0)return d;const v=process.argv[i+1];return (v===undefined||v.startsWith('--'))?true:v;};
const SETS=String(arg('set','')).split(',').filter(Boolean).map(x=>{const m=/^(\d+)\.(\w+)=([\d.\/]+)$/.exec(x);if(!m){console.error('--set atteso come 10.goal=48,7.flee=0.465');process.exit(1);}return {lv:+m[1]-1,k:m[2],v:m[3].indexOf('/')>=0?'['+m[3].split('/').join(',')+']':+m[3]};});
const RUNS=+arg('runs',12),PROF=String(arg('profiles','novice,normal,expert')).split(','),NOSUPER=!!arg('nosuper',false),JSONOUT=!!arg('json',false);
const TARGET={min:150,max:180};   /* secondi, giocatore "normal", livelli finali */
const sim=require('./_sim'),PROFILES=sim.PROFILES,BOT=sim.BOT,tmp=sim.inject();
const med=a=>{a=a.slice().sort((x,y)=>x-y);const n=a.length;return n?(n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2):0;};
const pct=(a,p)=>{a=a.slice().sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.floor(p*a.length))]:0;};
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:800}});
 p.on('pageerror',e=>console.error('errore pagina:',e.message));
 await p.goto('file://'+tmp);await p.waitForTimeout(600);
 await p.evaluate(x=>window.__sim(x),'(function(){var sp=document.getElementById("splash");if(sp)sp.remove();})()');
 await p.evaluate(x=>window.__sim(x),BOT);
 await p.evaluate(x=>window.__sim(x),'window.__noWait=true');
 for(const o of SETS)await p.evaluate(x=>window.__sim(x),'LV['+o.lv+'].'+o.k+'='+o.v);
 const nLv=await p.evaluate(()=>window.__sim('LV.length'));
 const rng=String(arg('levels','1-'+nLv)).split('-').map(Number);const lo=rng[0],hi=rng[1]||rng[0];
 const names=await p.evaluate(()=>window.__sim('LV.map(function(l){return l.name+"|"+l.goal+"|"+l.flee})'));
 const rows=[];
 for(let lv=lo-1;lv<hi;lv++){
  const [nm,goal,flee]=names[lv].split('|');
  for(const pn of PROF){
   const res=[];
   for(let r=0;r<RUNS;r++)res.push(await p.evaluate(([l,pf,s])=>window.__sim('__run('+l+','+JSON.stringify(pf)+','+s+',false)'),[lv,PROFILES[pn],1000+r*7+lv*131]));
   const row={lv:lv+1,nome:nm,goal:+goal,flee:+flee,profilo:pn,win:res.filter(x=>x.win).length/RUNS,surv:res.filter(x=>x.win&&x.lost<3).length/RUNS,t50:med(res.filter(x=>x.win).map(x=>x.t)),t10:pct(res.filter(x=>x.win).map(x=>x.t),0.1),t90:pct(res.filter(x=>x.win).map(x=>x.t),0.9),
     cuori:res.reduce((a,x)=>a+x.lost,0)/RUNS,scippi:res.reduce((a,x)=>a+x.stolen,0)/RUNS,super:res.reduce((a,x)=>a+x.sup,0)/RUNS};
   if(NOSUPER&&pn==='normal'){const r2=[];for(let r=0;r<RUNS;r++)r2.push(await p.evaluate(([l,pf,s])=>window.__sim('__run('+l+','+JSON.stringify(pf)+','+s+',true)'),[lv,PROFILES[pn],1000+r*7+lv*131]));
     row.cuoriSenzaSuper=r2.reduce((a,x)=>a+x.lost,0)/RUNS;row.t50SenzaSuper=med(r2.map(x=>x.t));}
   rows.push(row);
  }
 }
 await b.close();
 if(JSONOUT){console.log(JSON.stringify(rows,null,1));return;}
 const f=(x,n)=>x.toFixed(n);
 console.log('Liv | Nome                | goal | fuga | profilo | durata s (p10-p90)    | arriva | sopravv. | cuori persi | scippi | % Supernonna'+(NOSUPER?' | cuori senza Super':''));
 for(const r of rows)console.log(String(r.lv).padStart(3)+' | '+r.nome.padEnd(19)+' | '+String(r.goal).padStart(4)+' | '+f(r.flee*100,1).padStart(4)+' | '+r.profilo.padEnd(7)+' | '+(f(r.t50,0)+' ('+f(r.t10,0)+'-'+f(r.t90,0)+')').padEnd(21)+' | '+f(r.win*100,0).padStart(5)+'% | '+f(r.surv*100,0).padStart(7)+'% | '+f(r.cuori,1).padStart(11)+' | '+f(r.scippi,1).padStart(6)+' | '+f(r.super*100,0).padStart(5)+'%'+(r.cuoriSenzaSuper!==undefined?' | '+f(r.cuoriSenzaSuper,1)+' (durata '+f(r.t50SenzaSuper,0)+' s)':''));
 const fin=rows.filter(r=>r.profilo==='normal'&&r.lv>=lo&&r.lv>=Math.max(lo,hi-4));
 if(fin.length){console.log('\nTarget "normal" '+TARGET.min+'-'+TARGET.max+' s nei livelli finali:');fin.forEach(r=>console.log('  liv '+r.lv+': '+f(r.t50,0)+' s '+(r.t50<TARGET.min?'-> troppo breve (+'+f(TARGET.min-r.t50,0)+' s)':(r.t50>TARGET.max?'-> troppo lungo':'ok'))));}
})();
