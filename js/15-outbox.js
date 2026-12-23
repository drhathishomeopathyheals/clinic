// 15-OUTBOX.JS  — the durable "Not saved yet" list.
// Phase 1 by design: entries that could not be saved are kept ON THIS DEVICE, shown clearly in a red bar, survive a refresh, and are
// re-sent only when a person taps Retry. They are never mixed into patient lists, so they cannot become ghost records.
(function(){
  const KEY='zalak_outbox';
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return[]}};
  const save=a=>{try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}};
  const keyOf=i=>i.kind==='append'?('A|'+i.tab+'|'+String(i.row[0])):i.kind==='put'?('P|'+i.tab+'|'+i.cell):i.kind==='act'?('X|'+i.action+'|'+String((i.params&&(i.params.visitId||i.params.opId))||'')):('U|'+i.tab+'|'+i.keyVal);
  const clock=ts=>{const d=new Date(ts);const h=d.getHours();return ((h%12)||12)+':'+String(d.getMinutes()).padStart(2,'0')+(h>=12?' pm':' am')};
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function label(i){
    try{
      if(i.kind==='act')return i.label||('Stock: '+i.action);
      if(i.kind==='append'){const r=i.row,nm=((r[2]||'')+' '+(r[3]||'')).trim();
        if(i.tab===CFG.TABS.c)return 'Visit: '+nm+(r[7]?' · '+r[7]:'');
        if(i.tab===CFG.TABS.a)return 'Appointment: '+nm+' · '+(r[6]||'')+' '+(r[7]||'');
        if(i.tab===CFG.TABS.t)return 'Reminder: '+(r[4]||'')+' ('+(r[3]||'')+')';
        if(i.tab===CFG.TABS.i)return 'Inquiry: '+nm;
        if(i.tab===CFG.TABS.m)return 'Medicine: '+nm+' · '+(r[5]||'');
        if(i.tab===CFG.TABS.fc)return 'Certificate: '+nm;
        return 'New entry in '+i.tab}
      if(i.kind==='put')return 'Change'+(i.who?' for '+i.who:'')+': '+i.tab+' '+i.cell+' → '+String(i.val).slice(0,30);
      return 'Update in '+i.tab;
    }catch(e){return 'Unsaved change'}
  }
  function bar(){
    const n=load().length;let el=document.getElementById('ob-bar');
    if(!n){if(el)el.remove();return}
    if(!el){el=document.createElement('div');el.id='ob-bar';
      el.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:9000;background:#C0192A;color:#fff;font:600 14px Arial,sans-serif;padding:10px 16px;border-radius:22px;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:pointer;max-width:92vw;text-align:center';
      el.onclick=()=>window.openOutbox();document.body.appendChild(el)}
    el.textContent='⚠️ '+n+(n===1?' entry':' entries')+' not saved — tap to review';
  }
  window.outboxCount=()=>load().length;
  window.outboxAdd=function(item){
    const a=load(),key=keyOf(item),i=a.findIndex(x=>x.key===key);
    const rec=Object.assign({},item,{key,at:Date.now(),tries:0,msg:'waiting to be saved'});rec.label=label(rec);
    if(i>=0){rec.at=a[i].at;rec.tries=a[i].tries;a[i]=rec}else a.push(rec);
    save(a);bar();if(document.getElementById('ob-modal'))render();
  };
  window.outboxDoneAppend=(tab,id)=>{const k='A|'+tab+'|'+id,a=load(),n=a.filter(x=>x.key!==k);if(n.length!==a.length){save(n);bar();if(document.getElementById('ob-modal'))render()}};
  window.outboxDonePut=(tab,cell)=>{const k='P|'+tab+'|'+cell,a=load(),n=a.filter(x=>x.key!==k);if(n.length!==a.length){save(n);bar();if(document.getElementById('ob-modal'))render()}};
  async function run(rec){
    if(rec.kind==='act'){                       // a stock action: the script recognises a repeat (same visit / same operation id) and does nothing twice
      let d=null;try{d=await _fx(_u(Object.assign({action:rec.action},rec.params)))}catch(e){d=null}
      if(d&&d.success)return{ok:true};
      if(d&&d.error&&!/lock|timed out|too many|auth|locked/i.test(String(d.error)))return{ok:false,blocked:true,msg:'refused by the sheet: '+d.error};
      return{ok:false,msg:'could not reach the sheet'};
    }
    if(rec.kind==='append'){
      const r=await shAppend(rec.tab,rec.row,{noQueue:true});
      if(!(r&&r.success))return{ok:false,msg:'could not reach the sheet'};
      for(const f of(rec.follow||[])){const r2=await shAppend(f.tab,f.row,{noQueue:true});if(!(r2&&r2.success))return{ok:false,msg:'the entry is saved, but its reminder is not yet'}}
      return{ok:true};
    }
    if(rec.kind==='put'){
      if(!rec.rowId)return{ok:false,blocked:true,msg:'cannot be re-applied safely — please make this change again by hand'};
      const v=await _readRaw(rec.tab);if(v===null)return{ok:false,msg:'could not reach the sheet'};
      const n=parseInt(String(rec.cell).replace(/\D/g,''));
      if(!v[n-1]||String(v[n-1][0])!==String(rec.rowId))return{ok:false,blocked:true,msg:'the sheet rows have changed since — NOT applied. Please make this change again by hand'};
      const r=await _write(_u({action:'put',tab:rec.tab,cell:rec.cell,val:rec.val}),true);
      return r?{ok:true}:{ok:false,msg:'could not reach the sheet'};
    }
    const r=await _write(_u({action:'upsert',tab:rec.tab,keyCol:rec.keyCol,keyVal:rec.keyVal,row:JSON.stringify(rec.row)}),true);
    return r?{ok:true}:{ok:false,msg:'could not reach the sheet'};
  }
  const running=new Set();                    // one retry per entry at a time: a double tap must never send it twice
  async function retry(key){
    if(running.has(key))return false;
    const rec=load().find(x=>x.key===key);if(!rec)return false;
    running.add(key);
    try{return await retry1(key,rec)}finally{running.delete(key)}
  }
  async function retry1(key,rec){
    mark(key,'saving…');
    let r;try{r=await run(rec)}catch(e){r={ok:false,msg:'unexpected error'}}
    const a=load();
    if(r.ok){save(a.filter(x=>x.key!==key))}
    else{const i=a.findIndex(x=>x.key===key);if(i>=0){a[i].tries=(a[i].tries||0)+1;a[i].msg=r.msg;a[i].blocked=!!r.blocked;save(a)}}
    bar();if(document.getElementById('ob-modal'))render();
    return r.ok;
  }
  function mark(key,msg){const a=load(),i=a.findIndex(x=>x.key===key);if(i>=0){a[i].msg=msg;save(a);if(document.getElementById('ob-modal'))render()}}
  async function retryAll(){
    let n=0;for(const rec of load().slice().sort((a,b)=>a.at-b.at)){if(await retry(rec.key))n++}
    if(n){toast('✅ '+n+' saved');try{loadAll()}catch(e){}}else if(load().length)toast('Still not saved — check the connection and try again',3500);
  }
  window.outboxRetryAll=retryAll;
  function render(){
    let ov=document.getElementById('ob-modal');if(!ov)return;
    const a=load().slice().sort((x,y)=>x.at-y.at);
    const rows=a.map(r=>'<div style="border:1px solid #E3E8F3;border-radius:12px;padding:10px 12px;margin:8px 0"><div style="font-weight:700;font-size:14px">'+esc(r.label)+'</div>'
      +'<div style="font-size:12px;color:'+(r.blocked?'#C0192A':'#5F6B88')+';margin:3px 0 8px">'+clock(r.at)+' · '+esc(r.msg||'waiting to be saved')+'</div>'
      +'<button data-act="retry" data-key="'+esc(r.key)+'" style="background:#2F855A;color:#fff;border:0;border-radius:8px;padding:7px 14px;font-weight:600;margin-right:8px"'+(r.blocked?' disabled style="opacity:.4"':'')+'>Retry</button>'
      +'<button data-act="discard" data-key="'+esc(r.key)+'" style="background:#fff;color:#C0192A;border:1px solid #E8A3AB;border-radius:8px;padding:7px 14px;font-weight:600">Discard</button></div>').join('');
    ov.querySelector('#ob-list').innerHTML=a.length?rows:'<div style="padding:16px;text-align:center;color:#2F855A;font-weight:600">✅ Everything is saved</div>';
    ov.querySelector('#ob-all').style.display=a.length>1?'inline-block':'none';
  }
  window.openOutbox=function(){
    if(document.getElementById('ob-modal'))return;
    const ov=document.createElement('div');ov.id='ob-modal';
    ov.style.cssText='position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif';
    ov.innerHTML='<div style="background:#fff;border-radius:16px;width:92vw;max-width:560px;max-height:80vh;overflow:auto;padding:18px"><div style="font-size:18px;font-weight:700">Not saved yet</div>'
      +'<div style="font-size:13px;color:#5F6B88;margin:6px 0 10px">These entries are on <b>this device only</b> — they are not in the sheet yet. Tap <b>Retry</b> when the connection is back. If one cannot be saved, write it on paper and discard it.</div>'
      +'<div id="ob-list"></div><div style="margin-top:12px;text-align:right"><button id="ob-all" style="background:#4259A8;color:#fff;border:0;border-radius:8px;padding:8px 16px;font-weight:600;margin-right:8px">Retry all</button><button id="ob-close" style="background:#fff;border:1px solid #D3DAEA;border-radius:8px;padding:8px 16px;font-weight:600">Close</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click',async e=>{
      const b=e.target.closest('button');if(!b){if(e.target===ov)ov.remove();return}
      if(b.id==='ob-close'){ov.remove();return}
      if(b.id==='ob-all'){await retryAll();return}
      const key=b.dataset.key;
      if(b.dataset.act==='retry'){if(await retry(key)){toast('✅ Saved');try{loadAll()}catch(x){}}}
      if(b.dataset.act==='discard'){if(confirm('Discard this entry? It will NOT be saved anywhere. Only do this if you have written it down or it was a mistake.')){save(load().filter(x=>x.key!==key));bar();render()}}
    });
    render();
  };
  window.addEventListener('online',()=>{if(load().length)try{toast('Back online — tap the red bar to save the waiting entries',5000)}catch(e){}});
  bar();
})();
