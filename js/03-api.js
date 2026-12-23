// 03-API.JS  (v3: timeouts, visible failures, idempotent creates, PIN + device id on every request, durable "not saved yet" hooks)
(function(){let n=0;Object.defineProperty(window,'__pendingWrites',{configurable:true,get(){return n},set(v){const was=n;n=v;if(window.__busyChange)try{window.__busyChange(n,was)}catch(e){}}})})();     // every save that starts or ends passes through here, so ONE hook can show the waiting state for every form
window.__lastWriteAt=0;let _lastNetToast=0;
function _netFail(msg){const n=Date.now();if(n-_lastNetToast>4000){_lastNetToast=n;try{toast(msg,4200)}catch(e){}}}
function _ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}return null}
function _dev(){let d=_ls('zalak_dev');if(!d){d=(/Mobi|Android|iPhone/i.test(navigator.userAgent)?'phone-':'laptop-')+Math.random().toString(36).slice(2,6);_ls('zalak_dev',d)}return d}
function _u(o){const p=Object.assign({},o),k=_ls('zalak_pin');if(k)p.k=k;p.d=_dev();return CFG.SCRIPT_URL+'?'+Object.entries(p).map(([a,b])=>a+'='+encodeURIComponent(b)).join('&')}
async function _fx(url,timeoutMs=20000,opts){
  if(window.__pinOpen&&!(opts&&opts.pinTest))return{error:'auth'};      // locked: do not hammer the server (it counts wrong attempts)
  const ctl=(typeof AbortController!=='undefined')?new AbortController():null;
  const t=ctl?setTimeout(()=>ctl.abort(),timeoutMs):null;
  const sentWith=(()=>{try{return new URL(url).searchParams.get('k')||''}catch(e){return''}})();   // the PIN THIS request carried
  try{
    const r=await fetch(url,ctl?{signal:ctl.signal}:undefined);
    if(!r.ok)throw new Error('HTTP '+r.status);
    const d=await r.json();                      // an HTML error page throws here
    if(d&&(d.error==='auth'||d.error==='locked')&&!(opts&&opts.pinTest)){
      const now=_ls('zalak_pin')||'';
      // A refusal only counts if the PIN that was refused is still the one saved. A LATE reply to a request that was sent before
      // (or with an older PIN than) the one just typed must not wipe the new PIN and lock the screen again.
      if(sentWith===now){_ls('zalak_pin',null);_ls('zalak_user',null);if(typeof _needPin==='function')_needPin(d.error==='locked'?'locked':(now?'revoked':'auth'))}
    }
    return d;
  }finally{if(t)clearTimeout(t)}
}
window.__failedTabs=new Set();
async function _readRaw(tab){      // the tab's values, or null if the read FAILED (an empty tab is [[...header]] or [], never null)
  try{const d=await _fx(_u({action:'read',tab}));if(d&&(d.error==='auth'||d.error==='locked'))return null;if(d&&d.error)console.warn('[sheet] '+tab+': '+d.error);return d.values||[]}
  catch(e){return null}
}
async function shRead(tab){
  const v=await _readRaw(tab);if(v===null){window.__failedTabs.add(tab);return[]}return v;
}
async function _write(url,quiet){
  window.__pendingWrites++;window.__lastWriteAt=Date.now();
  try{
    const d=await _fx(url);
    if(d&&d.error){if(!quiet&&d.error!=='auth'&&d.error!=='locked')_netFail('⚠️ Sheet error: '+String(d.error).slice(0,60));return null}
    return d;
  }catch(e){if(!quiet)_netFail('⚠️ Could not save to the sheet — check your connection and try again');return null}
  finally{window.__pendingWrites--;window.__lastWriteAt=Date.now()}
}
// ── Idempotent create ────────────────────────────────────────────────────────────────────────────
// A save can reach the sheet and its reply still be lost. So with no usable answer we CHECK THE SHEET for this record's id (column A) before
// reporting failure, and remember ids whose outcome is unknown so a retry checks first instead of writing again.
window.__ambiguousIds=new Set();
async function _landed(tab,id){            // row number if the record is in the sheet, 0 if not, null if we could not check
  const v=await _readRaw(tab);if(v===null)return null;
  for(let i=1;i<v.length;i++)if(String(v[i][0])===String(id))return i+1;
  return 0;
}
// opts: {noQueue:true} (used by the retry list itself), {follow:[{tab,row}]} (rows that must follow this one when it is retried)
async function shAppend(tab,row,opts){
  const url=_u({action:'append',tab,row:JSON.stringify(row)});
  const id=(row&&row[0]!==undefined&&row[0]!==null)?String(row[0]):'';
  window.__pendingWrites++;window.__lastWriteAt=Date.now();
  try{
    if(id&&window.__ambiguousIds.has(id)){
      const at=await _landed(tab,id);
      if(at>0){window.__ambiguousIds.delete(id);if(window.outboxDoneAppend)outboxDoneAppend(tab,id);return{success:true,rowIdx:at,verified:true}}
    }
    const r=await _write(url,true);
    if(r){if(id){window.__ambiguousIds.delete(id);if(window.outboxDoneAppend)outboxDoneAppend(tab,id)}return r}
    if(id){
      const at=await _landed(tab,id);
      if(at>0){window.__ambiguousIds.delete(id);if(window.outboxDoneAppend)outboxDoneAppend(tab,id);return{success:true,rowIdx:at,verified:true}}
      window.__ambiguousIds.add(id);
    }
    if(!(opts&&opts.noQueue)&&window.outboxAdd)outboxAdd({kind:'append',tab,row,follow:(opts&&opts.follow)||[]});     // keep it on this device, visibly, until it is saved
    if(!window.__pinOpen)_netFail('⚠️ Not saved — it is kept in the "Not saved yet" list');
    return null;
  }finally{window.__pendingWrites--;window.__lastWriteAt=Date.now()}
}
function _rowInfo(tab,cell){           // which record lives at this cell's row (so a later retry can prove it is still the same row)
  try{
    const n=parseInt(String(cell).replace(/\D/g,''));if(!n)return{};
    if(tab===CFG.TABS.c||tab===CFG.TABS.i||tab===CFG.TABS.m){const p=S.patients.find(x=>x.tab===tab&&x.rowIdx===n);if(p)return{id:p.id,who:((p.first||'')+' '+(p.last||'')).trim()}}
    if(tab===CFG.TABS.a){const a=S.appointments.find(x=>x.rowIdx===n);if(a)return{id:a.id,who:((a.first||'')+' '+(a.last||'')).trim()}}
    if(tab===CFG.TABS.t){const t=S.tasks.find(x=>x.rowIdx===n);if(t)return{id:t.id,who:t.name||''}}
  }catch(e){}
  return{};
}
async function shPutRow(tab,rowIdx,cellMap){
  await Promise.all(Object.entries(cellMap).map(([col,val])=>shPut(tab,col+rowIdx,val)));
}
async function shPut(tab,cell,val,opts){
  const r=await _write(_u({action:'put',tab,cell,val}));
  if(r){if(window.outboxDonePut)outboxDonePut(tab,cell);return r}
  if(!(opts&&opts.noQueue)&&window.outboxAdd){const ri=_rowInfo(tab,cell);outboxAdd({kind:'put',tab,cell,val:String(val),rowId:(opts&&opts.rowId)||ri.id||'',who:ri.who||(opts&&opts.who)||''})}
  return null;
}
async function shUpsert(tab,keyCol,keyVal,row,opts){
  const r=await _write(_u({action:'upsert',tab,keyCol,keyVal,row:JSON.stringify(row)}));
  if(r)return r;
  if(!(opts&&opts.noQueue)&&window.outboxAdd)outboxAdd({kind:'upsert',tab,keyCol,keyVal:String(keyVal),row});
  return null;
}
