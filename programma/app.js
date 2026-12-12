'use strict';
{
// Controlli automatici: lun-sab alle 9:30, 12:30, 15:30, 18:30 (ora italiana).
// Ritorna l'istante dell'ultimo controllo che doveva già essere fatto (con 30 min di margine).
function lastExpectedCheck(){
  const slots=[[9,30],[12,30],[15,30],[18,30]];
  const now=Date.now()-30*60e3;
  const tz=d=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',weekday:'short',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));return p;};
  for(let back=0;back<8;back++){
    const day=new Date(now-back*864e5),p=tz(day);
    if(p.weekday==='Sun')continue;
    const off=(()=>{const q=tz(day);const asUTC=Date.UTC(+q.year,+q.month-1,+q.day,+q.hour,+q.minute);return asUTC-Math.floor(day.getTime()/60e3)*60e3;})();
    for(let i=slots.length-1;i>=0;i--){
      const t=Date.UTC(+p.year,+p.month-1,+p.day,slots[i][0],slots[i][1])-off;
      if(t<=now)return t;
    }
  }
  return 0;
}
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0});
const nf1=new Intl.NumberFormat('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1});
const num=v=>typeof v==='number'&&Number.isFinite(v)?nf.format(v):'—';
const hl=l=>nf1.format(l/100)+' hl';
const nf2=new Intl.NumberFormat('it-IT',{maximumFractionDigits:2});
const hl2=l=>l==null||!Number.isFinite(l)?'n.d.':nf2.format(l/100)+' hl';
const K=v=>Cantina.key(v);
const pl=(n,a,b)=>num(n)+' '+(n===1?a:b);
const LINES=['DPET','D5K','D5KB','D10K','D5L','DEXCEL','DFIEL1','DFIEL2','DMANU1','DMANU2'];
const ACT_LABEL={present:'Nel programma',recovered:'Recuperato',missing:'ACT mancante',conflict:'ACT discordante',manual:'Assegnato a mano'};
const CH_LABEL={added:'Aggiunta',removed:'Tolta',moved:'Spostata',modified:'Modificata',done:'Segnata fatta',undone:'Non più fatta'};
const NT={added:['Nuova riga','nuove righe','nuova riga'],removed:['Cancellata','cancellate','cancellata'],moved:['Spostata','spostate','spostata'],modified:['Modificata','modificate','modificata'],done:['Fatta','segnate fatte','segnata fatta'],undone:['Non più fatta','non più fatte','non più fatta']};
const NT_ORDER=['removed','added','moved','modified','done','undone'];
const FLD={period:'Settimana',line:'Linea',article:'Articolo',order:'DOP',description:'Descrizione',family:'Famiglia',product:'Prodotto',originalACT:'ACT',format:'Formato',unit:'Unità',cases:'Cartoni',bottles:'Pezzi',client:'Cliente',completionStatus:'Stato'};
const VIEWS=['programma','assegnare','fabbisogno','articoli','equivalenti','modifiche'];
const PAGE=60;
const ls={get(k,d){try{const v=localStorage.getItem('cantina.'+k);return v==null?d:JSON.parse(v);}catch{return d;}},set(k,v){try{localStorage.setItem('cantina.'+k,JSON.stringify(v));}catch{}}};
const saved=ls.get('filters',{});
const st={data:null,records:[],byPeriod:new Map(),byArticle:new Map(),actInfo:new Map(),period:'',
  lines:new Set((saved.lines||[]).filter(l=>LINES.includes(l)).slice(0,1)),q:'',act:saved.act||'all',done:saved.done||'all',page:1,
  dGroup:saved.dGroup||'act',dScope:saved.dScope||'all',aScope:saved.aScope||'future',cq:'',cFilter:'all',cPage:1,eq:'',view:'programma',
  source:'seed',sharedAt:'',seed:null,shared:null,events:[],openEvent:null,diffCache:new Map(),ov:new Map(),artCtx:null};
const cap={db:null,assets:null,downloads:null};
function saveFilters(){ls.set('filters',{lines:[...st.lines],act:st.act,done:st.done,dGroup:st.dGroup,dScope:st.dScope,aScope:st.aScope});}

/* ---------- toast ---------- */
let toastT,toastFn=null;
function toast(s,action,fn){$('#toast-t').textContent=s;const a=$('#toast-a');a.hidden=!action;a.textContent=action||'';toastFn=fn||null;$('#toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('#toast').hidden=true,action?9000:6000);}
$('#toast-a').addEventListener('click',()=>{$('#toast').hidden=true;toastFn?.();});

/* ---------- dates ---------- */
function weekStart(y,w){const d=new Date(Date.UTC(y,0,4));d.setUTCDate(d.getUTCDate()-((d.getUTCDay()||7)-1)+(w-1)*7);return d;}
function weekRange(p){const [y,w]=p.split('-');if(w==='ND')return 'Settimana non indicata nel foglio';const a=weekStart(+y,+w),b=new Date(a);b.setUTCDate(b.getUTCDate()+6);const f=new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'long',timeZone:'UTC'});return 'Da lunedì '+f.format(a)+' a domenica '+f.format(b)+' '+b.getUTCFullYear();}
function todayPeriod(){const n=new Date();const d=new Date(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()));d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));const y=d.getUTCFullYear();const w=Math.ceil(((d-Date.UTC(y,0,1))/864e5+1)/7);return y+'-'+String(w).padStart(2,'0');}
const fmtDate=s=>{try{return new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(s));}catch{return s;}};
const fmtDay=s=>{try{return new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short',year:'numeric'}).format(new Date(s));}catch{return s;}};
const periodLabel=p=>{const [y,w]=p.split('-');return w==='ND'?'Senza settimana '+y:'Settimana '+Number(w)+' · '+y;};
const wkShort=p=>{const [y,w]=p.split('-');return w==='ND'?'s.n.d.':'W'+Number(w)+(y!==st.period.split('-')[0]?' '+y:'');};

/* ---------- data ---------- */
function rebuild(){
  const d=st.data;if(!d)return;
  st.records=Cantina.resolveAll(d.program,d.catalog).map(r=>{
    const o=st.ov.get(K(r.article));
    if(o)r={...r,act:o.act,status:'manual',reason:'ACT assegnato a mano'+(o.at?' il '+fmtDay(o.at):'')+'.',instruction:o.instruction||r.instruction,manualProduct:o.product||''};
    return {...r,vol:CantinaDemand.volume(r)};
  });
  st.byPeriod=new Map();st.byArticle=new Map();
  for(const r of st.records){
    if(!st.byPeriod.has(r.period))st.byPeriod.set(r.period,[]);st.byPeriod.get(r.period).push(r);
    const a=K(r.article);if(!st.byArticle.has(a))st.byArticle.set(a,[]);st.byArticle.get(a).push(r);
  }
  // ACT directory: code -> most common product label
  const info=new Map();const note=(act,label)=>{const k=K(act);if(!k||!Cantina.usable(k))return;if(!info.has(k))info.set(k,{act:k,labels:new Map(),n:0});const i=info.get(k);i.n++;if(label)i.labels.set(label,(i.labels.get(label)||0)+1);};
  for(const r of st.records)if(r.act&&r.status!=='conflict')note(r.act,r.manualProduct||r.product||r.family);
  for(const e of d.catalog.entries)note(e.act,'');
  for(const o of st.ov.values())note(o.act,o.product);
  for(const i of info.values())i.label=[...i.labels].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
  st.actInfo=info;
  $('#act-list').innerHTML=[...info.values()].sort((a,b)=>a.act.localeCompare(b.act,undefined,{numeric:true})).map(i=>`<option value="${esc(i.act)}">${esc(i.label)}</option>`).join('');
}
function setData(data,source){
  if(!data?.program?.records?.length||!data?.catalog?.entries)throw Error('I dati non sono completi.');
  st.data=data;st.source=source;rebuild();
  const ps=periods();if(!ps.includes(st.period)){const t=todayPeriod();st.period=ps.includes(t)?t:ps.filter(p=>!p.endsWith('ND')).pop()||ps[0];}
  $('#wk-sel').innerHTML=ps.map(p=>`<option value="${esc(p)}">${esc(periodLabel(p))}</option>`).join('');
  $('#loading').hidden=true;$('#b-csv').disabled=false;
  render();
}
const periods=()=>[...st.byPeriod.keys()].sort();
const sortRows=rows=>rows.sort((a,b)=>LINES.indexOf(a.line)-LINES.indexOf(b.line)||a.sourceRow-b.sourceRow);
const weekRows=()=>sortRows((st.byPeriod.get(st.period)||[]).slice());
const inLines=r=>!st.lines.size||st.lines.has(r.line);
const matchQ=(r,q)=>!q||K([r.article,r.description,r.order,r.act,r.originalACT,r.product,r.family,r.client,r.clientCode,r.instruction].join(' ')).includes(q);
const needsAct=r=>r.status==='missing'||r.status==='conflict';
function filtered(){
  const q=K(st.q);
  return weekRows().filter(r=>inLines(r)&&(st.done==='all'||r.completionStatus===st.done)
    &&(st.act==='all'||r.status===st.act||(st.act==='review'&&needsAct(r))||(st.act==='instructions'&&r.instruction))&&matchQ(r,q));
}
function catalogMerged(){
  const out=st.data.catalog.entries.filter(e=>!st.ov.has(K(e.article))).map(e=>({...e,manual:false}));
  for(const o of st.ov.values())out.push({article:o.article,act:o.act,instruction:o.instruction||'',product:o.product||'',row:'',manual:true,at:o.at});
  return out;
}
async function loadSeed(){
  const res=await fetch('data.json');if(!res.ok)throw Error('Dati iniziali non trovati.');
  if(!res.body)return res.json();
  const reader=res.body.getReader(),parts=[];let got=0;
  for(;;){const {done,value}=await reader.read();if(done)break;parts.push(value);got+=value.length;$('#load-n').textContent=(got/1048576).toFixed(1)+' MB ricevuti';}
  return JSON.parse(await new Blob(parts).text());
}
async function fetchAsset(id){return window.fbAsset(id);}

/* ---------- suggestions ---------- */
function suggest(article,seed){
  const a=K(article),rows=st.byArticle.get(a)||[],ref=seed||rows[0]||{};
  const score=new Map();const add=(act,w,why)=>{const k=K(act);if(!k||!Cantina.usable(k))return;const s=score.get(k)||{act:k,w:0,why};s.w+=w;score.set(k,s);};
  for(const r of rows)for(const c of r.catalogACTs||[])add(c,50,'nel catalogo per questo articolo');
  for(const r of rows)if(Cantina.usable(r.originalACT)&&!r.actReadWarning)add(r.originalACT,40,'scritto nel programma');
  const prod=K(ref.product),fam=K(ref.family);
  if(prod||fam)for(const r of st.records){if(!r.act||needsAct(r))continue;if(prod&&K(r.product)===prod)add(r.act,3,'stesso prodotto');else if(fam&&K(r.family)===fam)add(r.act,.3,'stessa famiglia');}
  const stem=a.replace(/[_\-]?\d+$/,'');
  if(stem.length>=6)for(const e of st.data.catalog.entries){const ea=K(e.article);if(ea!==a&&ea.startsWith(stem))add(e.act,8,'articoli simili');}
  return [...score.values()].sort((x,y)=>y.w-x.w).slice(0,5).map(s=>({...s,label:st.actInfo.get(s.act)?.label||''}));
}

/* ---------- render ---------- */
function render(){
  if(!st.data)return;
  renderBand();renderChips();
  for(const v of VIEWS)$('#v-'+v).hidden=st.view!==v;
  $$('.tab[data-v]').forEach(t=>t.classList.toggle('on',t.dataset.v===st.view));
  {const items=[...$$('.menu a')],m=items.find(a=>a.dataset.v===st.view);items.forEach(a=>a.classList.toggle('on',a===m));
   $('#more-btn').classList.toggle('on',!!m);$('#more-lbl').textContent=m?m.firstChild.textContent.trim():'Altro';}
  const withBar=['programma','assegnare','fabbisogno'].includes(st.view);
  $('#fbar').hidden=!withBar;$('#frow').hidden=st.view==='fabbisogno';
  $('#f-act').hidden=$('#f-done').hidden=st.view!=='programma';
  $('#f-act').value=st.act;$$('#f-done button').forEach(b=>b.classList.toggle('on',b.dataset.k===st.done));
  $('#f-reset').hidden=!(st.lines.size||st.q||st.act!=='all'||st.done!=='all');
  if(st.view==='programma')renderProgram();
  if(st.view==='assegnare')renderAssign();
  if(st.view==='fabbisogno')renderDemand();
  if(st.view==='articoli')renderCatalog();
  if(st.view==='equivalenti')renderEquiv();
  if(st.view==='modifiche')renderChanges();
  renderBell();
  const nAsg=new Set(st.records.filter(r=>needsAct(r)&&r.period>=st.period).map(r=>K(r.article))).size;
  $('#n-asg').hidden=!nAsg;$('#n-asg').textContent=nAsg;
  const seen=ls.get('seen','');const nu=st.events.filter(e=>e.at>seen&&e.counts?.total).length;$('#unread').hidden=!nu;$('#unread').textContent=nu;$('#unread2').hidden=!nu||st.view==='modifiche';$('#unread2').textContent=nu;
  const p=st.data.program,c=st.data.catalog;
  const sh=st.shared;
  $('#src').textContent=st.source==='local'?'Solo in questo browser · '+p.filename:sh?.source==='onedrive'&&st.source==='shared'?`Automatico da OneDrive · file salvato ${fmtDate(sh.sourceModifiedAt)}${st.events[0]&&st.events[0].at===sh.importedAt&&!st.events[0].counts?.total?' (nessuna riga cambiata)':''}${sh.lastCheckAt?' · controllato '+fmtDate(sh.lastCheckAt):''}`:(st.source==='shared'?'Caricato il ':'Dati del ')+fmtDate(p.importedAt)+' · '+p.filename;
  const old=sh?.lastCheckAt&&new Date(sh.lastCheckAt)<lastExpectedCheck()-20*60e3;
  if(old&&!$('#note').innerHTML)$('#note').innerHTML=`<div class="notice w">L'aggiornamento automatico non controlla OneDrive dal ${esc(fmtDate(sh.lastCheckAt))}. I dati potrebbero non essere gli ultimi.</div>`;
  $('#foot').textContent=`${num(p.records.length)} righe di programma da ${num(p.sheetCount)} fogli · ${num(c.entries.length)} articoli nel catalogo (${c.filename}) · ${st.ov.size} articoli assegnati a mano${cap.db?'':' (salvati solo su questo dispositivo)'}`;
}
function lineStats(rows){const m=new Map(LINES.map(l=>[l,{line:l,rows:0,n:0,l:0,d:0,miss:0}]));for(const r of rows){const x=m.get(r.line);if(!x)continue;x.rows++;const v=r.vol.liters||0;x.l+=v;if(r.completionStatus==='completed'){x.n++;x.d+=v;}if(needsAct(r))x.miss++;}return [...m.values()];}
function renderBand(){
  const ps=periods(),i=ps.indexOf(st.period),rows=weekRows(),sel=rows.filter(inLines);
  $('#wk-sel').value=st.period;$('#wk-prev').disabled=i<=0;$('#wk-next').disabled=i>=ps.length-1;
  $('#wk-title').textContent=st.period.endsWith('ND')?'Settimana da assegnare':'Settimana '+Number(st.period.split('-')[1]);
  $('#wk-range').textContent=weekRange(st.period)+(st.lines.size?' · '+[...st.lines].join(', '):'');
  let l=0,d=0,n=0,miss=0;for(const r of sel){const v=r.vol.liters||0;l+=v;if(r.completionStatus==='completed'){d+=v;n++;}if(needsAct(r))miss++;}
  $('#kpi').innerHTML=`<div><strong>${num(n)} / ${num(sel.length)}</strong>righe fatte</div><div><strong>${esc(hl(l))}</strong>aceto in programma</div><div><strong>${esc(hl(l-d))}</strong>ancora da produrre</div>${miss?`<div class="w"><strong><a href="#assegnare" style="color:inherit">${num(miss)}</a></strong>righe senza ACT sicuro</div>`:''}`;
  const stats=lineStats(rows).filter(x=>x.rows);
  $('#board').innerHTML=stats.length?stats.map(x=>`<button class="ln ${st.lines.has(x.line)?'on':''}" data-line="${x.line}" aria-pressed="${st.lines.has(x.line)}"><span class="t"><b>${x.line}</b><span class="h">${esc(hl(x.l))}</span></span><span class="mb" title="${x.n} righe fatte su ${x.rows}"><i style="width:${x.rows?(x.n/x.rows*100).toFixed(0):0}%"></i></span><small>${x.n}/${x.rows} fatte · ${esc(hl(x.l-x.d))} da fare${x.miss?` · <span class="miss">${x.miss} senza ACT</span>`:''}</small></button>`).join(''):'<p class="meta">Nessuna riga in questa settimana.</p>';
}
function renderChips(){
  const stats=lineStats(weekRows());
  $('#chips').innerHTML=`<button class="chip ${st.lines.size?'':'on'}" data-line="">Tutte le linee <span class="cnt">${num(weekRows().length)}</span></button>`+stats.map(x=>`<button class="chip ${st.lines.has(x.line)?'on':''}" data-line="${x.line}" aria-pressed="${st.lines.has(x.line)}" ${x.rows?'':'disabled style="opacity:.45"'}>${x.line} <span class="cnt">${x.rows}</span></button>`).join('');
}
function actCell(r){
  if(r.status==='missing')return `<button class="asg" data-assign="${esc(r.id)}">+ Assegna ACT</button>`;
  return `<span class="code">${esc(r.act)}</span><span class="sub">${esc(r.manualProduct||r.product||r.family||'')}</span>${r.status!=='conflict'&&window.Collegamenti?`<span class="avs">${Collegamenti.cell(r.act)}</span>`:''}${r.status==='conflict'?`<button class="asg" style="margin-top:4px" data-assign="${esc(r.id)}">Scegli ACT</button>`:''}`;
}
function tags(r){return `<span class="tag t-${r.status}">${ACT_LABEL[r.status]}</span>${r.instruction?'<span class="tag t-instr">Istruzioni</span>':''}${r.completionStatus==='completed'?'<span class="tag t-done">✓ Fatta</span>':''}`;}
function renderProgram(){
  const rows=filtered(),base=weekRows().filter(inLines);
  $('#p-meta').textContent=`${num(rows.length)} righe su ${num(base.length)} · ${st.lines.size?'linee '+[...st.lines].join(', '):'tutte le linee'}`;
  const pages=Math.max(1,Math.ceil(rows.length/PAGE));st.page=Math.min(st.page,pages);
  const vis=rows.slice((st.page-1)*PAGE,st.page*PAGE);
  $('#p-table').innerHTML=!rows.length?'<div class="empty">Nessuna riga con questi filtri. <button class="btn lnk" data-reset>Azzera filtri</button></div>':`<div class="scroll"><table class="stack"><thead><tr><th>Linea</th><th>DOP</th><th>Articolo</th><th>ACT · prodotto</th><th class="r">Pezzi</th><th class="r">hl</th><th>Stato</th><th></th></tr></thead><tbody>${vis.map(r=>`<tr class="${r.completionStatus==='completed'?'done':''}"><td><span class="code nw">${esc(r.line)}</span></td><td><span class="code nw">${esc(r.order||'—')}</span></td><td><div><span class="code">${esc(r.article)}</span><span class="sub">${esc(r.description)}</span>${r.client?`<span class="sub">${esc(r.client)}</span>`:''}</div></td><td><div>${actCell(r)}</div></td><td class="r">${num(r.bottles)}<span class="sub">${r.cases!=null?num(r.cases)+' '+esc(r.unit):''}</span></td><td class="r">${r.vol.liters!=null?nf2.format(r.vol.liters/100):'<span class="sub" title="'+esc(r.vol.reason)+'">n.d.</span>'}</td><td><div>${tags(r)}</div></td><td><button class="open" data-id="${esc(r.id)}" aria-label="Dettaglio ${esc(r.article)}" title="Dettaglio">⋯</button></td></tr>`).join('')}</tbody></table></div>${pager(st.page,pages,'pg')}`;
}
const pager=(p,n,k)=>n>1?`<div class="pager"><button class="btn sm" data-${k}="-1" ${p===1?'disabled':''}>‹ Precedenti</button><span class="meta" style="margin:0">Pagina ${p} di ${n}</span><button class="btn sm" data-${k}="1" ${p===n?'disabled':''}>Successive ›</button></div>`:'';
function renderAssign(){
  $$('#a-scope button').forEach(b=>b.classList.toggle('on',b.dataset.k===st.aScope));
  const q=K(st.q);
  const rows=st.records.filter(r=>needsAct(r)&&inLines(r)&&matchQ(r,q)&&(st.aScope==='all'||(st.aScope==='week'?r.period===st.period:r.period>=st.period)));
  const g=new Map();for(const r of rows){const a=K(r.article);if(!g.has(a))g.set(a,{article:r.article,rows:[],lines:new Set(),periods:new Set(),pieces:0,conflict:false});const x=g.get(a);x.rows.push(r);x.lines.add(r.line);x.periods.add(r.period);x.pieces+=r.bottles||0;if(r.status==='conflict')x.conflict=true;}
  const list=[...g.values()].sort((a,b)=>[...a.periods].sort()[0].localeCompare([...b.periods].sort()[0])||b.rows.length-a.rows.length);
  if(!list.length){$('#a-body').innerHTML='<div class="empty">Nessun articolo da assegnare con questi filtri. Ottimo lavoro.</div>';return;}
  const shown=list.slice(0,150);
  $('#a-body').innerHTML=`<p class="meta">${pl(list.length,'articolo','articoli')} in ${pl(rows.length,'riga','righe')}. Scrivi l'ACT o scegli un suggerimento, poi Salva: vale per tutte le righe di quell'articolo.</p><div class="scroll"><table class="stack"><thead><tr><th>Articolo</th><th>Dove</th><th class="r">Pezzi</th><th>Suggeriti</th><th>ACT</th></tr></thead><tbody>${shown.map(x=>{const r=x.rows[0],sg=suggest(x.article,r);const key=esc(K(x.article));return `<tr><td><div><span class="code">${esc(x.article)}</span><span class="sub">${esc(r.description)}</span>${r.product||r.family?`<span class="sub">${esc(r.product||r.family)}</span>`:''}${x.conflict?`<span class="tag t-conflict">Discordante: ${esc([r.originalACT,...r.catalogACTs].filter(Boolean).join(' / '))}</span>`:''}</div></td><td><div><span class="nw">${esc([...x.lines].join(', '))}</span><span class="sub">${esc([...x.periods].sort().map(wkShort).join(', '))} · ${pl(x.rows.length,'riga','righe')}</span></div></td><td class="r">${num(x.pieces)}</td><td><div class="sug">${sg.length?sg.slice(0,3).map(s=>`<button type="button" data-fill="${key}" data-act="${esc(s.act)}" title="${esc(s.why)}"><b>${esc(s.act)}</b>${esc(s.label)}</button>`).join(''):'<span class="sub">Nessuno</span>'}</div></td><td><div class="inl"><input id="in-${key}" list="act-list" aria-label="ACT per ${esc(x.article)}" placeholder="ACT…" value="${esc(x.conflict?r.act:'')}"><button class="btn sm pri" data-quick="${key}">Salva</button><button class="btn sm" data-more="${esc(r.id)}" title="Più opzioni">⋯</button></div></td></tr>`;}).join('')}</tbody></table></div>${list.length>150?`<p class="meta">Mostrati i primi 150 di ${num(list.length)}: usa la ricerca o le linee per restringere.</p>`:''}`;
}
function demandOf(rows){return CantinaDemand.summarize(st.dScope==='residuo'?rows.filter(r=>r.completionStatus!=='completed'):rows,st.dGroup);}
function renderDemand(){
  $$('#d-group button').forEach(b=>b.classList.toggle('on',b.dataset.k===st.dGroup));
  $$('#d-scope button').forEach(b=>b.classList.toggle('on',b.dataset.k===st.dScope));
  const s=demandOf(weekRows().filter(inLines)),max=Math.max(1,...s.groups.map(g=>g.liters));
  $('#d-body').innerHTML=`<div class="big"><div><strong>${esc(hl(s.totalLiters))}</strong>${st.lines.size?'linee '+esc([...st.lines].join(', ')):'tutte le linee'}${st.dScope==='residuo'?', solo da produrre':''}</div><div><strong>${num(s.computedRows)} / ${num(s.totalRows)}</strong>righe calcolate</div>${s.unassignedLiters>0?`<div><strong style="color:var(--warn)">${esc(hl(s.unassignedLiters))}</strong><a href="#assegnare">senza ACT sicuro</a></div>`:''}</div>
  ${s.groups.length?`<div class="hb">${s.groups.map(g=>`<div class="hr"><div><span class="code">${esc(g.label)}</span><span class="sub">${st.dGroup==='act'?esc(st.actInfo.get(K(g.label))?.label||g.family):esc(g.acts.join(' · ')||'ACT da verificare')} · ${esc(g.lines.join(', '))} · ${g.rows.length} righe</span></div><div class="tr"><i style="width:${(g.liters/max*100).toFixed(1)}%"></i></div><div class="r">${esc(hl(g.liters))}</div></div>`).join('')}</div>`:'<div class="empty">Nessun volume calcolabile per questa selezione.</div>'}
  ${s.uncomputed.length?`<details><summary>${s.uncomputed.length} righe senza volume calcolabile</summary><div class="scroll"><table><thead><tr><th>Linea</th><th>Articolo</th><th>Formato</th><th>Motivo</th></tr></thead><tbody>${s.uncomputed.map(u=>`<tr><td>${esc(u.record.line)}</td><td><span class="code">${esc(u.record.article)}</span><span class="sub">${esc(u.record.description)}</span></td><td>${esc(u.record.format||'—')}</td><td>${esc(u.reason)}</td></tr>`).join('')}</tbody></table></div></details>`:''}
  <p class="meta" style="margin-top:12px">Ettolitri = pezzi × capacità della confezione (letta dal formato e verificata con la descrizione) ÷ 100.</p>`;
}
function renderCatalog(){
  $$('#c-filter button').forEach(b=>b.classList.toggle('on',b.dataset.k===st.cFilter));
  const q=K(st.cq);let all=catalogMerged().filter(e=>(st.cFilter!=='instr'||e.instruction)&&(st.cFilter!=='manual'||e.manual)&&(!q||K([e.article,e.act,e.instruction,e.product,st.actInfo.get(K(e.act))?.label].join(' ')).includes(q)));
  all.sort((a,b)=>(b.manual-a.manual)||(a.manual?String(b.at).localeCompare(String(a.at)):0));
  const pages=Math.max(1,Math.ceil(all.length/50));st.cPage=Math.min(st.cPage,pages);const vis=all.slice((st.cPage-1)*50,st.cPage*50);
  $('#c-body').innerHTML=`<p class="meta">${num(all.length)} articoli · ${st.ov.size} assegnati a mano</p>${vis.length?`<div class="scroll"><table class="stack"><thead><tr><th>Articolo</th><th>ACT</th><th>Prodotto</th><th>Istruzioni speciali</th><th>Fonte</th><th></th></tr></thead><tbody>${vis.map(e=>{const n=(st.byArticle.get(K(e.article))||[]).length;return `<tr><td><div><span class="code">${esc(e.article)}</span>${n?`<span class="sub">${pl(n,'riga','righe')} nel programma</span>`:''}</div></td><td><span class="code">${esc(e.act||'—')}</span></td><td>${esc(e.product||st.actInfo.get(K(e.act))?.label||'')}</td><td>${esc(e.instruction||'')}</td><td>${e.manual?`<span class="tag t-manual">A mano</span><span class="sub">${esc(fmtDay(e.at))}</span>`:`<span class="sub">Excel, riga ${esc(e.row)}</span>`}</td><td><button class="btn sm" data-edit="${esc(e.article)}">Modifica</button></td></tr>`;}).join('')}</tbody></table></div>`:'<div class="empty">Nessun articolo trovato. <button class="btn lnk" id="c-new2">Aggiungilo come nuovo</button></div>'}${pager(st.cPage,pages,'cpg')}`;
}
function renderEquiv(){
  const q=K(st.eq);const list=(st.data.catalog.equivalents||[]).filter(e=>!q||K(e.text).includes(q));
  $('#e-body').innerHTML=list.length?list.map(e=>`<div class="ev"><div class="eqc">${e.codes.map(c=>`<span title="${esc(st.actInfo.get(c)?.label||'')}">${esc(c)}</span>`).join('')}</div><p class="meta" style="margin:8px 0 0">${esc(e.text)}</p></div>`).join(''):'<div class="empty">Nessuna equivalenza trovata.</div>';
}
function renderChanges(){
  if(!cap.db){$('#m-body').innerHTML='<div class="empty">Lo storico delle modifiche compare quando il collegamento ai dati condivisi è attivo.</div>';return;}
  const evs=st.events.filter(e=>e.counts?.total>0);
  if(!evs.length){$('#m-body').innerHTML='<div class="empty">Nessuna modifica registrata finora. Ogni volta che il file del programma cambia, qui trovi le righe nuove, cancellate, spostate, modificate e segnate fatte.</div>';return;}
  loadDiffs(evs,renderChanges);
  const act=mfActive();
  let html=`<div class="row2 mf-bar"><button class="btn ${st.mfOpen||act?'on':''}" id="m-filter" aria-expanded="${!!(st.mfOpen||act)}"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 5h18l-7 8v5l-4 2v-7L3 5Z" fill="currentColor"/></svg>Filtra${act?` <span class="cnt r">${act}</span>`:''}</button>${st.events.some(evUnread)?'<button class="btn" id="m-read">Segna tutto come letto</button>':''}</div>`;
  if(st.mfOpen||act)html+=mfPanel(evs);
  html+=evs.map(e=>evBlock(e,act||(st.openEvent?st.openEvent===e.id:e===evs[0]))).join('');
  $('#m-body').innerHTML=html;
}
/* filtri condivisi tra la sezione Modifiche e il pannello Notifiche */
function mfState(){return st.mf||=(st.mf={types:new Set(),line:'',week:''});}
function mfActive(){const f=mfState();return f.types.size+(f.line?1:0)+(f.week?1:0);}
function mfMatch(x){const f=mfState();if(f.types.size&&!f.types.has(x.type))return false;
  if(f.line&&x.after?.line!==f.line&&x.before?.line!==f.line)return false;
  if(f.week&&x.after?.period!==f.week&&x.before?.period!==f.week)return false;return true;}
function mfPanel(evs){
  const f=mfState(),tot={},weeks=new Set(),lines=new Set();
  for(const e of evs){for(const k of NT_ORDER)tot[k]=(tot[k]||0)+(e.counts[k]||0);const d=st.diffCache.get(e.id);if(d)for(const x of d.entries)for(const o of [x.before,x.after])if(o){if(o.period)weeks.add(o.period);if(o.line)lines.add(o.line);}}
  const wk=[...weeks].sort(),ln=LINES.filter(l=>lines.has(l)).concat([...lines].filter(l=>!LINES.includes(l)));
  return `<div class="mf-panel"><div><span class="mf-l">Tipo di modifica</span><div class="chips" role="group" aria-label="Tipo di modifica">${NT_ORDER.filter(k=>tot[k]).map(k=>`<button type="button" class="chip ${f.types.has(k)?'on':''}" data-nt="${k}" aria-pressed="${f.types.has(k)}">${esc(NT[k][0])} <span class="cnt">${num(tot[k])}</span></button>`).join('')}</div></div>
  <div class="mf-row"><label><span class="mf-l">Linea</span><select data-mf="line"><option value="">Tutte le linee</option>${ln.map(l=>`<option ${f.line===l?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
  <label><span class="mf-l">Settimana</span><select data-mf="week"><option value="">Tutte le settimane</option>${wk.map(w=>`<option value="${esc(w)}" ${f.week===w?'selected':''}>${esc(periodLabel(w))}</option>`).join('')}</select></label>
  ${mfActive()?'<button type="button" class="btn sm" data-mfreset>Azzera filtri</button>':''}</div></div>`;
}
function loadDiffs(evs,cb){for(const e of evs)if(e.diffId&&!st.diffCache.has(e.id)&&!st.diffLoading?.has(e.id)){(st.diffLoading||=new Set()).add(e.id);fetchAsset(e.diffId).then(d=>{st.diffCache.set(e.id,d);st.diffLoading.delete(e.id);cb();}).catch(()=>st.diffLoading.delete(e.id));}}
const volOf=o=>{if(!o)return null;try{return CantinaDemand.volume(o).liters;}catch{return null;}};
function hlSummary(list){
  let add=0,rem=0,chg=0,mv=0,done=0;
  for(const x of list){const b=volOf(x.before)||0,a=volOf(x.after)||0;
    if(x.type==='added')add+=a;else if(x.type==='removed')rem+=b;else if(x.type==='done')done+=a;else{chg+=a-b;if(x.type==='moved')mv+=a;}}
  const p=[];if(add)p.push(`<b class="k-added">+${esc(hl2(add))}</b> nuove`);if(rem)p.push(`<b class="k-removed">−${esc(hl2(rem))}</b> cancellate`);
  if(mv)p.push(`<b class="k-moved">${esc(hl2(mv))}</b> spostati`);if(Math.round(chg))p.push(`<b class="k-modified">${chg>0?'+':'−'}${esc(hl2(Math.abs(chg)))}</b> per quantità cambiate`);if(done)p.push(`<b class="k-done">${esc(hl2(done))}</b> prodotti (righe fatte)`);
  return p.length?`<p class="hl-sum">${p.join(' · ')}</p>`:'';
}
function evBlock(e,open,inNotif){
  const un=evUnread(e),d=st.diffCache.get(e.id),act=mfActive();
  let body='',sumHl='';
  if(d){const list=d.entries.filter(mfMatch).sort((p,q)=>NT_ORDER.indexOf(p.type)-NT_ORDER.indexOf(q.type));
    if(act&&!list.length&&!inNotif)return '';
    sumHl=hlSummary(list);
    if(open){const lim=st.ntMore?.has(e.id)?list.length:60;
      body=list.length?list.slice(0,lim).map(x=>ntRow(x,un)).join('')+(list.length>lim?`<button class="btn" type="button" data-ntmore="${esc(e.id)}">Mostra altre ${num(list.length-lim)}</button>`:''):'<p class="meta">Nessuna modifica con questi filtri.</p>';}
  }else if(open)body=e.diffId?'<p class="meta">Caricamento dei dettagli…</p>':'<p class="meta">Dettaglio non disponibile per questo aggiornamento.</p>';
  const sum=NT_ORDER.filter(k=>e.counts[k]).map(k=>`<span class="nc-t nc-${k}">${num(e.counts[k])} ${e.counts[k]===1?NT[k][2]:NT[k][1]}</span>`).join('');
  const tog=inNotif||act?'':`<button class="btn sm" type="button" data-ev="${esc(e.id)}">${open?'Nascondi le righe':'Mostra le righe'}</button>`;
  return `<section class="nt-ev"><div class="nt-evh"><h3>${esc(fmtDate(e.at))}${un?' <span class="cnt r">nuovo</span>':''}</h3><p class="meta">${e.auto?'Aggiornamento automatico':'Caricato a mano'}</p></div><div class="nt-sum">${sum}</div>${sumHl}${tog}${body}</section>`;
}

/* ---------- notifiche ---------- */
const evUnread=e=>e.at>ls.get('seen','')&&e.counts?.total>0;
function renderBell(){
  const un=st.events.filter(evUnread);const n=un.reduce((s,e)=>s+(e.counts.total||0),0);
  $('#n-bell').hidden=!n;$('#n-bell').textContent=n>999?'999+':n;$('#b-bell').classList.toggle('has',!!n);
  $('#b-bell').setAttribute('aria-label',n?`Notifiche: ${n} modifiche da leggere`:'Notifiche');
  if(!n){$('#nbanner').innerHTML='';}else{
    const c={};for(const e of un)for(const k of NT_ORDER)c[k]=(c[k]||0)+(e.counts[k]||0);
    const parts=NT_ORDER.filter(k=>c[k]).map(k=>`<b class="k-${k}">${num(c[k])} ${c[k]===1?NT[k][2]:NT[k][1]}</b>`);
    $('#nbanner').innerHTML=`<div class="nbanner" role="status"><p>Il programma è cambiato${un.length===1?' il '+esc(fmtDate(un[0].at)):' ('+un.length+' aggiornamenti)'}: ${parts.join(' · ')}.</p><button class="btn pri sm" id="nb-open">Vedi i dettagli</button></div>`;
  }
  if($('#dlg-notif').open)renderNotif();
  // carica in anticipo i dettagli delle modifiche non lette
  for(const e of un)if(e.diffId&&!st.diffCache.has(e.id)&&!st.diffLoading?.has(e.id)){(st.diffLoading||=new Set()).add(e.id);fetchAsset(e.diffId).then(d=>{st.diffCache.set(e.id,d);st.diffLoading.delete(e.id);if($('#dlg-notif').open)renderNotif();}).catch(()=>st.diffLoading.delete(e.id));}
}
function openNotif(){st.ntShow=st.events.some(evUnread)?'new':'all';renderNotif();$('#dlg-notif').showModal();$('#nt-body').scrollTop=0;}
function ntRow(x,unread){
  const a=x.after,b=x.before,r=a||b,v=(o,k)=>o?.[k]??'';
  const show=(k,o)=>{const val=o[k];if(k==='period')return periodLabel(String(val||''));if(k==='cases'||k==='bottles')return num(val);if(k==='completionStatus')return val==='completed'?'Fatta':val==='planned'?'Da fare':'—';return String(val??'')||'—';};
  const info=[['Linea',v(r,'line')],['Settimana',r.period?periodLabel(r.period):''],['Aceto',hl2(volOf(r))],['Formato',v(r,'format')],['ACT',v(r,'originalACT')],['Prodotto',v(r,'product')],['Cliente',v(r,'client')]].filter(p=>p[1]&&p[1]!=='—');
  let what='';
  if(x.type==='moved'){
    const from=`${esc(periodLabel(String(b.period||'')))} · ${esc(b.line||'—')}`,to=`${esc(periodLabel(String(a.period||'')))} · ${esc(a.line||'—')}`;
    what=`<div class="mv"><span>${from}</span><b aria-label="spostata a">→</b><span>${to}</span></div>`;
  }
  const flds=(x.fields||[]).filter(k=>(x.type==='modified'||(x.type==='moved'&&k!=='period'&&k!=='line'))&&k!=='cases'&&k!=='bottles');
  let rowsCh=flds.map(k=>`<dt>${esc(FLD[k]||k)}</dt><dd><span class="was">${esc(show(k,b))}</span> → <span class="now">${esc(show(k,a))}</span></dd>`);
  if(a&&b&&(x.type==='modified'||x.type==='moved')){const vb=volOf(b),va=volOf(a);if(vb!==va&&(vb!=null||va!=null)){const dl=(va||0)-(vb||0);rowsCh.unshift(`<dt>Aceto</dt><dd><span class="was">${esc(hl2(vb))}</span> → <span class="now">${esc(hl2(va))}</span>${vb!=null&&va!=null?` <b class="${dl>0?'k-added':'k-removed'}">(${dl>0?'+':'−'}${esc(hl2(Math.abs(dl)))})</b>`:''}</dd>`);}}
  if(rowsCh.length)what+=`<dl>${rowsCh.join('')}</dl>`;
  const rec=a&&st.records.find(q=>K(q.order)===K(a.order)&&K(q.article)===K(a.article)&&q.line===a.line&&q.period===a.period);
  const ctx=x.type==='moved'?info.filter(p=>p[0]!=='Linea'&&p[0]!=='Settimana'):info;
  return `<article class="nc nc-${x.type} ${unread?'unread':''}"><div class="nc-h"><div><span class="code">${esc(v(r,'article')||'—')}</span><span class="sub">${esc(v(r,'order')?r.order+' · ':'')}${esc(v(r,'description'))}</span></div><span class="nc-t">${esc(NT[x.type][0])}</span></div>${what}<dl>${ctx.map(p=>`<dt>${esc(p[0])}</dt><dd>${esc(p[1])}</dd>`).join('')}</dl>${rec?`<button class="btn sm lnk" style="margin-top:6px;padding:0" data-row="${esc(rec.id)}">Apri la riga nel programma</button>`:''}</article>`;
}
function renderNotif(){
  const show=st.ntShow||'new';
  $$('#nt-show button').forEach(bn=>bn.classList.toggle('on',bn.dataset.ns===show));
  if(!cap.db){$('#nt-types').innerHTML='';$('#nt-body').innerHTML='<div class="empty">Le notifiche compaiono quando il collegamento ai dati condivisi è attivo.</div>';return;}
  const evs=st.events.filter(e=>e.counts?.total>0&&(show==='all'||evUnread(e)));
  $('#nt-types').innerHTML=evs.length?mfPanel(evs):'';
  $('#nt-read').hidden=!st.events.some(evUnread);
  if(!evs.length){$('#nt-body').innerHTML=`<div class="empty">${show==='new'?'Nessuna modifica da leggere. <button class="btn lnk" type="button" data-ns="all">Mostra le precedenti</button>':'Nessuna modifica registrata finora. Ogni volta che il file del programma cambia, qui trovi le righe nuove, cancellate, spostate, modificate e segnate fatte.'}</div>`;return;}
  loadDiffs(evs,()=>{if($('#dlg-notif').open)renderNotif();});
  $('#nt-body').innerHTML=evs.map(e=>evBlock(e,true,true)).join('');
}
function mfRefresh(){if($('#dlg-notif').open)renderNotif();if(st.view==='modifiche')renderChanges();}
document.addEventListener('change',e=>{const k=e.target.dataset?.mf;if(!k)return;mfState()[k]=e.target.value;mfRefresh();});
function markRead(){ls.set('seen',st.events[0]?.at||'');render();}

/* ---------- detail ---------- */
function openDetail(id){
  const r=st.records.find(x=>x.id===id);if(!r)return;
  const pair=(t,v)=>`<div><dt>${esc(t)}</dt><dd>${esc(v||'—')}</dd></div>`;
  $('#detail').innerHTML=`<header><div><p class="meta" style="margin:0">${esc(r.line)} · ${esc(periodLabel(r.period))}</p><h2>${esc(r.article)}</h2><p style="margin:2px 0 0">${esc(r.description)}</p></div><button class="btn" data-close>Chiudi</button></header>
  <div class="box ${r.completionStatus==='completed'?'d':''}"><b>${r.completionStatus==='completed'?'✓ Produzione completata':r.completionStatus==='planned'?'Da produrre':'Stato non disponibile'}</b><p>${r.completionStatus==='completed'?'Riga verde nel programma Excel'+(r.completionCells?.length?' (celle '+esc(r.completionCells.join(', '))+')':'')+'.':r.completionStatus==='planned'?'La riga non è segnata in verde nel programma.':'Colori non leggibili in questo caricamento.'}</p></div>
  <div class="box ${needsAct(r)?'w':r.status==='manual'?'m':''}"><div class="row2" style="justify-content:space-between"><div><b class="code">${esc(r.act||'ACT non disponibile')}</b> <span class="tag t-${r.status}">${ACT_LABEL[r.status]}</span></div><button class="btn sm ${needsAct(r)?'pri':''}" data-assign="${esc(r.id)}">${needsAct(r)?'Assegna ACT':'Modifica ACT'}</button></div><p>${esc(r.reason)}${r.status==='conflict'?' Dal catalogo: '+esc(r.catalogACTs.join(' / ')||'nessun ACT valido')+'.':''}</p></div>
  ${r.act&&r.status!=='conflict'&&window.Collegamenti?Collegamenti.detail(r.act):''}
  ${r.instruction?`<div class="box i"><b>Istruzioni speciali</b><p>${esc(r.instruction)}</p></div>`:''}
  ${r.actReadWarning?`<div class="box w"><b>Campo ACT da controllare</b><p>${esc(r.actReadWarning)}</p></div>`:''}
  ${r.quantityWarning?`<div class="box w"><b>Quantità da controllare</b><p>${esc(r.quantityWarning)}</p></div>`:''}
  ${r.weekCell&&r.week&&r.weekCell!==r.week?`<div class="box w"><b>Settimana da controllare</b><p>Il foglio indica la settimana ${r.week}, la cella A${r.sourceRow} indica ${r.weekCell}.</p></div>`:''}
  <dl class="grid">${pair('Ordine di produzione',r.order)}${pair('Ordine cliente',r.salesOrder)}${pair('Cliente',[r.client,r.clientCode].filter(Boolean).join(' · '))}${pair('Prodotto',r.manualProduct||[r.family,r.product].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' · '))}${pair('Formato',r.format)}${pair('Confezioni',r.cases!=null?num(r.cases)+' '+r.unit:'')}${pair('Pezzi',num(r.bottles))}${pair('Aceto',r.vol.liters!=null?hl2(r.vol.liters):r.vol.reason)}${pair('Data inizio',r.inputDate)}${pair('ACT scritto nel programma',r.originalACT||'(vuoto)')}</dl>
  ${r.notes?.length?`<p><b>Note dal programma</b><br>${r.notes.map(n=>esc(n.value)+' <span class="sub" style="display:inline">('+esc(n.column)+r.sourceRow+')</span>').join('<br>')}</p>`:''}
  <p class="meta">Origine: foglio ${esc(r.sheet)}, riga ${r.sourceRow}, ACT in colonna ${esc(r.actColumn)}${r.catalogRows.length?' · catalogo righe '+r.catalogRows.join(', '):''}.</p>`;
  $('#dlg-detail').showModal();
}

/* ---------- article / ACT editor ---------- */
const docId=a=>K(a).replace(/[^A-Z0-9_\-.:@+]/g,c=>'~'+c.charCodeAt(0).toString(16));
function openArt({article='',record=null,isNew=false}={}){
  const a=K(article),o=st.ov.get(a),cat=st.data.catalog.entries.filter(e=>K(e.article)===a),rows=st.byArticle.get(a)||[],r=record||rows[0]||null;
  st.artCtx={isNew,record:r};
  $('#art-kicker').textContent=isNew?'Catalogo articoli':r?`${r.line} · ${periodLabel(r.period)}`:'Catalogo articoli';
  $('#art-title').textContent=isNew?'Nuovo articolo':o?'Modifica ACT assegnato':r&&needsAct(r)?'Assegna ACT':'Modifica articolo';
  $('#art-code').value=article;$('#art-code').readOnly=!isNew;
  $('#art-act').value=o?.act||(r&&!needsAct(r)?r.act:'')||(cat.find(e=>Cantina.usable(e.act))?.act||'');
  $('#art-prod').value=o?.product||r?.product||r?.family||'';
  $('#art-instr').value=o?.instruction??(cat.map(e=>e.instruction).filter(Boolean)[0]||'');
  $('#art-del').hidden=!o;$('#art-err').textContent='';
  artInfo();artSuggest();actHint();
  $('#dlg-art').showModal();
  setTimeout(()=>(isNew?$('#art-code'):$('#art-act')).focus(),30);
}
function artInfo(){
  const a=K($('#art-code').value),rows=st.byArticle.get(a)||[],r=st.artCtx.record&&K(st.artCtx.record.article)===a?st.artCtx.record:rows[0];
  const cat=st.data.catalog.entries.filter(e=>K(e.article)===a);const todo=rows.filter(x=>x.completionStatus!=='completed').length;
  let h='';
  if(r)h+=`<div class="box"><b>${esc(r.description)}</b><p>${pl(rows.length,'riga','righe')} nel programma (${todo} da fare)${r.product||r.family?' · '+esc(r.product||r.family):''}</p></div>`;
  if(r?.status==='conflict')h+=`<div class="box w"><b>ACT discordante</b><p>Nel programma: ${esc(r.originalACT||'vuoto')} · nel catalogo: ${esc(r.catalogACTs.join(' / ')||'nessuno')}. Scegli quello giusto.</p></div>`;
  if(st.artCtx.isNew&&a&&cat.length&&!st.ov.has(a))h+=`<div class="box i"><b>Articolo già nel catalogo</b><p>Nel file Excel ha ACT ${esc(cat.map(e=>e.act).join(' / ')||'vuoto')}. Salvando, la tua assegnazione ha la precedenza.</p></div>`;
  if(st.artCtx.isNew&&a&&!rows.length&&!cat.length)h+=`<p class="meta">Articolo nuovo: non compare ancora nel programma. Quando arriverà, avrà già il suo ACT.</p>`;
  $('#art-info').innerHTML=h;
}
function artSuggest(){
  const a=$('#art-code').value,sg=a?suggest(a,st.artCtx.record):[];
  $('#art-sug-wrap').hidden=!sg.length;
  $('#art-sug').innerHTML=sg.map(s=>`<button type="button" data-pick="${esc(s.act)}" title="${esc(s.why)}"><b>${esc(s.act)}</b>${esc(s.label)} <span class="sub" style="display:inline">· ${esc(s.why)}</span></button>`).join('');
}
function actHint(){
  const v=K($('#art-act').value),i=st.actInfo.get(v);
  $('#art-act-hint').textContent=!v?'Scrivi o scegli dall\'elenco degli ACT già usati.':i?(i.label?'Prodotto: '+i.label:'ACT presente nel catalogo.'):'ACT nuovo: non è ancora usato da nessun articolo. Controlla che sia scritto bene.';
}
async function writeOv(article,o){
  const a=K(article),prev=st.ov.get(a)||null;
  if(o)st.ov.set(a,o);else st.ov.delete(a);
  rebuild();render();
  try{
    if(cap.db){const ref=cap.db.doc('articoli/'+docId(a));if(o)await ref.set(o);else await ref.delete();}
    else ls.set('overrides',[...st.ov.values()]);
    return prev;
  }catch(e){
    if(prev)st.ov.set(a,prev);else st.ov.delete(a);rebuild();render();
    throw Error(e?.code==='invalid_argument'?'Non hai il permesso di salvare: solo il proprietario e gli editor possono assegnare gli ACT.':e?.code==='quota_exceeded'?'Spazio esaurito per gli articoli salvati.':'Salvataggio non riuscito, riprova.');
  }
}
async function assign(article,act,extra={},silent){
  const a=K(article),A=K(act);
  if(!a)throw Error('Manca il codice articolo.');
  if(!/^[A-Z0-9][A-Z0-9_.\-]*$/.test(A))throw Error('L\'ACT può contenere solo lettere, numeri, _ . e -.');
  const old=st.ov.get(a);
  const o={article:a,act:A,product:(extra.product??old?.product??'').trim(),instruction:(extra.instruction??old?.instruction??'').trim(),at:new Date().toISOString()};
  const prev=await writeOv(a,o);
  const n=(st.byArticle.get(a)||[]).length;
  if(!silent)toast(`${a} → ${A}${n?` · ${pl(n,'riga aggiornata','righe aggiornate')}`:''}${cap.db?'':' (solo su questo dispositivo)'}`,'Annulla',()=>writeOv(a,prev).catch(e=>toast(e.message)));
}
$('#art-form').addEventListener('submit',async e=>{
  e.preventDefault();const btn=$('#art-save');btn.disabled=true;
  try{await assign($('#art-code').value,$('#art-act').value,{product:$('#art-prod').value,instruction:$('#art-instr').value});$('#dlg-art').close();}
  catch(err){$('#art-err').textContent=err.message;}finally{btn.disabled=false;}
});
$('#art-del').addEventListener('click',async()=>{const a=K($('#art-code').value);try{const prev=await writeOv(a,null);$('#dlg-art').close();toast(`Assegnazione di ${a} rimossa: torna l'ACT del file Excel.`,'Annulla',()=>writeOv(a,prev).catch(e=>toast(e.message)));}catch(err){$('#art-err').textContent=err.message;}});
$('#art-code').addEventListener('input',()=>{artInfo();artSuggest();});
$('#art-act').addEventListener('input',actHint);
$('#art-sug').addEventListener('click',e=>{const b=e.target.closest('[data-pick]');if(b){$('#art-act').value=b.dataset.pick;actHint();$('#art-act').focus();}});

/* ---------- print & csv ---------- */
async function save(filename,data){
  if(!cap.downloads){toast('Il salvataggio dei file non è disponibile.');return;}
  try{await cap.downloads.save({filename,data});}catch(e){if(e?.code!=='declined')toast('File non salvato: '+(e?.message||'errore'));}
}
const fileTag=()=>`W${st.period.split('-')[1]}_${st.period.split('-')[0]}${st.lines.size?'_'+[...st.lines].join('-'):''}`;
function csv(){
  const cell=v=>{const s=String(v??'');return /[";\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  const head=['Settimana','Linea','Fatta','DOP','Articolo','Descrizione','Cliente','Famiglia','Prodotto','ACT','Stato ACT','Formato','Unità','Confezioni','Pezzi','Ettolitri','Istruzioni','Foglio','Riga'];
  const lines=filtered().map(r=>[r.period,r.line,r.completionStatus==='completed'?'sì':'no',r.order,r.article,r.description,r.client,r.family,r.manualProduct||r.product,r.act,ACT_LABEL[r.status],r.format,r.unit,r.cases,r.bottles,r.vol.liters!=null?String(Math.round(r.vol.liters)/100).replace('.',','):'',r.instruction,r.sheet,r.sourceRow].map(cell).join(';'));
  return '﻿'+[head.join(';'),...lines].join('\r\n');
}

/* ---------- upload ---------- */
let xlsxReady=null;
function loadXLSX(){
  if(window.XLSX)return Promise.resolve(window.XLSX);
  return xlsxReady||(xlsxReady=new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';sc.onload=()=>res(window.XLSX);sc.onerror=()=>{xlsxReady=null;rej(Error('Non riesco a caricare il lettore Excel. Controlla la connessione e riprova.'));};document.head.appendChild(sc);}));
}
const pause=()=>new Promise(r=>setTimeout(r,30));
async function parseFile(file,kind){
  if(file.size>35*1048576)throw Error('Il file supera 35 MB.');
  if(!/\.(xlsx|xlsm|xls)$/i.test(file.name))throw Error('Scegli un file Excel (.xlsx, .xlsm o .xls).');
  const XLSX=await loadXLSX();const buf=await file.arrayBuffer();await pause();
  const book=XLSX.read(buf,{type:'array',cellDates:true,cellNF:false,cellStyles:kind==='program',bookVBA:false});
  return kind==='program'?Cantina.parseProgram(book,XLSX,file.name,null,{stylesRead:true}):Cantina.parseCatalog(book,XLSX,file.name);
}
async function doImport(){
  const pf=$('#up-prog').files[0],cf=$('#up-cat').files[0],msg=$('#up-msg'),bar=$('#up-bar');
  if(!pf&&!cf){msg.textContent='Scegli almeno un file.';return;}
  $('#up-go').disabled=true;bar.hidden=false;const setP=p=>bar.firstElementChild.style.width=(p*100).toFixed(0)+'%';
  try{
    let program=null,catalog=null;
    if(pf){msg.textContent='Lettura del programma… (qualche secondo, la pagina resta ferma)';setP(.2);program=await parseFile(pf,'program');setP(.7);}
    if(cf){msg.textContent='Lettura del catalogo articoli…';catalog=await parseFile(cf,'catalog');}
    setP(.85);
    const next={version:1,program:program||st.data.program,catalog:catalog||st.data.catalog,seededAt:new Date().toISOString()};
    const diff=program?CantinaDiff.comparePrograms(st.data.program,program):null;
    if(cap.db&&cap.assets){
      msg.textContent='Salvataggio per tutti…';
      const up=async(obj,name)=>(await cap.assets.upload(new File([JSON.stringify(obj)],name,{type:'application/json'}))).id;
      const cur=(await cap.db.doc('stato/corrente').get()).data()||{};
      const programId=program?await up(program,'programma.json'):cur.programId||'';
      const catalogId=catalog?await up(catalog,'catalogo.json'):cur.catalogId||'';
      const diffId=diff&&diff.counts.total?await up(diff,'modifiche.json'):'';
      const at=new Date().toISOString();
      await cap.db.doc('stato/corrente').set({...cur,programId,catalogId,importedAt:at,programFile:next.program.filename,catalogFile:next.catalog.filename,rows:next.program.records.length,source:'manuale',diffPending:false,prevProgramId:cur.programId||''});
      await cap.db.collection('modifiche').doc(at.replace(/[^0-9]/g,'')).set({at,file:program?program.filename:'',catalogFile:catalog?catalog.filename:'',counts:diff?diff.counts:{total:0},diffId});
      st.sharedAt=at;setData(next,'shared');
    }else setData(next,'local');
    setP(1);msg.textContent='';$('#dlg-up').close();$('#up-form').reset();
    toast((diff?`Programma aggiornato: ${diff.counts.added} aggiunte, ${diff.counts.removed} tolte, ${diff.counts.moved} spostate, ${diff.counts.modified} modificate.`:'Catalogo aggiornato.')+(cap.db&&cap.assets?'':' Solo in questa finestra.'));
  }catch(e){msg.textContent=e?.code==='invalid_argument'?'Solo il proprietario e gli editor possono caricare un nuovo programma.':e.message||'Importazione non riuscita.';}
  finally{$('#up-go').disabled=false;bar.hidden=true;setP(0);}
}

/* ---------- shared data ---------- */
async function applyShared(d){
  st.shared=d;
  if(!d?.programId){render();return;}
  if(d.importedAt!==st.sharedAt){
    try{const [program,catalog]=await Promise.all([fetchAsset(d.programId),d.catalogId?fetchAsset(d.catalogId):(st.seed||st.data).catalog]);st.sharedAt=d.importedAt;setData({version:1,program,catalog,seededAt:d.importedAt},'shared');}
    catch{$('#note').innerHTML=`<div class="notice w">Non riesco a scaricare l'ultimo programma condiviso: mostro i dati del ${esc(fmtDate(st.data.program.importedAt))}.</div>`;return;}
  }else render();
  if(d.diffPending&&cap.assets)recordDiff(d).catch(e=>toast('Non riesco a calcolare le modifiche del programma: '+(e?.message||e)+'. Riprova ricaricando la pagina.'));
}
let diffBusy=false;
async function recordDiff(d){
  if(diffBusy)return;diffBusy=true;
  try{
    const before=d.prevProgramId?await fetchAsset(d.prevProgramId):st.seed?.program;const after=st.data.program;
    if(!before)return;
    const diff=CantinaDiff.comparePrograms(before,after);
    const diffId=diff.counts.total?(await cap.assets.upload(new File([JSON.stringify(diff)],'modifiche.json',{type:'application/json'}))).id:'';
    const cur=await cap.db.doc('stato/corrente').get();
    if(!cur.exists||cur.data().importedAt!==d.importedAt||!cur.data().diffPending)return;
    await cap.db.collection('modifiche').doc(d.importedAt.replace(/[^0-9]/g,'')).set({at:d.importedAt,file:d.programFile||after.filename,catalogFile:'',counts:diff.counts,diffId,auto:d.source==='onedrive'});
    await cap.db.doc('stato/corrente').update({diffPending:false});
  }finally{diffBusy=false;}
}
function appIcon(){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  g.fillStyle='#1a5fb4';g.beginPath();g.roundRect(8,8,240,240,48);g.fill();
  g.fillStyle='#fff';const bar=(x,y,w,a)=>{g.globalAlpha=a;g.beginPath();g.roundRect(x,y,w,26,13);g.fill();};
  bar(56,64,144,1);bar(56,115,100,.85);bar(56,166,126,.7);g.globalAlpha=1;
  return c.toDataURL('image/png');
}
async function setupInstall(use){
  try{
    const desk=await use('desktop');if(!desk)return;
    if(desk.window){ // dentro l'app installata: icona e finestra a tutto schermo
      desk.app?.dock?.setIcon(appIcon()).catch(()=>{});
      const full=()=>desk.window.place({anchor:'center',margin:0,width:screen.availWidth,height:screen.availHeight}).catch(()=>{});
      full();setTimeout(full,1500);
      return;
    }
    const ins=desk.install;if(!ins)return;
    const st0=await ins.state();const b=$('#b-install');
    if(st0==='available'){b.textContent='Installa come app';b.hidden=false;b.onclick=async()=>{try{const r=await ins.request();if(r==='installed'){b.hidden=true;toast("App installata: la trovi sul desktop e nel menu Start.");}}catch{toast("Installazione non riuscita. Apri questa pagina dall'app Claude per computer.");}};}
    else if(st0==='installed'&&ins.open){b.textContent="Apri l'app";b.hidden=false;b.onclick=()=>ins.open();}
  }catch{}
}
async function connect(){
  const use=n=>window.claude?.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
  const [db,assets,downloads]=await Promise.all([use('db'),use('assets'),use('downloads')]);
  cap.db=db;cap.assets=assets;cap.downloads=downloads;
  setupInstall(use);
  $('#up-where').textContent=db&&assets?'Il nuovo programma sarà visibile a tutti quelli che aprono questa pagina.':'Da questa vista l\'aggiornamento resta solo in questa finestra.';
  if(!db){for(const o of ls.get('overrides',[]))if(o?.article&&o?.act)st.ov.set(K(o.article),o);rebuild();render();return;}
  const timer=setTimeout(()=>{$('#note').innerHTML='<div class="notice">I dati condivisi non rispondono ancora: mostro la copia inclusa nella pagina.</div>';},10000);
  db.doc('stato/corrente').onSnapshot(s=>{if(!s.metadata.fromCache){clearTimeout(timer);$('#note').innerHTML='';}if(s.exists)applyShared(s.data());},()=>clearTimeout(timer));
  window.Collegamenti?.start(db,()=>{if(st.data&&!document.activeElement?.matches?.('input,textarea'))render();});
  db.collection('modifiche').orderBy('at','desc').limit(40).onSnapshot(s=>{st.events=s.docs.map(d=>({id:d.id,...d.data()}));render();},()=>{});
  db.collection('articoli').onSnapshot(s=>{const m=new Map();for(const d of s.docs){const o=d.data();if(o?.article&&o?.act)m.set(K(o.article),o);}st.ov=m;rebuild();render();},()=>{});
}

/* ---------- events ---------- */
function toggleLine(l){const was=st.lines.has(l);st.lines.clear();if(l&&!was)st.lines.add(l);st.page=1;saveFilters();render();}
function goWeek(p){if(!p)return;st.period=p;st.page=1;render();}
$$('.menu a').forEach(a=>a.addEventListener('click',()=>{$('#more').open=false;}));
document.addEventListener('click',e=>{if(!e.target.closest('#more'))$('#more').open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#more').open){$('#more').open=false;$('#more-btn').focus();}});

/* ---------- aspetto: temi e colori (salvati in questo browser) ---------- */
const ACCENTS=[['#1a5fb4','Blu ufficio'],['#0f766e','Verde petrolio'],['#7a1f3d','Bordeaux'],['#6b3fa0','Viola'],['#c2410c','Arancio'],['#374151','Grafite'],['#0369a1','Azzurro'],['#4d7c0f','Verde oliva']];
const DONES=[['#1e7a46','Verde'],['#15803d','Verde vivo'],['#0e7490','Turchese'],['#1d4ed8','Blu'],['#a16207','Giallo ocra'],['#6b7280','Grigio']];
const PRESETS=[
  {id:'ufficio',name:'Ufficio',mode:'auto',accent:'#1a5fb4',done:'#1e7a46'},
  {id:'chiaro',name:'Chiaro classico',mode:'light',accent:'#1a5fb4',done:'#1e7a46'},
  {id:'notte',name:'Notte',mode:'dark',accent:'#1a5fb4',done:'#1e7a46'},
  {id:'cantina',name:'Cantina',mode:'light',accent:'#7a1f3d',done:'#4d7c0f'},
  {id:'petrolio',name:'Petrolio',mode:'light',accent:'#0f766e',done:'#15803d'},
  {id:'grafite',name:'Grafite',mode:'dark',accent:'#374151',done:'#0e7490'},
];
const THEME0={mode:'auto',accent:'#1a5fb4',done:'#1e7a46',size:'1'};
let theme={...THEME0,...ls.get('theme',{})};
const lum=hex=>{const n=parseInt(hex.slice(1),16),c=[n>>16,(n>>8)&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*c[0]+.7152*c[1]+.0722*c[2];};
function applyTheme(){
  const r=document.documentElement.style,a=theme.accent,d=theme.done;
  r.colorScheme=theme.mode==='light'?'light':theme.mode==='dark'?'dark':'';
  if(a===THEME0.accent){['--blue','--bluebg','--onblue'].forEach(k=>r.removeProperty(k));}
  else{
    r.setProperty('--blue',`light-dark(${a},color-mix(in srgb,${a} 55%,white))`);
    r.setProperty('--bluebg',`light-dark(color-mix(in srgb,${a} 11%,white),color-mix(in srgb,${a} 26%,#14171c))`);
    r.setProperty('--onblue',lum(a)>.35?'light-dark(#111,#0d1520)':'light-dark(#fff,#0d1520)');
  }
  if(d===THEME0.done){['--done','--donebg','--donerow'].forEach(k=>r.removeProperty(k));}
  else{
    r.setProperty('--done',`light-dark(color-mix(in srgb,${d} 85%,black),color-mix(in srgb,${d} 55%,white))`);
    r.setProperty('--donebg',`light-dark(color-mix(in srgb,${d} 10%,white),color-mix(in srgb,${d} 20%,#14171c))`);
    r.setProperty('--donerow',`light-dark(color-mix(in srgb,${d} 17%,white),color-mix(in srgb,${d} 30%,#14171c))`);
  }
  if(theme.size==='1')r.removeProperty('--zoom');else r.setProperty('--zoom',theme.size);
}
function setTheme(p){theme={...theme,...p};ls.set('theme',theme);applyTheme();renderTheme();}
function renderTheme(){
  const pv=p=>{const bg=p.mode==='dark'?'#14171c':'#ffffff';return `<span class="pv"><i style="background:${bg}"></i><i style="background:${p.accent}"></i><i style="background:color-mix(in srgb,${p.done} ${p.mode==='dark'?30:17}%,${bg})"></i></span>`;};
  $('#th-presets').innerHTML=PRESETS.map(p=>`<button type="button" class="tp ${p.mode===theme.mode&&p.accent===theme.accent&&p.done===theme.done?'on':''}" data-preset="${p.id}">${pv(p)}<b>${esc(p.name)}</b></button>`).join('');
  $$('#th-mode button').forEach(b=>b.classList.toggle('on',b.dataset.mode===theme.mode));
  $$('#th-size button').forEach(b=>b.classList.toggle('on',b.dataset.size===theme.size));
  const sw=(list,cur,key)=>list.map(([c,n])=>`<button type="button" style="background:${c}" title="${esc(n)}" aria-label="${esc(n)}" aria-pressed="${c===cur}" class="${c===cur?'on':''}" data-${key}="${c}"></button>`).join('')+`<label title="Scegli un colore qualsiasi"><input type="color" value="${cur}" data-pick="${key}"> Altro colore</label>`;
  $('#th-accent').innerHTML=sw(ACCENTS,theme.accent,'accent');
  $('#th-done').innerHTML=sw(DONES,theme.done,'done');
}
applyTheme();
$('#b-theme').addEventListener('click',()=>{renderTheme();$('#dlg-theme').showModal();});
$('#dlg-theme').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.preset){const p=PRESETS.find(x=>x.id===b.dataset.preset);setTheme({mode:p.mode,accent:p.accent,done:p.done});}
  else if(b.dataset.mode)setTheme({mode:b.dataset.mode});
  else if(b.dataset.size)setTheme({size:b.dataset.size});
  else if(b.dataset.accent)setTheme({accent:b.dataset.accent});
  else if(b.dataset.done)setTheme({done:b.dataset.done});
  else if(b.id==='th-reset'){theme={...THEME0};ls.set('theme',theme);applyTheme();renderTheme();toast('Tema iniziale ripristinato.');}
});
$('#dlg-theme').addEventListener('input',e=>{const k=e.target.dataset?.pick;if(!k)return;theme={...theme,[k]:e.target.value};ls.set('theme',theme);applyTheme();});
$('#dlg-theme').addEventListener('change',e=>{if(e.target.dataset?.pick)renderTheme();});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);st.view=VIEWS.includes(h)?h:'programma';render();});
$('#wk-sel').addEventListener('change',e=>goWeek(e.target.value));
$('#wk-prev').addEventListener('click',()=>{const p=periods();goWeek(p[p.indexOf(st.period)-1]);});
$('#wk-next').addEventListener('click',()=>{const p=periods();goWeek(p[p.indexOf(st.period)+1]);});
$('#wk-now').addEventListener('click',()=>{const t=todayPeriod();st.byPeriod.has(t)?goWeek(t):toast('La settimana corrente non è nel programma.');});
$('#board').addEventListener('click',e=>{const b=e.target.closest('[data-line]');if(b)toggleLine(b.dataset.line);});
$('#chips').addEventListener('click',e=>{const b=e.target.closest('[data-line]');if(b)toggleLine(b.dataset.line);});
let qT;$('#q').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{st.q=e.target.value;st.page=1;render();},120);});
$('#f-act').addEventListener('change',e=>{st.act=e.target.value;st.page=1;saveFilters();render();});
$('#f-done').addEventListener('click',e=>{const b=e.target.closest('button');if(b){st.done=b.dataset.k;st.page=1;saveFilters();render();}});
function resetFilters(){st.lines.clear();st.q='';$('#q').value='';st.act='all';st.done='all';st.page=1;saveFilters();render();}
$('#f-reset').addEventListener('click',resetFilters);
for(const [id,k] of [['#d-group','dGroup'],['#d-scope','dScope'],['#a-scope','aScope'],['#c-filter','cFilter']])$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(b){st[k]=b.dataset.k;st.cPage=1;saveFilters();render();}});
$('#cq').addEventListener('input',e=>{st.cq=e.target.value;st.cPage=1;renderCatalog();});
$('#eq').addEventListener('input',e=>{st.eq=e.target.value;renderEquiv();});
$('#c-new').addEventListener('click',()=>openArt({article:st.cq.trim().toUpperCase(),isNew:true}));
document.addEventListener('click',async e=>{
  const t=e.target,c=s=>t.closest(s);
  if(c('[data-close]')){c('dialog')?.close();return;}
  if(c('[data-reset]')){resetFilters();return;}
  if(c('.open')){openDetail(c('.open').dataset.id);return;}
  if(c('[data-assign]')){const r=st.records.find(x=>x.id===c('[data-assign]').dataset.assign);if(r){$('#dlg-detail').close();openArt({article:r.article,record:r});}return;}
  if(c('[data-more]')){const r=st.records.find(x=>x.id===c('[data-more]').dataset.more);if(r)openArt({article:r.article,record:r});return;}
  if(c('[data-edit]')){openArt({article:c('[data-edit]').dataset.edit});return;}
  if(t.id==='c-new2'){openArt({article:st.cq.trim().toUpperCase(),isNew:true});return;}
  if(c('[data-fill]')){const b=c('[data-fill]'),i=document.getElementById('in-'+b.dataset.fill);if(i){i.value=b.dataset.act;i.focus();}return;}
  if(c('[data-quick]')){const b=c('[data-quick]'),a=b.dataset.quick,i=document.getElementById('in-'+a);const v=i?.value.trim();if(!v){i?.focus();toast('Scrivi o scegli un ACT.');return;}b.disabled=true;try{await assign(a,v);}catch(err){toast(err.message);b.disabled=false;}return;}
  if(t.dataset.pg){st.page+=+t.dataset.pg;renderProgram();$('#fbar').scrollIntoView({block:'start'});return;}
  if(t.dataset.cpg){st.cPage+=+t.dataset.cpg;renderCatalog();return;}
  if(t.id==='m-read'){markRead();return;}
  if(c('#b-bell')||c('#nb-open')){openNotif();return;}
  if(c('#nt-read')){markRead();st.ntShow='all';renderNotif();toast('Notifiche segnate come lette.');return;}
  if(c('[data-ns]')){st.ntShow=c('[data-ns]').dataset.ns;renderNotif();return;}
  if(c('[data-nt]')){const k=c('[data-nt]').dataset.nt,f=mfState();f.types.has(k)?f.types.delete(k):f.types.add(k);mfRefresh();return;}
  if(c('[data-mfreset]')){st.mf={types:new Set(),line:'',week:''};mfRefresh();return;}
  if(c('#m-filter')){st.mfOpen=!(st.mfOpen||mfActive());renderChanges();return;}
  if(c('[data-ntmore]')){(st.ntMore||=new Set()).add(c('[data-ntmore]').dataset.ntmore);mfRefresh();return;}
  if(c('[data-row]')){const id=c('[data-row]').dataset.row;if($('#dlg-notif').open)$('#dlg-notif').close();if(!st.records.some(r=>r.id===id)){toast('Questa riga non è più nel programma.');return;}openDetail(id);return;}
  if(c('[data-ev]')){const id=c('[data-ev]').dataset.ev,first=st.events.find(e=>e.counts?.total>0)?.id,isOpen=st.openEvent?st.openEvent===id:id===first;st.openEvent=isOpen?'__none':id;renderChanges();return;}
});
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)&&!$('#fbar').hidden&&!$('#frow').hidden){e.preventDefault();$('#q').focus();}
  if(e.key==='Enter'&&e.target.matches('.inl input')){e.preventDefault();e.target.nextElementSibling?.click();}
});
for(const d of $$('dialog'))d.addEventListener('click',e=>{if(e.target===d)d.close();});
$('#b-upload').addEventListener('click',()=>{$('#up-msg').textContent='';$('#dlg-up').showModal();});
$('#up-go').addEventListener('click',doImport);
$('#b-csv').addEventListener('click',()=>save(`Programma_${fileTag()}.csv`,csv()));

st.view=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'programma';
connect();
}
