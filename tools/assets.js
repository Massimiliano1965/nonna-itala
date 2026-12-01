#!/usr/bin/env node
/* Misura quali immagini del gioco (oggetto IMG) vengono davvero lette in ogni livello e le raggruppa per capitolo.
 * Esegue il codice vero con il giocatore automatico di _sim.js e disegna un frame ogni 5.
 *   node tools/assets.js [--seeds N] [--levels A-B] [--json]
 * Stampa: immagini sempre usate (core), per capitolo, e le caricate ma mai lette. NON modifica il gioco.
 * Le immagini inserite nel DOM (<img src=...>, schermate di fine livello, splash) non passano da IMG e non sono contate qui.
 */
const fs=require('fs'),path=require('path');
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Manca playwright: npm i playwright');process.exit(1);}
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);if(i<0)return d;const v=process.argv[i+1];return (v===undefined||v.startsWith('--'))?true:v;};
const SEEDS=+arg('seeds',4),JSONOUT=!!arg('json',false);
const sim=require('./_sim'),tmp=sim.inject();
(async()=>{
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:800}});
 p.on('pageerror',e=>console.error('errore pagina:',e.message));
 await p.goto('file://'+tmp);await p.waitForTimeout(2500);   /* il caricamento di IMGN e' asincrono */
 const E=x=>p.evaluate(c=>window.__sim(c),x);
 await E('(function(){var sp=document.getElementById("splash");if(sp)sp.remove();})()');
 await E(sim.BOT);
 await E('(function(){window.__use={};window.__cur=-1;IMG=new Proxy(IMG,{get:function(t,k){if(typeof k==="string"&&window.__cur>=0){(window.__use[window.__cur]=window.__use[window.__cur]||{})[k]=1;}return t[k];}});window.__renderEvery=5;})()');
 const n=await E('LV.length');const rg=String(arg('levels','1-'+n)).split('-').map(Number);const lo=rg[0],hi=rg[1]||rg[0];
 const loaded=await E('Object.keys(IMG)');
 for(let lv=lo-1;lv<hi;lv++){
   for(let s=0;s<SEEDS;s++){
     await E('new Promise(function(r){ensureChapter(chOf('+lv+'),r);})');   /* qui le immagini servono davvero: si aspetta il caricamento */
     await E('window.__cur='+lv);
     await E('__run('+lv+','+JSON.stringify(sim.PROFILES[s%2?'novice':'normal'])+','+(500+s*17+lv*53)+',false)');
   }
 }
 const use=await E('JSON.parse(JSON.stringify(window.__use))');
 const sizes={};for(const f of fs.readdirSync(path.join(__dirname,'..','img')))sizes[f.replace(/\.[^.]+$/,'')]=fs.statSync(path.join(__dirname,'..','www','img',f)).size;
 await b.close();
 const lvls=Object.keys(use).map(Number).sort((a,b)=>a-b);
 const chOf=i=>Math.min(3,Math.floor(i/5));
 const byCh=[new Set(),new Set(),new Set(),new Set()];const per={};
 for(const l of lvls)for(const k of Object.keys(use[l])){(per[k]=per[k]||new Set()).add(l);byCh[chOf(l)].add(k);}
 const chs=name=>{const r=new Set();for(const l of per[name])r.add(chOf(l));return r;};
 const core=[],chapter=[[],[],[],[]],never=[];
 for(const k of loaded){if(!per[k]){never.push(k);continue;}const c=chs(k);if(c.size>1)core.push(k);else chapter[[...c][0]].push(k);}
 const kb=a=>Math.round(a.reduce((t,k)=>t+(sizes[k]||0),0)/1024);
 if(JSONOUT){console.log(JSON.stringify({core,chapter,never},null,1));return;}
 console.log('Immagini in IMG: '+loaded.length+' ('+kb(loaded)+' KB su disco). Livelli misurati: '+(lo)+'-'+(hi)+', '+SEEDS+' partite ciascuno.\n');
 console.log('CORE (usate in piu\' capitoli): '+core.length+' file, '+kb(core)+' KB\n  '+core.join(' '));
 chapter.forEach((a,i)=>{if(a.length||i<2)console.log('\nCAPITOLO '+(i+1)+' (solo qui): '+a.length+' file, '+kb(a)+' KB\n  '+a.join(' '));});
 console.log('\nCARICATE MA MAI LETTE in queste partite: '+never.length+' file, '+kb(never)+' KB\n  '+never.join(' '));
})();
