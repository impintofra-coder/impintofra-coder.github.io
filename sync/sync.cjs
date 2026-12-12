// Aggiornamento automatico del Gestionale cantina (eseguito dall'attività pianificata 4 volte al giorno).
//  1. se il file Excel del programma è cambiato: lo legge, lo salva in Firestore e registra le modifiche;
//  2. sempre: fotografa la disponibilità di ogni ACT in silos e tank e il fabbisogno del programma
//     (dalla settimana corrente in avanti), per la pagina «Disponibilità».
// Uso: node sync.cjs <cartella programma con core.js diff.js demand.js> <file.xlsx> <sha256 del file>
// Variabili d'ambiente: ROBOT_PASSWORD (obbligatoria).
'use strict';
const path=require('path'),fs=require('fs'),zlib=require('zlib');
const [,,dir,xlsxFile,sha]=process.argv;
const KEY='AIzaSyBr9ao6iMnmmscKGtSeSMIqxvXaqNKzakw',PROJECT='gestionale-cantina-dng';
const ROBOT='robot@gestionale-cantina-dng.app',PASS=process.env.ROBOT_PASSWORD;
const BASE=`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
if(!dir||!xlsxFile||!sha||!PASS){console.error('Uso: ROBOT_PASSWORD=... node sync.cjs <dir> <xlsx> <sha>');process.exit(2);}
const XLSX=require(require.resolve('xlsx',{paths:[process.cwd(),__dirname]})),Cantina=require(path.join(dir,'core.js')),CDiff=require(path.join(dir,'diff.js')),Demand=require(path.join(dir,'demand.js'));

/* ---------- Firestore REST ---------- */
let token='';
async function login(){
  const r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:ROBOT,password:PASS,returnSecureToken:true})});
  const j=await r.json();if(!j.idToken)throw Error('Accesso robot non riuscito: '+JSON.stringify(j.error||j));token=j.idToken;
}
const enc=v=>v===null||v===undefined?{nullValue:null}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):typeof v==='string'?{stringValue:v}:Array.isArray(v)?{arrayValue:{values:v.map(enc)}}:{mapValue:{fields:fields(v)}};
const fields=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined).map(([k,v])=>[k,enc(v)]));
const dec=v=>'nullValue' in v?null:'booleanValue' in v?v.booleanValue:'integerValue' in v?Number(v.integerValue):'doubleValue' in v?v.doubleValue:'stringValue' in v?v.stringValue:'timestampValue' in v?v.timestampValue:'arrayValue' in v?(v.arrayValue.values||[]).map(dec):'mapValue' in v?unf(v.mapValue.fields||{}):null;
const unf=f=>Object.fromEntries(Object.entries(f).map(([k,v])=>[k,dec(v)]));
async function call(method,url,body){
  const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(r.status===404)return null;const j=await r.json();if(!r.ok)throw Error(method+' '+url.replace(BASE,'')+': '+JSON.stringify(j.error||j));return j;
}
const getDoc=async p=>{const j=await call('GET',`${BASE}/${p}`);return j?unf(j.fields||{}):null;};
async function list(coll){const out=[];let t='';do{const j=await call('GET',`${BASE}/${coll}?pageSize=300${t?'&pageToken='+t:''}`);for(const d of (j&&j.documents)||[])out.push({id:d.name.split('/').pop(),...unf(d.fields||{})});t=j&&j.nextPageToken||'';}while(t);return out;}
const create=(coll,id,data)=>call('POST',`${BASE}/${coll}?documentId=${encodeURIComponent(id)}`,{fields:fields(data)});
const setDoc=(p,data)=>call('PATCH',`${BASE}/${p}`,{fields:fields(data)});
const merge=(p,data)=>call('PATCH',`${BASE}/${p}?`+Object.keys(data).map(k=>'updateMask.fieldPaths='+encodeURIComponent(k)).join('&'),{fields:fields(data)});

/* ---------- file grandi: gzip + base64 a parti (come shared/fb.js) ---------- */
const PART=900000;
const rid=()=>Array.from({length:20},()=>'abcdefghijklmnopqrstuvwxyz0123456789'[Math.random()*36|0]).join('');
async function putFile(name,obj){
  const data=zlib.gzipSync(Buffer.from(JSON.stringify(obj))).toString('base64'),n=Math.max(1,Math.ceil(data.length/PART)),id=rid();
  for(let i=0;i<n;i++)await create(`file/${id}/p`,String(i),{b:data.slice(i*PART,(i+1)*PART)});
  await create('file',id,{name,parti:n,at:new Date().toISOString(),by:'robot'});
  return id;
}
async function getFile(id){
  const d=await getDoc('file/'+id);if(!d)return null;const parts=[];
  for(let i=0;i<(d.parti||1);i++)parts.push((await getDoc(`file/${id}/p/${i}`)).b);
  return JSON.parse(zlib.gunzipSync(Buffer.from(parts.join(''),'base64')).toString());
}

/* ---------- utilità ---------- */
function isoWeek(d){const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-day);const y=t.getUTCFullYear();const w=Math.ceil(((t-Date.UTC(y,0,1))/864e5+1)/7);return y+'-'+String(w).padStart(2,'0');}
const inWin=(r,min)=>/^\d{4}-\d{2}$/.test(String(r.period||''))&&r.period>=min;
const actKey=v=>{const c=String(v??'').trim().toUpperCase().replace(/\s+/g,'');return /^\d/.test(c)?'ACT'+c:c;};
const num=v=>{const m=String(v??'').replace(',','.').match(/\d+(\.\d+)?/);return m?parseFloat(m[0]):0;};
const K=v=>String(v??'').trim().toUpperCase();
const digits=s=>s.replace(/[^0-9]/g,'');

(async()=>{
  await login();
  const now=new Date().toISOString(),out={changed:false};
  const cur=await getDoc('stato/corrente')||{};
  let program=null;

  /* ---- 1. programma ---- */
  if(cur.sourceSha!==sha){
    const book=XLSX.read(fs.readFileSync(xlsxFile),{type:'buffer',cellDates:true,cellNF:false,cellStyles:true,bookVBA:false});
    program=Cantina.parseProgram(book,XLSX,'Prog_prod_DNG_LN_2026.xlsx',null,{stylesRead:true});
    if(!program.records.length)throw Error('Il programma letto non ha righe: non salvo nulla.');
    program.importedAt=now;
    const saved=book.Props&&book.Props.ModifiedDate?new Date(book.Props.ModifiedDate):null;
    program.sourceModifiedAt=saved&&!isNaN(saved)?saved.toISOString():now;
    const programId=await putFile('programma.json',program);
    let counts=null,diffId='';
    const prev=cur.programId?await getFile(cur.programId):null;
    if(prev){
      const min=isoWeek(new Date(Date.now()-7*864e5));
      const diff=CDiff.comparePrograms({records:prev.records.filter(r=>inWin(r,min))},{records:program.records.filter(r=>inWin(r,min))});
      diff.fromPeriod=min;counts=diff.counts;
      if(counts.total)diffId=await putFile('modifiche.json',diff);
      await setDoc('modifiche/'+digits(now),{at:now,file:'Prog_prod_DNG_LN_2026.xlsx',catalogFile:'',counts,diffId,auto:true});
    }
    await merge('stato/corrente',{programId,prevProgramId:cur.programId||'',importedAt:now,programFile:'Prog_prod_DNG_LN_2026.xlsx',rows:program.records.length,source:'onedrive',sourceModifiedAt:program.sourceModifiedAt,sourceSha:sha,lastCheckAt:now,diffPending:false});
    Object.assign(out,{changed:true,rows:program.records.length,completed:program.records.filter(r=>r.completionStatus==='completed').length,savedAt:program.sourceModifiedAt,diff:counts});
  }else{
    await merge('stato/corrente',{lastCheckAt:now});
    program=cur.programId?await getFile(cur.programId):null;
  }

  /* ---- 2. fotografia della disponibilità ---- */
  const acts={};
  const add=(act,kind,item,hl)=>{if(!act)return;const a=acts[act]||(acts[act]={hl:0,silos:[],tank:{n:0,hl:0}});a.hl=Math.round((a.hl+hl)*100)/100;
    if(kind==='silos')a.silos.push(item);else{a.tank.n++;a.tank.hl=Math.round((a.tank.hl+hl)*100)/100;}};
  for(const s of await list('s_silos')){if(!s.cod)continue;const hl=num(s.qta);if(hl<=0)continue;
    add(actKey(s.cod),'silos',{n:s.n,tipo:s.tipo==='Fermentatore'?'F':'S',hl,np:(s.flags||[]).includes('np')},hl);}
  for(const t of await list('t_tanks')){if(!t.articolo||t.stato==='svuotato')continue;const hl=Number(t.hl)||0;if(hl<=0)continue;add(actKey(t.articolo),'tank',null,hl);}
  const needs={},righe=[];
  if(program){
    const catalog=cur.catalogId?await getFile(cur.catalogId):null;
    if(catalog){
      const ov=new Map((await list('articoli')).filter(o=>o.article&&o.act).map(o=>[K(o.article),o]));
      const min=isoWeek(new Date());
      for(let r of Cantina.resolveAll(program,catalog)){
        if(!inWin(r,min)||r.completionStatus==='completed')continue;
        const o=ov.get(K(r.article));if(o)r={...r,act:o.act,status:'manual'};
        const ok=r.act&&r.status!=='conflict'&&r.status!=='missing',vol=Demand.volume(r);
        righe.push({p:r.period,l:r.line,r:r.sourceRow||0,a:String(r.article||''),d:String(r.description||'').slice(0,70),o:String(r.order||''),act:ok?actKey(r.act):'',lt:vol.liters||0,pr:String(r.product||r.family||'').slice(0,50)});
        if(!ok)continue;
        const k=actKey(r.act),v=Demand.volume(r),n=needs[k]||(needs[k]={righe:0,litri:0,periodo:r.period,linee:[],prodotto:String(r.product||r.family||'')});
        n.righe++;n.litri+=v.liters||0;if(r.period<n.periodo)n.periodo=r.period;if(!n.linee.includes(r.line))n.linee.push(r.line);
      }
    }
  }
  await setDoc('disponibilita/'+digits(now),{at:now,source:'auto',programAt:program?program.importedAt||'':'',acts,needs,righe});
  out.availability={acts:Object.keys(acts).length,needs:Object.keys(needs).length,righe:righe.length};
  console.log(JSON.stringify(out));
})().catch(e=>{console.error('ERRORE: '+(e.message||e));process.exit(1);});
