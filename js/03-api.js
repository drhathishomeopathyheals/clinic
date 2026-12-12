// 03-API.JS  (containment v1: request timeout, visible save failures, pending-write tracking)
window.__pendingWrites=0;window.__lastWriteAt=0;let _lastNetToast=0;
function _netFail(msg){const n=Date.now();if(n-_lastNetToast>4000){_lastNetToast=n;try{toast(msg,4200)}catch(e){}}}
async function _fx(url,timeoutMs=20000){
  const ctl=(typeof AbortController!=='undefined')?new AbortController():null;
  const t=ctl?setTimeout(()=>ctl.abort(),timeoutMs):null;
  try{
    const r=await fetch(url,ctl?{signal:ctl.signal}:undefined);
    if(!r.ok)throw new Error('HTTP '+r.status);
    return await r.json();                       // an HTML error page throws here
  }finally{if(t)clearTimeout(t)}
}
window.__failedTabs=new Set();
async function _readRaw(tab){      // the tab's values, or null if the read FAILED (an empty tab is [[...header]] or [], never null)
  try{const d=await _fx(`${CFG.SCRIPT_URL}?action=read&tab=${encodeURIComponent(tab)}`);if(d&&d.error)console.warn('[sheet] '+tab+': '+d.error);return d.values||[]}
  catch(e){return null}
}
async function shRead(tab){
  // [] means the sheet is genuinely empty; a read that FAILED is recorded in __failedTabs so callers can tell the two apart
  const v=await _readRaw(tab);if(v===null){window.__failedTabs.add(tab);return[]}return v;
}
async function _write(url,quiet){
  window.__pendingWrites++;window.__lastWriteAt=Date.now();
  try{
    const d=await _fx(url);
    if(d&&d.error){if(!quiet)_netFail('⚠️ Sheet error: '+String(d.error).slice(0,60));return null}
    return d;
  }catch(e){if(!quiet)_netFail('⚠️ Could not save to the sheet — check your connection and try again');return null}
  finally{window.__pendingWrites--;window.__lastWriteAt=Date.now()}
}
// ── Idempotent create ─────────────────────────────────────────────────────────────────────────────────
// A save can reach the sheet and its reply still be lost (slow data). Telling the user "failed" then invites a second tap and a DUPLICATE.
// So when there is no usable answer we CHECK THE SHEET for this record's id (column A) before reporting failure, and remember ids whose
// outcome is unknown so a retry checks first instead of writing again.
window.__ambiguousIds=new Set();
async function _landed(tab,id){            // row number if the record is in the sheet, 0 if not, null if we could not check
  const v=await _readRaw(tab);if(v===null)return null;
  for(let i=1;i<v.length;i++)if(String(v[i][0])===String(id))return i+1;
  return 0;
}
async function shAppend(tab,row){
  const url=`${CFG.SCRIPT_URL}?action=append&tab=${encodeURIComponent(tab)}&row=${encodeURIComponent(JSON.stringify(row))}`;
  const id=(row&&row[0]!==undefined&&row[0]!==null)?String(row[0]):'';
  window.__pendingWrites++;window.__lastWriteAt=Date.now();          // keep refreshes deferred through the whole operation
  try{
    if(id&&window.__ambiguousIds.has(id)){                          // an earlier try with this id ended without an answer
      const at=await _landed(tab,id);
      if(at>0){window.__ambiguousIds.delete(id);return{success:true,rowIdx:at,verified:true}}
    }
    const r=await _write(url,true);
    if(r){if(id)window.__ambiguousIds.delete(id);return r}
    if(id){
      const at=await _landed(tab,id);
      if(at>0){window.__ambiguousIds.delete(id);return{success:true,rowIdx:at,verified:true}}   // it DID save: success, no retry needed
      window.__ambiguousIds.add(id);
    }
    _netFail('⚠️ Could not save to the sheet — check your connection and try again');
    return null;
  }finally{window.__pendingWrites--;window.__lastWriteAt=Date.now()}
}
async function shPutRow(tab,rowIdx,cellMap){
  // Write multiple cells in parallel
  await Promise.all(Object.entries(cellMap).map(([col,val])=>shPut(tab,col+rowIdx,val)));
}
async function shPut(tab,cell,val){return _write(`${CFG.SCRIPT_URL}?action=put&tab=${encodeURIComponent(tab)}&cell=${encodeURIComponent(cell)}&val=${encodeURIComponent(val)}`)}
async function shUpsert(tab,keyCol,keyVal,row){
  return _write(`${CFG.SCRIPT_URL}?action=upsert&tab=${encodeURIComponent(tab)}&keyCol=${encodeURIComponent(keyCol)}&keyVal=${encodeURIComponent(keyVal)}&row=${encodeURIComponent(JSON.stringify(row))}`);
}
