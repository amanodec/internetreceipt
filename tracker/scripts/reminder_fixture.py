"""Encrypted synthetic day for disposable reminder checks only."""
SEED='''async()=>{
 const report=(await chrome.runtime.sendMessage({kind:'read'})).report;
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('internetreceipt-private');q.onsuccess=()=>resolve(q.result);q.onerror=reject});
 const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=reject});
 const read=db.transaction('sealed').objectStore('sealed');
 const [key,meta,control]=await Promise.all(['key','meta','control'].map(k=>req(read.get(k))));
 const aad=id=>new TextEncoder().encode('InternetReceipt:1:'+id);
 const state=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:control.iv,additionalData:aad('control'),tagLength:128},key,control.bytes)));
 const seal=async(id,value)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,bytes:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id),tagLength:128},key,new TextEncoder().encode(JSON.stringify(value)))}};
 const date=report.today,id=state.refs[date]??crypto.randomUUID();
 const day={date,version:state.version,sites:{'example.com':{ms:60000,visits:1}},buckets:Array(96).fill(0),coverage:Array(96).fill(true),opens:1,closes:0,audio:0,longest:60000,partial:true,cutoff:Date.now()};day.buckets[48]=60000;
 state.refs[date]=id;state.generation++;
 const entries=[[id,await seal('day:'+id,day)],['control',await seal('control',state)],['meta',{schema:1,revision:meta.revision+1}]];
 await new Promise((resolve,reject)=>{const tx=db.transaction('sealed','readwrite');tx.oncomplete=resolve;tx.onerror=reject;for(const [id,value] of entries)tx.objectStore('sealed').put(value,id)});
 db.close();return date;
}'''
