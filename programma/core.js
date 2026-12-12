(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.Cantina=factory();})(typeof self!=='undefined'?self:globalThis,function(){
  'use strict';
  const text=v=>v==null?'':String(v).replace(/\u00a0/g,' ').trim();
  const key=v=>text(v).toUpperCase();
  const usable=v=>!!text(v)&&!(/^(#|N\/?D$|N\/?A$|0$)/i.test(text(v)));
  const errors={0:'#NULL!',7:'#DIV/0!',15:'#VALUE!',23:'#REF!',29:'#NAME?',36:'#NUM!',42:'#N/A',43:'#GETTING_DATA'};
  function value(c){if(!c)return '';if(c.t==='e')return c.w||errors[c.v]||'#ERRORE';if(c.v instanceof Date)return c.v.toISOString().slice(0,10);return c.v==null?'':typeof c.v==='string'?text(c.v):c.v;}
  function column(n){let out='';for(n++;n;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out;}
  function rowsOf(ws,XLSX,maxCols=36){if(!ws||!ws['!ref'])return [];const range=XLSX.utils.decode_range(ws['!ref']);if(range.e.r>120000)throw Error('Foglio troppo grande: oltre 120.000 righe.');const rows=[];for(let r=0;r<=range.e.r;r++){const row=[];for(let c=0;c<=Math.min(maxCols-1,range.e.c);c++)row.push(value(ws[column(c)+(r+1)]));rows.push(row);}return rows;}
  function lineName(v){let n=key(v).replace(/[ _-]/g,'');const map={DPT:'DPET','5K':'D5K',D5KBIS:'D5KB',D5LT:'D5L',D5T:'D5L',DEXCL:'DEXCEL',DXCEL:'DEXCEL',DXNC:'DEXCEL',DXCN:'DEXCEL',DFEIL:'DFIEL1',DFEIL1:'DFIEL1',DFIEL:'DFIEL1',DFILE1:'DFIEL1',DFIMER1:'DFIEL1',FIMER1:'DFIEL1',DFIMER2:'DFIEL2',DFEIL2:'DFIEL2',DFILE2:'DFIEL2',DFIE2:'DFIEL2',DMANU:'DMANU1',DMAN:'DMANU1',DMAN2:'DMANU2',DMAU2:'DMANU2'};return map[n]||n;}
  const knownLines=new Set(['DPET','D5K','D5KB','D10K','D5L','DEXCEL','DFIEL1','DFIEL2','DMANU1','DMANU2']);
  function sheetMeta(name,defaultYear){let s=key(name),year=defaultYear,week=null,stem=s;const yr=s.match(/20\d{2}$/);if(yr){year=+yr[0];stem=s.slice(0,yr.index).replace(/[ _-]+$/,'');if(!knownLines.has(lineName(stem))){const wk=stem.match(/^(.*?)[ _-]*(\d{2})$/);if(wk&&+wk[2]>=1&&+wk[2]<=53){stem=wk[1];week=+wk[2];}}}else{const wk=s.match(/^(.*?)[ _-]*(\d{2})$/);if(wk&&+wk[2]>=1&&+wk[2]<=53){stem=wk[1];week=+wk[2];}}const line=lineName(stem);return {year,week,line,recognized:knownLines.has(line)};}
  function findArticle(row){for(let i=5;i<=12;i++)if(/^(DOP|AOP)\d+/i.test(text(row[i-1]))&&text(row[i])&&!/^(DOP|AOP)\d+/i.test(text(row[i])))return i;for(let i=5;i<=12;i++)if(/^(ART|BOT|DRUMS|TOTE|PALLBOX)[^\s]+$/i.test(text(row[i])))return i;for(let i=5;i<=12;i++)if(/^(DOP|AOP)\d+/i.test(text(row[i-1])))return i;return -1;}
  function numeric(v){if(typeof v==='number'&&Number.isFinite(v))return v;if(typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v.trim()))return +v;return null;}
  function isDate(v){return /^\d{4}-\d{2}-\d{2}/.test(text(v));}
  const isActCode=v=>/^(ACT[A-Z0-9_]+|L_[A-Z0-9_]+|AB\d[A-Z0-9_]*|AT\d[A-Z0-9_]*|PERLE|GLASSA[A-Z0-9_]*)$/i.test(text(v));
  const PROGRAM_READER_VERSION=2;
  function greenFill(cell){
    const fill=cell?.s;if(fill?.patternType!=='solid')return false;
    const color=fill.fgColor||{},indexed={3:'00FF00',11:'00FF00',17:'008000'};
    const rgb=text(color.rgb||indexed[color.indexed]).slice(-6);
    if(!/^[A-F0-9]{6}$/i.test(rgb))return false;
    const [r,g,b]=[0,2,4].map(i=>parseInt(rgb.slice(i,i+2),16));
    return g>=64&&g-r>=9&&g-b>=9;
  }
  function rowCompletion(ws,row,columns,stylesRead){
    if(!stylesRead)return {completionStatus:'unknown',completionCells:[]};
    const cells=[...new Set(columns)].filter(c=>c>=0&&text(value(ws[column(c)+row]))).map(c=>column(c)+row);
    const green=cells.filter(address=>greenFill(ws[address]));
    // A colored ACT or quantity alone is not a completed production row.
    const completed=cells.length>=3&&green.length>=3&&green.length/cells.length>=0.6&&columns.slice(0,2).some(c=>green.includes(column(c)+row));
    return {completionStatus:completed?'completed':'planned',completionCells:completed?green:[]};
  }
  function completionSummary(records){
    const completed=records.filter(r=>r.completionStatus==='completed').length,planned=records.filter(r=>r.completionStatus==='planned').length;
    const next=records.filter(r=>r.completionStatus==='planned').sort((a,b)=>a.sourceRow-b.sourceRow)[0]||null;
    return {total:records.length,completed,planned,unknown:records.length-completed-planned,next};
  }
  function parseProgram(wb,XLSX,filename,onProgress,options={}){
    const yr=(filename.match(/20\d{2}/)||['2026'])[0],records=[],excluded=[],layouts=[],sheets=wb.SheetNames;let skipped=0;
    sheets.forEach((name,si)=>{
      const meta=sheetMeta(name,+yr);if(!meta.recognized){excluded.push(name);return;}
      const ws=wb.Sheets[name],rows=rowsOf(ws,XLSX),candidates=rows.map((r,i)=>({r,i,a:findArticle(r)})).filter(x=>x.a>=0),votes=new Map();
      for(const {r,a} of candidates)for(let j=a+4;j<=Math.min(a+8,r.length-1);j++)if(isActCode(r[j]))votes.set(j,(votes.get(j)||0)+1);
      const chosenACT=votes.size?[...votes.entries()].sort((a,b)=>b[1]-a[1])[0][0]:null;
      for(const {r,i,a} of candidates){
        if(!text(r[a+1])&&!text(r[a-1])){skipped++;continue;}
        let fmt=-1,unitCol=-1;
        for(let j=a+4;j<Math.min(r.length,a+14);j++)if(/^\d+(?:[.,]\d+)?\s*[xX×*]\s*\d/.test(text(r[j]))){fmt=j;break;}
        for(let j=Math.max(a+5,fmt+1);j<Math.min(r.length,a+15);j++)if(/^(CS|BTL|PZ|N|CT|CTN|PAL)$/i.test(text(r[j]))){unitCol=j;break;}
        if(fmt<0)fmt=unitCol>=0?unitCol-1:a+8;
        const old=fmt-a>=10;
        // Per-row formulas and literal codes take priority: old sheets also mix layouts within one sheet.
        let actCol=-1;
        for(let j=a+2;j<=Math.min(a+8,r.length-1);j++){const f=ws[column(j)+(i+1)]?.f||'';if(/BOM!/i.test(f)||(/Pivot ACT/i.test(f)&&/A:B/i.test(f))){actCol=j;break;}}
        if(actCol<0){const literals=[];for(let j=a+4;j<=Math.min(a+8,r.length-1);j++)if(isActCode(r[j]))literals.push(j);if(literals.length)actCol=literals.includes(chosenACT)?chosenACT:literals[0];}
        if(actCol<0)actCol=chosenACT??(fmt-(old?5:3));
        const originalACT=text(r[actCol]);
        const actReadWarning=usable(originalACT)&&!isActCode(originalACT)?'Il campo letto come ACT contiene una descrizione o un imballo: abbinamento originale non affidabile.':'';
        let week=meta.week;if(!week&&Number.isInteger(r[0])&&r[0]>=1&&r[0]<=53)week=r[0];
        // Quantities may have blank spacer columns. Never treat a single quantity as both cases and pieces.
        const qty=[];const qtyStart=unitCol>=0?unitCol+1:fmt+1;
        for(let j=qtyStart;j<Math.min(r.length,qtyStart+5);j++){const n=numeric(r[j]);if(n!==null)qty.push({col:j,value:n});else if(text(r[j])&&!/^#/.test(text(r[j])))break;if(qty.length===2)break;}
        const cases=qty.length===2?qty[0].value:null,bottles=qty.length===2?qty[1].value:null;
        const quantityWarning=bottles===null?'Quantità totale non leggibile in modo univoco nella riga originale.':'';
        const notesStart=qty.length===2?qty[1].col+1:Math.max(qtyStart+2,fmt+4);
        const notes=r.slice(notesStart).map((v,j)=>({column:column(notesStart+j),value:text(v)})).filter(x=>x.value);
        const famCol=(old||a===7)?a+3:a+2,productCol=(old||a===7)?a+4:a+3;
        const candidateClient=text(r[a-2]);const client=/[A-Z]/i.test(candidateClient)&&!isDate(candidateClient)&&!(/^(#|DOP|AOP|BP\d|DN\d)/i.test(candidateClient))?candidateClient:'';
        const completion=rowCompletion(ws,i+1,[a,a+1,famCol,productCol,actCol,...qty.map(q=>q.col)],options.stylesRead===true);
        records.push({id:name+'!'+(i+1),sheet:name,sourceRow:i+1,year:meta.year,week,weekCell:Number.isInteger(r[0])&&r[0]>=1&&r[0]<=53?r[0]:null,period:meta.year+'-'+(week?String(week).padStart(2,'0'):'ND'),line:meta.line,lineRaw:text(r[1]),order:/^(DOP|AOP)/i.test(text(r[a-1]))?text(r[a-1]):'',salesOrder:/^DN\d/i.test(text(r[2]))?text(r[2]):'',article:text(r[a]),client,clientCode:/^BP\d/i.test(text(r[a-3]))?text(r[a-3]):'',description:text(r[a+1]),family:text(r[famCol]),product:text(r[productCol]),originalACT,actColumn:column(actCol),actReadWarning,quantityWarning,quantityCells:quantityWarning?r.slice(fmt,fmt+8).map((v,j)=>({column:column(fmt+j),value:text(v)})).filter(x=>x.value):[],format:text(r[fmt]),unit:unitCol>=0?text(r[unitCol]):'',cases,bottles,inputDate:isDate(r[3])?text(r[3]):'',notes,...completion});
      }
      layouts.push({sheet:name,line:meta.line,week:meta.week,records:candidates.length,actColumn:chosenACT==null?'auto':column(chosenACT)});
      if(onProgress&&si%20===0)onProgress({done:si,total:sheets.length});
    });
    if(!records.length)throw Error('Nessuna riga di produzione riconosciuta. Carica il programma con i fogli linea_settimana.');
    return {filename,readerVersion:PROGRAM_READER_VERSION,completionAvailable:options.stylesRead===true,importedAt:new Date().toISOString(),sheetCount:sheets.length,records,excluded,skipped,layouts};
  }
  function parseCatalog(wb,XLSX,filename){const n=wb.SheetNames.find(n=>key(n)==='ISTRUZIONI SPECIALI');if(!n)throw Error('Manca il foglio «Istruzioni speciali» con articolo, aceto e istruzioni.');const rows=rowsOf(wb.Sheets[n],XLSX,5);const entries=rows.slice(1).flatMap((r,i)=>text(r[0])?[{article:text(r[0]),act:text(r[1]),instruction:text(r[2]),row:i+2}]:[]);if(!entries.length)throw Error('Il catalogo non contiene articoli.');const eqName=wb.SheetNames.find(n=>key(n)==='ACETI COMPARATI');const equivalents=[];if(eqName)for(const r of rowsOf(wb.Sheets[eqName],XLSX,9)){const s=text(r[5]);if(s&&key(s)!=='ACETI EQUIVALENTI')equivalents.push({text:s,codes:(s.match(/\b(?:ACT[A-Z0-9_]+|L_[A-Z0-9_]+)/gi)||[]).map(key)});}return {filename,importedAt:new Date().toISOString(),entries,equivalents};}
  function catalogIndex(catalog){const idx=new Map();for(const e of catalog.entries){const k=key(e.article);if(!idx.has(k))idx.set(k,[]);idx.get(k).push(e);}return idx;}
  function resolve(record,index){const entries=index.get(key(record.article))||[];const acts=[...new Set(entries.filter(e=>usable(e.act)).map(e=>key(e.act)))];const instruction=[...new Set(entries.map(e=>e.instruction).filter(Boolean))].join('\n');const original=usable(record.originalACT)&&!record.actReadWarning?text(record.originalACT):'';let status,act,reason;
    if(acts.length>1){status='conflict';act=original;reason='Più ACT associati allo stesso articolo nel catalogo.';}
    else if(original){act=original;if(acts.length===1&&key(original)!==acts[0]){status='conflict';reason='L’ACT del programma è diverso da quello nelle istruzioni speciali.';}else{status='present';reason=entries.length?'ACT presente nel programma.':'ACT presente nel programma; articolo assente dal catalogo.';}}
    else if(acts.length===1){status='recovered';act=entries.find(e=>usable(e.act)).act;reason='ACT recuperato per corrispondenza esatta del codice articolo.';}
    else{status='missing';act='';reason=entries.length?'L’articolo è presente, ma manca un ACT valido nel catalogo.':'Codice articolo non trovato nelle istruzioni speciali.';}
    return {...record,act,status,reason,instruction,catalogACTs:acts,catalogRows:entries.map(e=>e.row)};
  }
  function resolveAll(program,catalog){const idx=catalogIndex(catalog);return program.records.map(r=>resolve(r,idx));}
  return {text,key,usable,value,column,rowsOf,lineName,sheetMeta,findArticle,PROGRAM_READER_VERSION,greenFill,rowCompletion,completionSummary,parseProgram,parseCatalog,catalogIndex,resolve,resolveAll};
});
