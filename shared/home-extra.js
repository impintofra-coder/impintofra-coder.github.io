/* Gestionale cantina, Home: ricerca unica in silos e tank, e passaggio di turno.
   Funziona sia nell'artefatto sia nel sito: riceve un archivio con collection(...).onSnapshot / orderBy / limit. */
(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const actKey=v=>{const c=String(v??'').trim().toUpperCase().replace(/\s+/g,'');return /^\d/.test(c)?'ACT'+c:c;};
const num=v=>{const m=String(v??'').replace(',','.').match(/\d+(\.\d+)?/);return m?parseFloat(m[0]):0;};
const nf=new Intl.NumberFormat('it-IT',{maximumFractionDigits:1});
const hl=n=>nf.format(Math.round(n*10)/10)+' hl';
const hm=t=>{try{return new Intl.DateTimeFormat('it-IT',{hour:'2-digit',minute:'2-digit'}).format(new Date(t));}catch{return '';}};
const dmy=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?m[3]+'/'+m[2]:'';};
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const FLAGS={prel:'Prelevare',np:'Non prelevare',lavorazione:'In lavorazione',linea:'Linea in produzione',scarico:'Scarico in corso',filtro1:'Filtro interno',filtro2:'Filtro esterno'};
const FL={cod:'Prodotto',qta:'Quantità',acid:'Acidità',dens:'Densità',att:'Attestato',nota:'Nota',cat:'Gruppo',flags:'Stato',sig:'Sigillo',sorb:'Sorbico',cap:'Capienza',tipo:'Tipo',note:'Note',silo:'Silo'};
const SHIFTS=[['g','Tutto il giorno',0,24],['m','6–14',6,14],['p','14–22',14,22],['n','22–6',22,30]];
const CSS=`
.hx-find{position:relative;flex:1 1 320px;max-width:460px}
.hx-find input{width:100%;min-height:48px;padding:0 14px 0 44px;border-radius:12px;border:1px solid var(--line);background:var(--pan);color:var(--ink);font:500 17px var(--f)}
.hx-find input:focus{outline:2px solid var(--must);outline-offset:1px;border-color:transparent}
.hx-find svg{position:absolute;left:14px;top:50%;width:20px;height:20px;transform:translateY(-50%);color:var(--mute);pointer-events:none}
.hx-res{background:var(--pan);border:1px solid var(--line);border-radius:var(--r);margin:-8px 0 20px;overflow:hidden}
.hx-res[hidden]{display:none}
.hx-it{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px;padding:14px 18px;border-top:1px solid var(--line)}
.hx-it:first-child{border-top:0}
.hx-it .tot{text-align:right;font-family:var(--fc);font-size:20px;font-weight:700;white-space:nowrap}
.hx-where{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.hx-pl{display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:0 10px;border-radius:8px;background:var(--pan2);font-size:14.5px;font-weight:600;color:inherit;text-decoration:none}
.hx-pl small{font-weight:500;color:var(--mute)}
.hx-pl.np{box-shadow:inset 0 0 0 1px var(--no);color:var(--no)}
.hx-turn{background:var(--pan);border:1px solid var(--line);border-radius:var(--r);margin-top:20px;overflow:hidden}
.hx-turn>header{padding:18px 18px 14px;border-bottom:1px solid var(--line);display:grid;gap:12px}
.hx-turn h2{font-size:26px}
.hx-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.hx-ctl input[type=date]{min-height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--pan);color:var(--ink);font:600 15px var(--f)}
.hx-ctl .nav{min-width:40px;min-height:40px;border-radius:10px;border:1px solid var(--line);background:var(--pan);color:var(--ink);font:700 18px var(--f);cursor:pointer}
.hx-kpi{display:flex;flex-wrap:wrap;gap:8px}
.hx-k{padding:8px 12px;border-radius:10px;background:var(--pan2);min-width:110px}
.hx-k b{display:block;font-family:var(--fc);font-size:24px;line-height:1.05}
.hx-k span{font-size:13.5px;color:var(--mute)}
.hx-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)}
.hx-cols>section{min-width:0}
.hx-cols>section+section{border-left:1px solid var(--line)}
.hx-cols h3{font-size:18px;padding:14px 18px 6px}
.hx-ln{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:2px 12px;padding:10px 18px;border-top:1px solid var(--line);align-items:baseline}
.hx-ln:first-of-type{border-top:0}
.hx-ln time{font-family:var(--fc);font-weight:700;color:var(--mute)}
.hx-ln .q{font-family:var(--fc);font-weight:700;white-space:nowrap}
.hx-ln .sub{grid-column:2/-1}
.hx-more{display:block;width:100%;min-height:44px;border:0;border-top:1px solid var(--line);background:none;color:var(--must);font:600 15px var(--f);cursor:pointer}
@media(max-width:900px){.hx-cols{grid-template-columns:1fr}.hx-cols>section+section{border-left:0;border-top:1px solid var(--line)}}
`;
function mount(o){
  const {db,catalog,root=''}=o;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const D=new Map();catalog.then(a=>{for(const p of a||[])if(p&&p[0]&&!D.has(actKey(p[0])))D.set(actKey(p[0]),String(p[1]||''));draw();}).catch(()=>{});
  let S=null,T=null,M=null,mErr='',need=new Set(),q='',day=ymd(new Date()),sh='g',all=false;
  const desc=k=>D.get(k)||'';

  /* ---------- ricerca ---------- */
  const inp=o.findInput,res=o.findOut;
  inp.addEventListener('input',()=>{q=inp.value;drawFind();});
  inp.addEventListener('keydown',e=>{if(e.key==='Escape'){inp.value='';q='';drawFind();}});
  function drawFind(){
    const t=q.trim().toUpperCase();if(!t){res.hidden=true;res.innerHTML='';return;}
    res.hidden=false;
    if(!S||!T){res.innerHTML='<div class="empty">Lettura di silos e tank…</div>';return;}
    const k=actKey(t),words=t.split(/\s+/).filter(Boolean);
    const hit=a=>a.includes(k)||a.includes(t.replace(/\s+/g,''))||(words.length&&words.every(w=>desc(a).toUpperCase().includes(w)));
    const g=new Map();const get=a=>g.get(a)||(g.set(a,{a,s:[],t:0,th:0,tmin:'',tmax:''}),g.get(a));
    for(const s of S){if(!s.cod)continue;const a=actKey(s.cod);if(!hit(a))continue;get(a).s.push(s);}
    for(const x of T){if(!x.articolo||x.stato==='svuotato')continue;const a=actKey(x.articolo);if(!hit(a))continue;const r=get(a),h=Number(x.hl)||0;r.t++;r.th+=h;const dc=x.dataCarico||'';if(dc&&(!r.tmin||dc<r.tmin))r.tmin=dc;if(dc>r.tmax)r.tmax=dc;}
    const L=[...g.values()].map(r=>({...r,tot:r.s.reduce((v,s)=>v+num(s.qta),0)+r.th})).sort((x,y)=>(x.a===k?-1:0)-(y.a===k?-1:0)||y.tot-x.tot).slice(0,20);
    if(!L.length){res.innerHTML=`<div class="empty">Nessun silo o tank contiene «${esc(q.trim())}».</div>`;return;}
    res.innerHTML=L.map(r=>{
      const sil=r.s.sort((x,y)=>x.n-y.n).map(s=>{const np=(s.flags||[]).includes('np');return `<a class="hx-pl${np?' np':''}" href="${root}silos/index.html#giacenza">${s.tipo==='Fermentatore'?'Ferm.':'Silo'} ${esc(s.n)} <small>${esc(hl(num(s.qta)))}${np?' · non prelevare':''}</small></a>`;}).join('');
      const tk=r.t?`<a class="hx-pl" href="${root}tank/index.html">${r.t} tank <small>${esc(hl(r.th))}${r.tmin?' · caricate '+(r.tmin===r.tmax?'il '+dmy(r.tmin):'dal '+dmy(r.tmin)+' al '+dmy(r.tmax)):''}</small></a>`:'';
      return `<div class="hx-it"><div><span class="code">${esc(r.a)}</span>${need.has(r.a)?' <span class="badge m">serve questa settimana</span>':''}<span class="sub">${esc(desc(r.a))}</span></div><div class="tot">${esc(hl(r.tot))}</div><div class="hx-where">${sil}${tk}</div></div>`;
    }).join('');
  }

  /* ---------- passaggio di turno ---------- */
  const box=o.turnOut;
  box.innerHTML=`<header><div><h2>Passaggio di turno</h2><p class="sub">Cosa è cambiato in silos e tank nel periodo scelto.</p></div>
  <div class="hx-ctl"><button class="nav" type="button" data-d="-1" aria-label="Giorno prima">‹</button><input type="date" aria-label="Giorno"><button class="nav" type="button" data-d="1" aria-label="Giorno dopo">›</button>
  <div class="chips" role="group" aria-label="Turno">${SHIFTS.map(s=>`<button type="button" class="chip" data-s="${s[0]}">${s[1]}</button>`).join('')}</div></div>
  <div class="hx-kpi"></div></header><div class="hx-cols"><section><h3>Nuovi in giacenza</h3><div class="hx-new"></div></section><section><h3>Cosa è successo</h3><div class="hx-log"></div></section></div>`;
  const di=box.querySelector('input[type=date]');di.value=day;
  di.addEventListener('change',()=>{if(di.value){day=di.value;all=false;draw();}});
  box.querySelectorAll('.nav').forEach(b=>b.onclick=()=>{const d=new Date(day+'T12:00');d.setDate(d.getDate()+Number(b.dataset.d));day=ymd(d);di.value=day;all=false;draw();});
  box.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{sh=b.dataset.s;all=false;draw();});
  function range(){const s=SHIFTS.find(x=>x[0]===sh);const b=new Date(day+'T00:00');return [new Date(+b+s[2]*36e5),new Date(+b+s[3]*36e5)];}
  function events(){
    const [a,b]=range(),A=+a,B=+b,inR=t=>{const v=Date.parse(t);return v>=A&&v<B;};
    const ev=[],nw=new Map(),k={car:0,carh:0,sv:0,svh:0,ril:0,sil:new Set()};
    const addNew=(p,kind,h,w)=>{if(!p)return;const r=nw.get(p)||(nw.set(p,{p,h:0,t:0,s:[]}),nw.get(p));r.h+=h;if(kind==='t')r.t++;else r.s.push(w);};
    const tg=new Map();const tAdd=(art,tipo,t,h)=>{const key=art+'|'+tipo;const r=tg.get(key)||(tg.set(key,{art,tipo,n:0,h:0,t0:t,t1:t}),tg.get(key));r.n++;r.h+=h;if(t<r.t0)r.t0=t;if(t>r.t1)r.t1=t;};
    for(const x of T||[]){const art=actKey(x.articolo);const seen=new Set();
      for(const m of x.storia||[]){if(!m.t||!inR(m.t))continue;
        if(m.tipo==='carico'){k.car++;k.carh+=Number(m.hl)||0;tAdd(art,'caricate',m.t,Number(m.hl)||0);addNew(art,'t',Number(m.hl)||0);}
        else if(m.tipo==='svuotato'){k.sv++;k.svh+=Number(m.da)||Number(x.hl)||0;tAdd(art,'svuotate',m.t,Number(m.da)||Number(x.hl)||0);}
        else if(m.tipo==='rettifica'){tAdd(art,'rettificate',m.t,Number(m.hl)||0);}}
      const cs=[...(x.controlli||[])];if(x.ultimoControllo?.at)cs.push({t:x.ultimoControllo.at,hl:x.ultimoControllo.hl});
      for(const c of cs){if(!c.t||seen.has(c.t)||!inR(c.t)||(x.storia||[]).some(m=>m.t===c.t&&m.tipo==='carico'))continue;seen.add(c.t);k.ril++;tAdd(art,'rilevate',c.t,Number(c.hl)||0);}
    }
    for(const r of tg.values())ev.push({t:r.t1,html:`<span><b>${esc(r.art)}</b> · ${r.n} tank ${r.tipo}</span>`,q:r.h?hl(r.h):'',sub:(desc(r.art)?desc(r.art)+' · ':'')+(r.t0===r.t1?'alle '+hm(r.t0):'dalle '+hm(r.t0)+' alle '+hm(r.t1))});
    let giro=null;
    for(const m of M||[]){if(!m.ts||!inR(m.ts))continue;const ch=m.ch||[];
      if(m.n==null){const g=ch.find(c=>c.f==='giro');if(g&&/^chiuso/.test(g.a)){giro=giro||m;ev.push({t:m.ts,html:'<span><b>Giro silos</b> '+esc(g.a)+'</span>',q:'',sub:m.op?'da '+m.op:''});}continue;}
      k.sil.add(m.n);
      const c=ch.filter(c=>c.f in FL&&c.f!=='cat').map(c=>{const f=c.f==='flags'?v=>v||'nessuno':v=>v||'—';return `${FL[c.f]} ${esc(f(c.da))} → <b>${esc(f(c.a))}</b>`;});
      if(!c.length)continue;
      const cod=ch.find(c=>c.f==='cod'),qt=ch.find(c=>c.f==='qta');
      const cur=(S||[]).find(s=>s.n===m.n);
      if(cod&&cod.a)addNew(actKey(cod.a),'s',num(qt?qt.a:cur?.qta),m.n);
      else if(qt&&num(qt.a)>num(qt.da)&&!num(qt.da)&&cur?.cod)addNew(actKey(cur.cod),'s',num(qt.a),m.n);
      ev.push({t:m.ts,html:`<span><b>Silo ${esc(m.n)}</b> · ${c.join(' · ')}</span>`,q:'',sub:m.op?'da '+m.op:''});
    }
    ev.sort((x,y)=>Date.parse(y.t)-Date.parse(x.t));
    return {ev,nw:[...nw.values()].sort((x,y)=>(need.has(y.p)-need.has(x.p))||y.h-x.h),k,giro};
  }
  function draw(){
    drawFind();
    box.querySelectorAll('[data-s]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s===sh)));
    const K=box.querySelector('.hx-kpi'),N=box.querySelector('.hx-new'),L=box.querySelector('.hx-log');
    if(!S||!T||!M){K.innerHTML='';N.innerHTML=L.innerHTML='<div class="empty">Lettura dei registri…</div>';return;}
    const {ev,nw,k,giro}=events();
    K.innerHTML=[[k.car,'tank caricate',k.carh],[k.sv,'tank svuotate',k.svh],[k.ril,'tank rilevate'],[k.sil.size,'silos modificati']]
      .map(x=>`<div class="hx-k"><b>${x[0]}</b><span>${x[1]}${x[2]?' · '+esc(hl(x[2])):''}</span></div>`).join('')+(giro?`<div class="hx-k"><b>${esc(hm(giro.ts))}</b><span>giro silos chiuso</span></div>`:'');
    N.innerHTML=nw.length?nw.map(r=>`<div class="hx-ln"><time></time><span><span class="code">${esc(r.p)}</span>${need.has(r.p)?' <span class="badge m">serve questa settimana</span>':''}</span><span class="q">${esc(hl(r.h))}</span><span class="sub">${esc([desc(r.p),r.t?r.t+' tank':'',r.s.length?'silo '+r.s.join(', '):''].filter(Boolean).join(' · '))}</span></div>`).join('')
      :'<div class="empty">Nessun prodotto caricato in questo periodo.</div>';
    const show=all?ev:ev.slice(0,12);
    L.innerHTML=(ev.length?show.map(e=>`<div class="hx-ln"><time>${esc(hm(e.t))}</time>${e.html}<span class="q">${esc(e.q)}</span>${e.sub?`<span class="sub">${esc(e.sub)}</span>`:''}</div>`).join('')
      :`<div class="empty">${mErr?esc(mErr):'Nessun movimento in questo periodo.'}</div>`)
      +(ev.length>show.length?`<button class="hx-more" type="button">Mostra tutti i ${ev.length} movimenti</button>`:'');
    const mb=L.querySelector('.hx-more');if(mb)mb.onclick=()=>{all=true;draw();};
  }
  db.collection('s_silos').onSnapshot(s=>{S=s.docs.map(x=>x.data());draw();},()=>{S=[];draw();});
  db.collection('t_tanks').onSnapshot(s=>{T=s.docs.map(x=>x.data());draw();},()=>{T=[];draw();});
  db.collection('s_movimenti').orderBy('ts','desc').limit(1500).onSnapshot(s=>{M=s.docs.map(x=>x.data());mErr='';draw();},()=>{M=[];mErr='Movimenti dei silos non leggibili.';draw();});
  setInterval(draw,60000);
  return {setNeeds(set){need=set||new Set();draw();}};
}
window.HomeExtra={mount};
})();
