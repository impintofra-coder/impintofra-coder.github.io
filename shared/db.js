/* Archivio condiviso del gestionale: ogni modulo usa le sue raccolte con un prefisso
   (s_ = Registro silos, t_ = Registro tank), così i moduli non si pestano i piedi
   e il Programma può leggerle tutte. */
window.nsDb=async function(prefix){
  const db=window.claude&&window.claude.use?await window.claude.use('db').catch(()=>null):null;
  if(!db)return null;
  return Object.freeze({collection:p=>db.collection(prefix+p),doc:p=>db.doc(prefix+p)});
};
