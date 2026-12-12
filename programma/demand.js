(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CantinaDemand=factory();})(typeof self!=='undefined'?self:globalThis,function(){
  'use strict';
  const text=v=>String(v??'').replace(/\u00a0/g,' ').trim();
  const key=v=>text(v).replace(/\s+/g,' ').toUpperCase();
  const num=v=>Number(text(v).replace(',','.'));
  const factor=u=>({ML:.001,CL:.01,DL:.1,L:1,LT:1,LITRO:1,LITRI:1,LITER:1,LITERS:1,LITRE:1,LITRES:1})[key(u)];
  function measures(s){return [...text(s).matchAll(/(\d+(?:[.,]\d+)?)\s*(M\s*L|CL|DL|LITRI|LITRO|LITERS?|LITRES?|LT|L)\b/gi)].map(m=>({amount:num(m[1]),unit:key(m[2]).replace(/\s/g,''),liters:num(m[1])*factor(key(m[2]).replace(/\s/g,''))}));}
  const close=(a,b)=>Math.abs(a-b)<=Math.max(1e-8,Math.abs(b)*1e-6);
  function capacity(row){
    const format=text(row.format),description=text(row.description);
    if(/\b(MIX|MIST[OAIE]|ASSORTIT[OAIE]|ASSORTED)\b/i.test(description))return {reason:'Confezione mista: verificare la ripartizione tra prodotti.'};
    const standard=format.match(/^(\d+(?:[.,]\d+)?)\s*[x×*/]\s*(\d+(?:[.,]\d+)?)\s*(ML|CL|DL|LITRI|LITRO|LITERS?|LITRES?|LT|L)?\s*$/i);
    const multi=format.match(/^(\d+)\s*[x×]\s*(\d+)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(ML|CL|DL|LT|L)?\s*$/i);
    const described=measures(description)[0],inFormat=measures(format)[0];
    const packs=standard?num(standard[1]):multi?num(multi[1])*num(multi[2]):null;
    const amount=standard?num(standard[2]):multi?num(multi[3]):null;
    const explicitUnit=standard?.[3]||multi?.[4];
    if(!described&&!inFormat&&/\b(?:KG|GR|GRAMMI|GRAMS?|G)\b/i.test(description+' '+format))return {reason:'Confezione espressa in peso: mancano i dati per convertirla in litri.'};
    let liters,source;
    if(explicitUnit){liters=amount*factor(explicitUnit);source='Capacità dal formato Excel';if(described&&!close(liters,described.liters))return {reason:'Il formato e la descrizione riportano capacità diverse.'};}
    else if(amount!==null&&described){
      if(close(amount/1000,described.liters)){liters=amount/1000;source='Formato in ml, verificato con la descrizione';}
      else if(close(amount,described.amount)){liters=described.liters;source='Unità esplicita nella descrizione';}
      else return {reason:'Il formato e la descrizione riportano capacità diverse.'};
    }else if(inFormat){liters=inFormat.liters;source='Capacità esplicita nel formato';if(described&&!close(liters,described.liters))return {reason:'Il formato e la descrizione riportano capacità diverse.'};}
    else if(amount!==null){
      if(/\b(?:GALL?\.?|GALLONS?|GALL\.?|TOTE|DRUMS?|FUST[OI]|TANK|FLEXI)\b/i.test(description)||key(row.line)==='DMANU2'||amount<10||amount>10000)return {reason:'Unità della capacità non univoca: verificare il contenitore.'};
      liters=amount/1000;source='Formato Excel senza unità, letto in ml';
    }else if(described){liters=described.liters;source='Capacità esplicita nella descrizione';}
    else return {reason:'Capacità della confezione non disponibile.'};
    if(!(liters>0)&&Number.isFinite(liters))return {reason:'Capacità della confezione non valida.'};
    if(!Number.isFinite(liters)||liters<=0)return {reason:'Capacità della confezione non valida.'};
    return {capacityLiters:liters,packs,source};
  }
  function volume(row){
    const c=capacity(row);if(c.reason)return {...c,liters:null};
    if(typeof row.bottles!=='number'||!Number.isFinite(row.bottles)||row.bottles<0)return {...c,liters:null,reason:'Quantità totale di pezzi mancante o non valida.'};
    if(c.packs!==null&&/^CS$/i.test(text(row.unit))&&typeof row.cases==='number'&&!close(row.cases*c.packs,row.bottles))return {...c,liters:null,reason:'Confezioni × pezzi per confezione non coincidono con i pezzi totali.'};
    return {...c,liters:row.bottles*c.capacityLiters,reason:''};
  }
  function typology(row){const family=text(row.family),product=text(row.product);return {id:JSON.stringify([key(family),key(product)]),label:product||family||'Tipologia non indicata',family:family===product?'':family};}
  function summarize(rows,grouping='type'){
    const groups=new Map(),uncomputed=[],unassigned=[],duplicates=[],seen=new Set();let totalLiters=0,assignedLiters=0,unknownTypeLiters=0;
    const add=(id,label,family,row,v)=>{if(!groups.has(id))groups.set(id,{id,label,family,liters:0,rows:[],acts:new Set(),lines:new Set(),unverified:0,unknown:false});const g=groups.get(id);g.liters+=v.liters;g.rows.push({record:row,...v});g.lines.add(row.line);if(row.act)g.acts.add(row.act);if(!row.act||row.status==='conflict')g.unverified++;};
    for(const row of rows){
      if(row.order){const fingerprint=JSON.stringify([key(row.order),key(row.article),row.bottles,row.cases,key(row.format),key(row.originalACT),key(row.product)]);if(seen.has(fingerprint))duplicates.push(row);else seen.add(fingerprint);}
      const v=volume(row);if(v.liters===null){uncomputed.push({record:row,...v});continue;}
      totalLiters+=v.liters;const t=typology(row),unresolved=!row.act||row.status==='conflict';
      if(unresolved)unassigned.push({record:row,...v});else assignedLiters+=v.liters;
      if(!text(row.family)&&!text(row.product))unknownTypeLiters+=v.liters;
      if(grouping==='act'){if(!unresolved)add('act:'+key(row.act),row.act,t.label,row,v);}
      else add('type:'+t.id,t.label,t.family,row,v);
    }
    const list=[...groups.values()].map(g=>({...g,acts:[...g.acts].sort(),lines:[...g.lines].sort()})).sort((a,b)=>b.liters-a.liters||a.label.localeCompare(b.label));
    return {groups:list,totalLiters,assignedLiters,unassignedLiters:totalLiters-assignedLiters,unknownTypeLiters,uncomputed,unassigned,duplicates,totalRows:rows.length,computedRows:rows.length-uncomputed.length,partial:uncomputed.length>0};
  }
  return {capacity,volume,typology,summarize};
});
