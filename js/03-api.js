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
async function shRead(tab){
  // [] means the sheet is genuinely empty; a read that FAILED is recorded in __failedTabs so callers can tell the two apart
  try{const d=await _fx(`${CFG.SCRIPT_URL}?action=read&tab=${encodeURIComponent(tab)}`);if(d&&d.error)console.warn('[sheet] '+tab+': '+d.error);return d.values||[]}
  catch(e){window.__failedTabs.add(tab);return[]}
}
async function _write(url){
  window.__pendingWrites++;window.__lastWriteAt=Date.now();
  try{
    const d=await _fx(url);
    if(d&&d.error){_netFail('⚠️ Sheet error: '+String(d.error).slice(0,60));return null}
    return d;
  }catch(e){_netFail('⚠️ Could not save to the sheet — check your connection and try again');return null}
  finally{window.__pendingWrites--;window.__lastWriteAt=Date.now()}
}
async function shAppend(tab,row){return _write(`${CFG.SCRIPT_URL}?action=append&tab=${encodeURIComponent(tab)}&row=${encodeURIComponent(JSON.stringify(row))}`)}
async function shPutRow(tab,rowIdx,cellMap){
  // Write multiple cells in parallel
  await Promise.all(Object.entries(cellMap).map(([col,val])=>shPut(tab,col+rowIdx,val)));
}
async function shPut(tab,cell,val){return _write(`${CFG.SCRIPT_URL}?action=put&tab=${encodeURIComponent(tab)}&cell=${encodeURIComponent(cell)}&val=${encodeURIComponent(val)}`)}
async function shUpsert(tab,keyCol,keyVal,row){
  return _write(`${CFG.SCRIPT_URL}?action=upsert&tab=${encodeURIComponent(tab)}&keyCol=${encodeURIComponent(keyCol)}&keyVal=${encodeURIComponent(keyVal)}&row=${encodeURIComponent(JSON.stringify(row))}`);
}
