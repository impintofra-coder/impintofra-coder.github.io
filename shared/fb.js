/* Gestionale cantina – collegamento a Firebase condiviso da Programma, Silos e Tank.
   Ogni app è indipendente ma legge e scrive lo stesso database Firestore.
   Questo file fornisce window.claude.use(...) con la stessa forma usata dalle pagine
   quando erano artefatti, così il codice delle app resta quasi invariato. */
(function(){
'use strict';
const CFG={
  apiKey:"AIzaSyBr9ao6iMnmmscKGtSeSMIqxvXaqNKzakw",
  authDomain:"gestionale-cantina-dng.firebaseapp.com",
  projectId:"gestionale-cantina-dng",
  storageBucket:"gestionale-cantina-dng.firebasestorage.app",
  messagingSenderId:"396268958435",
  appId:"1:396268958435:web:17dcacaf8c6f364ddd8bd6"
};
const ADMIN='impintofra@gmail.com';
const ROOT=(document.currentScript&&document.currentScript.src||'').replace(/shared\/fb\.js.*$/,'');
const APPS=[['programma','Programma'],['silos','Silos'],['tank','Tank'],['programma/disponibilita.html','Disponibilità']];

firebase.initializeApp(CFG);
const auth=firebase.auth(),fs=firebase.firestore();
try{fs.settings({ignoreUndefinedProperties:true,merge:true});}catch(e){}
/* copia locale: riapre le pagine leggendo dal server solo ciò che è cambiato */
try{fs.enablePersistence({synchronizeTabs:true}).catch(()=>{});}catch(e){}

/* ---------- barra in alto e schermata di accesso ---------- */
const css=`#gc-bar{display:flex;align-items:center;gap:2px;padding:6px max(10px,env(safe-area-inset-left));background:#2e1c14;color:#e9ddd3;font:600 14px/1.2 "Barlow",system-ui,sans-serif;position:relative;z-index:50;overflow-x:auto;scrollbar-width:none}
#gc-bar::-webkit-scrollbar{display:none}
#gc-bar a{flex:none;color:#d8c8bb;text-decoration:none;padding:8px 11px;border-radius:8px}#gc-bar a:hover{background:#ffffff14;color:#fff}#gc-bar a[aria-current]{color:#2e1c14;background:#f1e9e2}
#gc-bar a.home{font-weight:800;color:#fff;margin-right:6px}
#gc-bar .sp{flex:1 0 8px}#gc-bar .me{flex:none;color:#b9a79a;font-weight:500;margin-right:6px;white-space:nowrap}#gc-bar button{flex:none;font:inherit;color:#e9ddd3;background:none;border:1px solid #ffffff33;border-radius:8px;padding:6px 10px;cursor:pointer}
#gc-gate{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#eef0ed;font:16px/1.5 system-ui,sans-serif;color:#1b2430;padding:20px}
#gc-gate .card{background:#fff;border-radius:16px;box-shadow:0 10px 40px #0002;padding:28px;max-width:400px;width:100%;text-align:center}
#gc-gate h1{font-size:22px;margin:0 0 6px}#gc-gate p{margin:8px 0;color:#5b6675}
#gc-gate button{font:600 16px system-ui,sans-serif;min-height:48px;padding:0 20px;border-radius:12px;border:0;background:#7a2e4f;color:#fff;cursor:pointer;margin-top:12px}
#gc-gate button.sec{background:#e7e4df;color:#1b2430}
#gc-gate form{display:grid;gap:8px;margin-top:10px;text-align:left}#gc-gate label{font-size:14px;font-weight:600}
#gc-gate input{font:inherit;font-size:16px;min-height:46px;padding:0 12px;border:1px solid #c9ccd1;border-radius:10px;width:100%;background:transparent;color:inherit}
#gc-gate .row{display:flex;gap:8px;flex-wrap:wrap}#gc-gate .row button{flex:1}#gc-gate .lnk{background:none;color:#7a2e4f;min-height:36px;padding:0;margin:0;font-weight:500}
#gc-gate .err{color:#b91c1c;font-size:14px;min-height:20px;margin:0}#gc-gate hr{border:0;border-top:1px solid #0001;margin:14px 0 4px}
@media(prefers-color-scheme:dark){#gc-gate{background:#14171c;color:#e8ecf1}#gc-gate .card{background:#1f242c}#gc-gate p{color:#9aa5b3}}`;
function el(tag,attrs,html){const e=document.createElement(tag);for(const k in attrs||{})e.setAttribute(k,attrs[k]);if(html!=null)e.innerHTML=html;return e;}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let gate=null;
function onBody(f){if(document.body)f();else document.addEventListener('DOMContentLoaded',f);}
onBody(()=>{document.head.append(el('style',{},css));});
function showGate(html){onBody(()=>{if(!gate){gate=el('div',{id:'gc-gate'});document.body.append(gate);}gate.innerHTML='<div class="card">'+html+'</div>';
  const b=gate.querySelector('[data-login]');if(b)b.onclick=login;const o=gate.querySelector('[data-logout]');if(o)o.onclick=()=>auth.signOut();
  const f=gate.querySelector('form[data-pw]');if(f)bindPw(f);
  const r=gate.querySelector('[data-resend]');if(r)r.onclick=async()=>{try{await auth.currentUser.sendEmailVerification();r.textContent='Email inviata di nuovo';}catch(e){r.textContent='Riprova tra poco';}};
  const c=gate.querySelector('[data-checked]');if(c)c.onclick=async()=>{await auth.currentUser.reload();await auth.currentUser.getIdToken(true);check(auth.currentUser);};});}
const PWFORM='<form data-pw><label for="gc-em">Email</label><input id="gc-em" type="email" autocomplete="username" required><label for="gc-pw">Password</label><input id="gc-pw" type="password" autocomplete="current-password" minlength="6" required><p class="err" id="gc-err"></p><div class="row"><button type="submit" data-act="in">Entra</button><button type="button" class="sec" data-act="new">Crea account</button></div><button type="button" class="lnk" data-act="reset">Password dimenticata?</button></form><hr><button type="button" class="sec" data-login>Accedi con Google</button>';
const ERR={'auth/invalid-credential':'Email o password non corrette.','auth/wrong-password':'Password non corretta.','auth/user-not-found':'Nessun account con questa email: tocca «Crea account».','auth/email-already-in-use':'Esiste già un account con questa email: tocca «Entra» (o «Password dimenticata?»).','auth/weak-password':'La password deve avere almeno 6 caratteri.','auth/invalid-email':'Email non valida.','auth/too-many-requests':'Troppi tentativi: riprova tra qualche minuto.','auth/network-request-failed':'Connessione assente.'};
function bindPw(f){
  const em=f.querySelector('#gc-em'),pw=f.querySelector('#gc-pw'),err=f.querySelector('#gc-err');
  const go=async act=>{err.textContent='';const e=em.value.trim().toLowerCase(),p=pw.value;
    try{
      if(act==='reset'){if(!e){err.textContent='Scrivi prima la tua email.';return;}await auth.sendPasswordResetEmail(e);err.textContent='Ti ho mandato un\'email per scegliere una nuova password.';return;}
      if(!e||p.length<6){err.textContent='Scrivi email e password (almeno 6 caratteri).';return;}
      if(act==='new'){const c=await auth.createUserWithEmailAndPassword(e,p);await c.user.sendEmailVerification();}
      else await auth.signInWithEmailAndPassword(e,p);
    }catch(x){err.textContent=ERR[x&&x.code]||(x&&x.message)||'Accesso non riuscito.';}};
  f.addEventListener('submit',ev=>{ev.preventDefault();go('in');});
  f.querySelectorAll('[data-act]').forEach(b=>{if(b.dataset.act!=='in')b.onclick=()=>go(b.dataset.act);});
}
function hideGate(){if(gate){gate.remove();gate=null;}}
function bar(user){onBody(()=>{let b=document.getElementById('gc-bar');if(!b){b=el('div',{id:'gc-bar'});document.body.prepend(b);}
  const here=location.pathname;
  b.innerHTML='<a class="home" href="'+ROOT+'">Cantina</a>'+APPS.map(([p,n])=>{const href=ROOT+p+(p.endsWith('.html')?'':'/');const cur=here.endsWith('/'+p+'/')||here.endsWith('/'+p+'/index.html')||here.endsWith('/'+p);return '<a href="'+href+'"'+(cur?' aria-current="page"':'')+'>'+n+'</a>';}).join('')
   +(isAdmin(user)?'<a href="'+ROOT+'utenti/">Utenti</a>':'')+'<span class="sp"></span><span class="me" title="'+esc(user.email)+'">'+esc((user.displayName||user.email||'').split(/[ @]/)[0])+'</span><button type="button">Esci</button>';
  b.querySelector('button').onclick=()=>auth.signOut();});}
function isAdmin(u){return !!u&&(u.email||'').toLowerCase()===ADMIN;}
async function login(){
  const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  try{await auth.signInWithPopup(p);}
  catch(e){
    if(e&&(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request'))return;
    showGate('<h1>Accesso con Google non riuscito</h1><p>Su alcuni cellulari l\'accesso con Google non funziona dentro le app. Usa email e password qui sotto.</p>'+PWFORM);
  }
}

/* ---------- stato di accesso ---------- */
let current=null,resolveReady;
const ready=new Promise(r=>resolveReady=r);
window.gcAuth={ready,get user(){return current;},isAdmin:()=>isAdmin(current),fs,firebase,ADMIN,ROOT};
showGate('<h1>Gestionale cantina</h1><p>Collegamento in corso…</p>');
auth.onAuthStateChanged(async u=>{
  if(!u){current=null;showGate('<h1>Gestionale cantina</h1><p>Accedi per usare tank, silos e programma. La prima volta tocca «Crea account» con la tua email.</p>'+PWFORM);return;}
  check(u);
});
async function check(u){
  const email=(u.email||'').toLowerCase();
  if(!u.emailVerified&&isAdmin(u)){showGate('<h1>Conferma la tua email</h1><p>Ti abbiamo mandato un\'email a <b>'+esc(email)+'</b>. Aprila e tocca il link di conferma (guarda anche nello spam), poi torna qui.</p><button data-checked>Ho confermato</button><div class="row" style="margin-top:8px"><button class="sec" data-resend>Rimanda l\'email</button><button class="sec" data-logout>Esci</button></div>');return;}
  if(!isAdmin(u)){
    let ok=false;try{ok=(await fs.doc('utenti/'+email).get()).exists;}catch(e){ok=false;}
    if(!ok){showGate('<h1>Account non abilitato</h1><p>Hai fatto l\'accesso come <b>'+esc(email)+'</b>, ma questo account non è ancora abilitato.</p><p>Chiedi all\'amministratore di aggiungerlo nella pagina Utenti.</p><button class="sec" data-logout>Cambia account</button>');return;}
  }
  current=u;hideGate();bar(u);
  fs.doc('profili/'+u.uid).set({name:u.displayName||email,email,at:new Date().toISOString()},{merge:true}).catch(()=>{});
  resolveReady(u);
}

/* ---------- archivio: stessa forma dell'archivio degli artefatti ---------- */
function wrapQuery(q){return{
  get:o=>q.get(o),onSnapshot:(...a)=>q.onSnapshot(...a),
  where:(...a)=>wrapQuery(q.where(...a)),orderBy:(...a)=>wrapQuery(q.orderBy(...a)),limit:n=>wrapQuery(q.limit(n))};}
function wrapCol(c){const w=wrapQuery(c);w.id=c.id;w.path=c.path;w.doc=id=>wrapDoc(id===undefined?c.doc():c.doc(id));w.add=d=>c.add(d);return w;}
function wrapDoc(r){return{id:r.id,path:r.path,
  get:o=>r.get(o),set:(d,o)=>r.set(d,o||{}),
  update:d=>r.set(d,{merge:true}),   // come l'archivio di prima: unisce i campi annidati
  delete:()=>r.delete(),onSnapshot:(...a)=>r.onSnapshot(...a),collection:p=>wrapCol(r.collection(p))};}
const db=Object.freeze({collection:p=>wrapCol(fs.collection(p)),doc:p=>wrapDoc(fs.doc(p))});

/* ---------- file grandi (programma, modifiche): compressi e divisi in parti ---------- */
const PART=900000;
function b64(bytes){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));return btoa(s);}
function unb64(s){const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;}
async function gzip(text){return new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());}
async function gunzip(bytes){return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();}
async function putFile(name,text){
  const data=b64(await gzip(text)),n=Math.max(1,Math.ceil(data.length/PART));
  const ref=fs.collection('file').doc();
  for(let i=0;i<n;i++)await ref.collection('p').doc(String(i)).set({b:data.slice(i*PART,(i+1)*PART)});
  await ref.set({name,parti:n,at:new Date().toISOString(),by:current&&current.uid||''});
  return ref.id;
}
const fileCache=new Map();
window.fbAsset=function(id){
  if(!fileCache.has(id))fileCache.set(id,(async()=>{
    const d=await fs.doc('file/'+id).get();if(!d.exists)throw Error('File condiviso non trovato.');
    const n=d.data().parti||1,parts=[];
    for(let i=0;i<n;i++){const p=await fs.doc('file/'+id+'/p/'+i).get();parts.push(p.data().b);}
    return JSON.parse(await gunzip(unb64(parts.join(''))));
  })().catch(e=>{fileCache.delete(id);throw e;}));
  return fileCache.get(id);
};
/* file di dati privati (anagrafiche): indicati nel documento config/files */
window.gcJSON=name=>ready.then(async()=>{const m=(await fs.doc('config/files').get()).data()||{};if(!m[name])throw Error('Dati «'+name+'» non trovati.');return window.fbAsset(m[name]);});
const assets=Object.freeze({upload:async f=>({id:await putFile(f.name||'file.json',await f.text())})});

/* ---------- utente, nomi, download ---------- */
const user=Object.freeze({
  id:async()=>current.uid,
  can:async()=>true,
  profiles:async ids=>{const out={};await Promise.all(ids.map(async id=>{try{const s=await fs.doc('profili/'+id).get();out[id]=s.exists?{name:s.data().name,isMe:id===current.uid}:{isMe:id===current.uid};}catch(e){}}));return out;}
});
const downloads=Object.freeze({save:async({filename,data})=>{
  const blob=data instanceof Blob?data:new Blob([data]);const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=filename;document.body.append(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);
}});

const caps={db,user,downloads,assets};
window.claude=Object.freeze({use:name=>ready.then(()=>caps[name]||null)});
})();
