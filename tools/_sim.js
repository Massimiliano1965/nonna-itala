/* Modulo condiviso dei tool: iniezione dell'hook nel gioco, profili e giocatore automatico. */
const fs=require('fs'),os=require('os'),path=require('path');
const SRC=path.join(__dirname,'..','index.html');
function inject(){
  let html=fs.readFileSync(SRC,'utf8');
  const ANCH='requestAnimationFrame(frame);\n})();';
  const k=html.lastIndexOf(ANCH);
  if(k<0)throw new Error('Ancora di iniezione non trovata in index.html');
  html=html.slice(0,k)+'requestAnimationFrame(frame);\nwindow.__sim=function(c){return eval(c)};\n})();'+html.slice(k+ANCH.length);
  /* <base> perche' il file temporaneo sta fuori dalla cartella del gioco ma deve trovare img/ audio/ fonts/ */
  html=html.replace('<head>','<head><base href="file://'+path.join(__dirname,'..')+'/">');
  const tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'nonna-sim-')),'index.html');fs.writeFileSync(tmp,html);return tmp;
}
/* profili: tick = ogni quanti secondi decide (reazione); miss = prob. di non agire; missObs = prob. di non schivare; dogP = prob. di usare il Cane */
const PROFILES={novice:{tick:0.42,miss:0.30,missObs:0.35,jumpP:0.5,dogP:0.25,superP:0.5},
                normal:{tick:0.28,miss:0.15,missObs:0.15,jumpP:0.75,dogP:0.5,superP:0.8},
                expert:{tick:0.16,miss:0.05,missObs:0.04,jumpP:0.95,dogP:0.85,superP:0.95}};

const BOT=`(function(){
 function mul(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
 window.__run=function(lv,pf,seed,noSuper){
  var rng=mul(seed);Math.random=rng;soundOn=false;vib=function(){};
  var q=document.getElementById('pres');if(q)q.classList.remove('on');
  if(window.__noWait&&typeof chState!=='undefined')chState[chOf(lv)]=2;   /* il simulatore e' sincrono: non aspetta il caricamento immagini (balance.js non disegna) */
  setMode(false);G.score=0;G.spesa=0;G.lost={};G.levelStartScore=0;beginLevel(lv);
  for(var i=0;i<600&&G.state==='intro';i++)updateIntro(0.016);
  if(noSuper)G.skS=1e9;
  var dt=1/60,t=0,dec=0,lost=0,sup=0,maxT=600,hp0=MAXH(),LOOK=pf.look||30,RE=window.__renderEvery|0,fr=0;
  while(G.state==='play'&&t<maxT){
    if(G.hearts<hp0){lost+=hp0-G.hearts;G.hearts=hp0;updHearts();}
    dec-=dt;
    if(dec<=0){dec=pf.tick*(0.7+0.6*rng());
      var th=null,j,o,d=null,L;
      function safe(L){for(var u=0;u<G.obs.length;u++){var q=G.obs[u];if(!q.hit&&!q.cleared&&Math.abs(q.lane-L)<0.7&&q.z>-1&&q.z<LOOK+4)return false;}return true;}
      for(j=0;j<G.thieves.length;j++){var x=G.thieves[j];if(!x.down&&!x.dead&&(!th||x.z<th.z))th=x;}
      for(j=0;j<G.obs.length;j++){o=G.obs[j];if(!o.hit&&!o.cleared&&Math.abs(o.lane-G.gx)<0.9&&o.z>1&&o.z<LOOK&&(!d||o.z<d.z))d=o;}
      if(G.sk&&G.sk.z<42&&G.skT<=0&&rng()<pf.superP){var sl=Math.round(G.sk.lane),nx2=sl>G.gt?G.gt+1:(sl<G.gt?G.gt-1:G.gt);if(nx2!==G.gt&&safe(nx2))moveLane(nx2>G.gt?1:-1);}
      else if(d&&rng()>pf.missObs){
        if(d.jumpable&&d.z<14&&rng()<pf.jumpP)jumpReq();
        else{var best=null;for(L=-1;L<=1;L++){if(Math.abs(L-G.gt)>1||!safe(L))continue;if(best===null||Math.abs(L-G.gt)<Math.abs(best-G.gt))best=L;}
          if(best!==null&&best!==G.gt)moveLane(best>G.gt?1:-1);}
      }else if(th){
        var tl=Math.max(-1,Math.min(1,Math.round(th.lx))),nx=tl>G.gt?G.gt+1:(tl<G.gt?G.gt-1:G.gt);
        if(nx!==G.gt&&(safe(nx)||rng()<pf.missObs))moveLane(nx>G.gt?1:-1);
        if(rng()>pf.miss&&Math.abs(th.lx-G.gx)<0.5){var ord=[0,2,1],w,k2;for(k2=0;k2<3;k2++){w=ord[k2];if(G.cd[w]<=0&&th.z<=WP[w].reach){attack(w);break;}}}
      }
      if(rng()<pf.dogP){if(G.rec&&!G.thieves.some(function(u){return !u.down&&!u.dead&&u.z<=56&&u.fleeing;}))sicCane();else if(G.dgs===0&&G.dgcd<=0&&G.thieves.some(function(u){return u.fleeing&&!u.down&&u.z<=60;}))sicCane();}
    }
    var sk0=G.skT>0;update(dt);t+=dt;if(sk0)sup+=dt;if(RE&&(++fr%RE===0))render();
  }
  var win=G.state==='win'||G.state==='menu';
  return {t:t,win:G.state==='win',lost:lost,stolen:G.stolen,sup:t?sup/t:0,kills:G.levelKills,goal:LV[lv].goal};
 };
})()`;

module.exports={inject,PROFILES,BOT};
