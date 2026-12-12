/* Collegamenti del Programma con gli altri moduli del gestionale.
   Ogni FONTE legge una raccolta dell'archivio condiviso e dice, per ogni documento,
   dove si trova un ACT e quanto ce n'è. Per collegare un nuovo modulo basta
   aggiungere una voce a FONTI: il Programma la mostra da solo nella colonna ACT
   e nel dettaglio della riga. */
(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('it-IT',{maximumFractionDigits:1});
/* "ACT03", "act 03", "03" → "ACT03": le tank salvano il codice senza ACT davanti */
const actKey=v=>{const c=String(v??'').trim().toUpperCase().replace(/\s+/g,'');return /^\d/.test(c)?'ACT'+c:c;};
const num=v=>{const m=String(v??'').replace(',','.').match(/\d+(\.\d+)?/);return m?parseFloat(m[0]):null;};

const FONTI=[
  {id:'silos',nome:'Silos',raccolta:'s_silos',modulo:'silos',
   voci:d=>d&&d.cod?[{act:actKey(d.cod),dove:(d.tipo==='Fermentatore'?'Ferm. ':'Silo ')+d.n,hl:num(d.qta),testo:d.qta||'',blocco:(d.flags||[]).includes('np'),nota:d.nota||''}]:[]},
  {id:'tank',nome:'Tank',raccolta:'t_tanks',modulo:'tank',
   voci:d=>d&&d.articolo&&d.stato!=='svuotato'?[{act:actKey(d.articolo),dove:'Tank',hl:Number(d.hl)||0,testo:'',blocco:false,nota:d.attestato?'Att. '+d.attestato:''}]:[]},
];

const dati=new Map(FONTI.map(f=>[f.id,null]));      // id fonte → Map(act → [voci]) oppure null se non ancora letta
let avvisa=()=>{},t=0;
const cambia=()=>{clearTimeout(t);t=setTimeout(()=>avvisa(),150);};

function start(db,onChange){
  if(!db)return;avvisa=onChange||avvisa;
  for(const f of FONTI)db.collection(f.raccolta).onSnapshot(s=>{
    const m=new Map();
    for(const d of s.docs)for(const v of f.voci(d.data()))if(v.act){if(!m.has(v.act))m.set(v.act,[]);m.get(v.act).push(v);}
    dati.set(f.id,m);cambia();
  },()=>{});
}
const pronto=()=>[...dati.values()].some(Boolean);
/* Per un ACT: [{fonte, voci, hl}] solo delle fonti dove c'è */
function dove(act){
  const k=actKey(act),out=[];if(!k)return out;
  for(const f of FONTI){const v=dati.get(f.id)?.get(k);if(v&&v.length)out.push({fonte:f,voci:v,hl:v.reduce((s,x)=>s+(x.hl||0),0)});}
  return out;
}
const hl=n=>nf.format(n)+' hl';
const qt=s=>{s=String(s||'').trim();return /^\d+([.,]\d+)?$/.test(s)?s+' hl':s;};
function riassunto(g){
  if(g.fonte.id==='silos')return g.voci.map(v=>esc(v.dove)+(v.testo?' · '+esc(qt(v.testo)):'')).join(', ');
  return g.voci.length+' '+(g.voci.length===1?'tank':'tank')+' · '+hl(g.hl);
}
/* Riga del programma: piccole etichette sotto l'ACT */
function cell(act){
  if(!act||!pronto())return '';
  const g=dove(act);
  if(!g.length)return '<span class="av av-no">Non in silo né in tank</span>';
  return g.map(x=>{const np=x.voci.some(v=>v.blocco);return `<span class="av av-${x.fonte.id}${np?' av-np':''}" title="${esc(x.fonte.nome)}${np?' · un silo è segnato NON PRELEVARE':''}">${riassunto(x)}</span>`;}).join('');
}
/* Dettaglio della riga */
function detail(act){
  if(!act)return '';
  if(!pronto())return '<div class="box"><b>Disponibilità</b><p>Lettura di silos e tank in corso…</p></div>';
  const g=dove(act);
  if(!g.length)return `<div class="box w"><b>Disponibilità di ${esc(actKey(act))}</b><p>Non c'è in nessun silo e in nessuna tank.</p></div>`;
  return `<div class="box d"><b>Disponibilità di ${esc(actKey(act))}</b>${g.map(x=>`<p><b>${esc(x.fonte.nome)}</b> · ${x.fonte.id==='tank'?riassunto(x):hl(x.hl)}</p><ul class="avl">${x.voci.map(v=>`<li>${esc(v.dove)}${v.testo?' · '+esc(qt(v.testo)):x.fonte.id==='tank'?' · '+hl(v.hl):''}${v.nota?' · '+esc(v.nota):''}${v.blocco?' · <b style="color:var(--warn)">NON PRELEVARE</b>':''}</li>`).join('')}</ul>`).join('')}<p><a href="#" data-modulo="${g.map(x=>x.fonte.modulo).join(' ')}" class="avgo">Apri ${g.map(x=>esc(x.fonte.nome)).join(' / ')}</a></p></div>`;
}
/* "Apri Silos" dal dettaglio: chiede al gestionale di cambiare modulo */
document.addEventListener('click',e=>{const a=e.target.closest('.avgo');if(!a)return;e.preventDefault();const m=a.dataset.modulo.split(' ')[0];location.href='../'+m+'/';});

window.Collegamenti={FONTI,start,cell,detail,dove,actKey};
})();
