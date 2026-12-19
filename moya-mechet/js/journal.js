'use strict';
// Append-only, with independent transactions for simultaneous tabs.
const Journal = (() => {
  let db, connection, device, sessionId=null;
  const uuid=()=>globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  try {
    device=localStorage.getItem('moya-mechet-device') || uuid();
    localStorage.setItem('moya-mechet-device',device);
  } catch {device=uuid()}
  // urgent — при уходе со страницы: IndexedDB может не успеть, поэтому сразу синхронно в localStorage
  // (sync.js отправляет и эти события, а потом удаляет).
  function log(type,data={},eventSession=sessionId,{urgent=false}={}) {
    if(type==='session.start')eventSession=sessionId=uuid();
    const event={v:1,id:uuid(),time:new Date().toISOString(),device,sessionId:eventSession,type,data};
    if(type==='session.end')sessionId=null;
    function fallback(){
      try {localStorage.setItem('moya-mechet-event-'+event.id,JSON.stringify(event))}catch{}
    }
    if(urgent){fallback();return}
    function append(conn){
      try{
        const tx=conn.transaction('events','readwrite');
        tx.onabort=fallback;tx.objectStore('events').add(event);
      }catch{fallback()}
    }
    if(connection){append(connection);return}
    if(!db)db=new Promise((resolve,reject)=>{
      const req=indexedDB.open('moya-mechet-journal',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('events',{autoIncrement:true});
      req.onsuccess=()=>{
        connection=req.result;
        connection.onversionchange=()=>{connection.close();connection=null;db=null};
        resolve(connection);
      };
      req.onerror=()=>reject(req.error);
    });
    db.then(append,fallback);
  }
  return {log,get sessionId(){return sessionId},get device(){return device}};
})();
