(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CantinaDiff=factory();})(typeof self!=='undefined'?self:globalThis,function(){'use strict';
function comparePrograms(before, after) {
  const fields = ['period','line','article','order','description','family','product','originalACT','format','unit','cases','bottles'];
  const codes = new Set(['period','line','article','order','originalACT']);
  const key = value => String(value ?? '').trim().toUpperCase();
  const clean = (name,value) => name==='cases'||name==='bottles' ? (typeof value==='number'&&Number.isFinite(value)?value:null) : codes.has(name)?key(value):key(value).replace(/\s+/g,' ');
  const signature = (row, ignore=[]) => JSON.stringify(fields.filter(f=>!ignore.includes(f)).map(f=>clean(f,row[f])));
  const identity = row => key(row.order) ? JSON.stringify(['order',key(row.order),key(row.article)]) : key(row.article) ? JSON.stringify(['article',key(row.period),key(row.article)]) : JSON.stringify(['unknown',signature(row)]);
  const snapshot = row => Object.fromEntries([...fields,'client','actReadWarning','completionStatus'].map(name=>[name,row[name]??(name==='cases'||name==='bottles'?null:'')]));
  const groups = new Map();
  for (const [side,rows] of [['before',before.records||[]],['after',after.records||[]]]) {
    for (const row of rows) {
      const id=identity(row);
      if(!groups.has(id))groups.set(id,{before:[],after:[]});
      groups.get(id)[side].push(row);
    }
  }
  const entries=[];
  const doneOf = row => row.completionStatus==='completed'?1:row.completionStatus==='planned'?0:null;
  function doneCheck(a,b){
    const x=doneOf(a),y=doneOf(b);
    if(x!==null&&y!==null&&x!==y)entries.push({type:y?'done':'undone',before:snapshot(a),after:snapshot(b),fields:['completionStatus']});
  }
  function changed(a,b){
    const changedFields=fields.filter(f=>clean(f,a[f])!==clean(f,b[f]));
    if(!changedFields.length){doneCheck(a,b);return;}
    const x=doneOf(a),y=doneOf(b);
    if(x!==null&&y!==null&&x!==y)changedFields.push('completionStatus');
    entries.push({type:changedFields.some(f=>f==='line'||f==='period')?'moved':'modified',before:snapshot(a),after:snapshot(b),fields:changedFields});
  }
  function uniquePairs(oldRows,newRows,makeKey){
    const oldMap=new Map(),newMap=new Map();
    for(const row of oldRows){const k=makeKey(row);if(!oldMap.has(k))oldMap.set(k,[]);oldMap.get(k).push(row);}
    for(const row of newRows){const k=makeKey(row);if(!newMap.has(k))newMap.set(k,[]);newMap.get(k).push(row);}
    const pairedOld=new Set(),pairedNew=new Set();
    for(const [k,a] of oldMap){const b=newMap.get(k);if(a.length===1&&b?.length===1){changed(a[0],b[0]);pairedOld.add(a[0]);pairedNew.add(b[0]);}}
    return [oldRows.filter(r=>!pairedOld.has(r)),newRows.filter(r=>!pairedNew.has(r))];
  }
  for(const group of groups.values()){
    const remaining=new Map();
    for(const row of group.before){const s=signature(row);if(!remaining.has(s))remaining.set(s,[]);remaining.get(s).push(row);}
    let newRows=[];
    for(const row of group.after){const same=remaining.get(signature(row));if(same?.length){const i=same.findIndex(o=>doneOf(o)===doneOf(row));doneCheck(i>=0?same.splice(i,1)[0]:same.pop(),row);}else newRows.push(row);}
    let oldRows=[...remaining.values()].flat();
    [oldRows,newRows]=uniquePairs(oldRows,newRows,row=>signature(row,['period','line']));
    [oldRows,newRows]=uniquePairs(oldRows,newRows,row=>JSON.stringify([key(row.period),key(row.line)]));
    if(oldRows.length===1&&newRows.length===1){changed(oldRows[0],newRows[0]);oldRows=[];newRows=[];}
    for(const row of oldRows)entries.push({type:'removed',before:snapshot(row),after:null,fields:[]});
    for(const row of newRows)entries.push({type:'added',before:null,after:snapshot(row),fields:[]});
  }
  entries.sort((a,b)=>{const x=a.after||a.before,y=b.after||b.before;return key(x.period).localeCompare(key(y.period))||key(x.line).localeCompare(key(y.line),undefined,{numeric:true})||key(x.order).localeCompare(key(y.order),undefined,{numeric:true})||key(x.article).localeCompare(key(y.article))||a.type.localeCompare(b.type);});
  const counts={added:0,removed:0,moved:0,modified:0,done:0,undone:0,total:entries.length};
  for(const entry of entries)counts[entry.type]++;
  return {counts,entries};
}
return {comparePrograms};});
