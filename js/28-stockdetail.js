// 28-STOCKDETAIL.JS — the medicine detail screen, redesigned: quantity actions (receive, stock-take, ordered) are separate from editing details;
// every number change shows a preview and an Undo; an order records its QUANTITY; Retire is a small link at the bottom (still confirmed).
(function(){
  const esc=window.escH;
  const med=s=>S.stock.find(x=>x.serial===Number(s));
  const refresh=()=>{try{renderStock();renderBriefing();updateBadges()}catch(e){}};
  const BIG=(delta,cur)=>Math.abs(delta)>=100||(Math.abs(delta)>=20&&Math.abs(delta)>=5*Math.max(cur,1));       // an unusually large change is confirmed first
  const num=id=>{const v=(document.getElementById(id)||{}).value;const n=Number(v);return(v===''||v==null||!isFinite(n)||Math.floor(n)!==n)?null:n};
  async function act(serial,params,label){const d=await stockAct('stock',Object.assign({serial},params),label||'Stock change');if(d&&d.success){if(d.balance)stockApply([d.balance]);return d}if(d&&d.error)toast('⚠️ '+d.error,4200);return null}
  // ---- mark as ordered: asks HOW MANY, then confirms ----
  window.stOrderPrompt=function(serial,after){
    const m=med(serial);if(!m)return;
    stockConfirm({title:'Mark as ordered?',positive:true,keep:'Cancel',yes:'Yes, I ordered it',
      body:`How many of <b>${esc(m.name)}</b> did you order?<input id="so-qty-ask" type="number" min="1" step="1" inputmode="numeric" value="${stockSuggestQty(m)}" style="display:block;width:100%;box-sizing:border-box;margin:10px 0 8px;padding:12px;font-size:20px;text-align:center;border:1px solid #d1d5db;border-radius:10px"><span style="font-size:13px">It disappears from the reminders until the delivery is received. Your stock does not change.</span>`,
      collect:()=>Number((document.getElementById('so-qty-ask')||{}).value),
      validate:q=>(!Number.isInteger(q)||q<1)?'Enter how many you ordered (a whole number, 1 or more).':'',
      onYes:async q=>{const d=await act(serial,{op:'ordered',value:'1',qty:q},'Mark as ordered');if(!d)return;refresh();if(document.getElementById('stock-mov').classList.contains('on')&&document.getElementById('sd-qty'))openStockDetail(serial);if(after)after();
        snackUndo('📦 '+m.name+': '+q+' ordered',async()=>{await act(serial,{op:'ordered',value:''},'Clear ordered');refresh();if(document.getElementById('sd-qty'))openStockDetail(serial);toast('Undone')})}});
  };
  window.stockOrdered=function(serial,v){if(v){stOrderPrompt(serial);return}
    stockConfirm({title:'Clear the ordered mark?',body:'<b>'+esc((med(serial)||{}).name||'This medicine')+'</b> will no longer be marked as ordered and will show in the reminders again if it is low. Your stock does not change.',keep:'Cancel',yes:'Yes, clear it',
      onYes:async()=>{const d=await act(serial,{op:'ordered',value:''},'Clear ordered');if(d){refresh();if(document.getElementById('sd-qty'))openStockDetail(serial);toast('Cleared')}}})};
  window.stOrdered=function(serial){stOrderPrompt(serial,()=>{try{openStockTask()}catch(e){}})};       // the Briefing's one-medicine "Ordered" asks the same
  // ---- received a delivery / stock-take: preview, confirm only if unusual, then an Undo ----
  window.sdPreview=function(kind){
    const serial=Number(document.getElementById('sd-serial').value),m=med(serial);if(!m)return;
    const el=document.getElementById(kind==='recv'?'sd-recv-prev':'sd-count-prev');const n=num(kind==='recv'?'sd-recv':'sd-count');
    if(n===null||(kind==='recv'&&n<1)||(kind==='count'&&n<0)){el.textContent='';return}
    const after=kind==='recv'?m.qty+n:n;el.innerHTML='Stock: '+m.qty+' → <b>'+after+'</b>'+(after-m.qty!==0?' ('+(after-m.qty>0?'+':'')+(after-m.qty)+')':' (no change)');
  };
  const applyChange=async(serial,kind,n)=>{
    const m=med(serial),before=m.qty;
    const params=kind==='recv'?{op:'receive',qty:n}:{op:'edit',qty:n};
    const d=await act(serial,params,kind==='recv'?'Receive stock':'Stock-take');if(!d)return;
    const after=(med(serial)||{}).qty;refresh();openStockDetail(serial);
    snackUndo((kind==='recv'?'✅ '+n+' added':'✅ Count saved')+' · '+m.name+': '+before+' → '+after,async()=>{const u=await act(serial,{op:'edit',qty:before,note:'Undo: back to '+before},'Undo');if(u){refresh();openStockDetail(serial);toast('Undone: back to '+before)}});
  };
  const guarded=(serial,kind,n)=>{
    const m=med(serial),after=kind==='recv'?m.qty+n:n,delta=after-m.qty;
    if(BIG(delta,m.qty)){stockConfirm({title:'Is this right?',positive:true,keep:'Cancel',yes:kind==='recv'?'Yes, add '+n:'Yes, save '+n,body:'<b>'+esc(m.name)+'</b> will change from <b>'+m.qty+'</b> to <b>'+after+'</b> ('+(delta>0?'+':'')+delta+'). That is a big change. Please check the number.',onYes:()=>applyChange(serial,kind,n)});return}
    applyChange(serial,kind,n);
  };
  window.stockReceive=function(serial){const n=num('sd-recv');if(n===null||n<1){toast('⚠️ Enter how many arrived (a whole number, 1 or more)');return}guarded(serial,'recv',n)};
  window.stockSetCount=function(serial){const n=num('sd-count');if(n===null||n<0){toast('⚠️ Enter the count on the shelf (a whole number, 0 or more)');return}
    const m=med(serial);if(m&&n===m.qty){toast('The stock is already '+n+' — nothing to save');return}guarded(serial,'count',n)};
  // ---- editing details: collapsed, and Save appears only when something changed ----
  window.sdDirty=function(){const b=document.getElementById('sd-save-wrap');if(b)b.style.display='block'};
  // ---- the screen ----
  window.openStockDetail=async function(serial){
    const m=med(serial);if(!m)return;
    const box=document.getElementById('stock-mov-cnt'),lv=m.setup?'setup':(window.stockWordFor?(m.qty<0?'negative':m.qty<=0?'out':m.qty<=m.min?'low':'ok'):'ok');
    const COL={ok:'#16a34a',low:'#ea580c',out:'#dc2626',negative:'#dc2626',setup:'#7c3aed'},WORDS={ok:'OK',low:'Low',out:'Out of stock',negative:'Out — stock negative',setup:'Needs counting'};
    const c=COL[lv],types=medTypeList().all.concat(m.type&&medTypeList().all.indexOf(m.type)<0?[m.type]:[]);
    const ordLine=m.ordered?`<div id="sd-ordered" style="margin-top:4px;font-size:13px;color:#b45309;font-weight:600">📦 Ordered${m.orderedQty?' '+m.orderedQty:''} on ${esc(fmtDateSh(m.ordered))}</div>`:'';
    box.innerHTML=`<input type="hidden" id="sd-serial" value="${m.serial}">
      <h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:2px">${esc(m.name)}</h2>
      <div style="font-size:13px;color:var(--texts);margin-bottom:10px">${esc(m.type)} · serial ${m.serial}${m.retired?' · <b>Retired</b>':''}</div>
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:14px;background:var(--greyl);border-radius:var(--r);padding:12px"><div style="font-size:36px;font-weight:800;color:${c};line-height:1" id="sd-qty">${m.qty}</div><div style="flex:1"><div style="font-weight:700;color:${c}" id="sd-state">${WORDS[lv]}</div><div style="font-size:13px;color:var(--texts)">minimum ${m.min}</div>${ordLine}</div></div>
      ${m.setup?`<div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:var(--r);padding:12px;margin-bottom:14px"><div style="font-weight:700;margin-bottom:6px">New medicine — set it up</div><div style="display:flex;gap:8px;margin-bottom:8px"><div style="flex:1"><label class="fl">Real stock count</label><input class="fi" id="sd-su-qty" type="number" inputmode="numeric" min="0" value="${Math.max(0,m.qty)}"></div><div style="flex:1"><label class="fl">Minimum order level</label><input class="fi" id="sd-su-min" type="number" inputmode="numeric" min="0" value="${m.min}"></div></div><button class="btn bgrs bfl" onclick="stockFinishSetup(${m.serial})">Finish setup</button></div>`:''}
      ${m.retired?`<button class="btn bo bfl" style="margin-bottom:14px" onclick="stockRetire(${m.serial},0)">↩ Restore this medicine</button>`:`
      <div class="sl" style="margin-bottom:6px">Received a delivery</div>
      <div style="display:flex;gap:8px"><input class="fi" id="sd-recv" type="number" inputmode="numeric" min="1" placeholder="How many arrived?" style="flex:1;min-width:0" oninput="sdPreview('recv')"><button class="btn bgrs" style="min-width:96px;min-height:48px;font-weight:700" onclick="stockReceive(${m.serial})">Add</button></div>
      <div id="sd-recv-prev" style="font-size:13px;color:var(--texts);min-height:20px;margin:4px 0 10px"></div>
      <div class="sl" style="margin-bottom:6px">Stock-take <span style="font-weight:400;color:var(--texts)">(what is really on the shelf)</span></div>
      <div style="display:flex;gap:8px"><input class="fi" id="sd-count" type="number" inputmode="numeric" min="0" placeholder="Count on the shelf" style="flex:1;min-width:0" oninput="sdPreview('count')"><button class="btn bo" style="min-width:96px;min-height:48px;font-weight:700" onclick="stockSetCount(${m.serial})">Save count</button></div>
      <div id="sd-count-prev" style="font-size:13px;color:var(--texts);min-height:20px;margin:4px 0 10px"></div>
      <div class="sl" style="margin-bottom:6px">Ordering</div>
      ${m.ordered?`<button class="btn bo bfl" style="margin-bottom:14px" onclick="stockOrdered(${m.serial},'')">Clear the ordered mark</button>`:`<button class="btn bo bfl" style="margin-bottom:14px" onclick="stockOrdered(${m.serial},'1')">📦 I ordered this…</button>`}`}
      <details id="sd-details" style="border:1px solid var(--border);border-radius:12px;padding:0 12px;margin-bottom:14px"><summary style="cursor:pointer;padding:12px 0;font-weight:700;font-size:14px">✎ Edit details <span style="font-weight:400;color:var(--texts);font-size:12px">(name, type, short name, minimum)</span></summary>
        <div oninput="sdDirty()" onclick="sdDirty()" style="padding-bottom:12px"><label class="fl">Medicine name</label><input class="fi" id="sd-name" type="text" value="${esc(m.name)}" style="margin-bottom:8px">
        <label class="fl">Type</label><div class="tg" id="sd-type" style="margin-bottom:8px">${types.map(t=>`<button type="button" class="to${m.type===t?' on':''}" data-v="${esc(t)}" onclick="selTg(this)">${esc(t)}</button>`).join('')}</div><input class="fi" id="sd-type-new" type="text" maxlength="30" placeholder="…or type a new type (optional)" style="margin-bottom:8px">
        <label class="fl">Short name <span style="font-weight:400;color:var(--texts)">(optional — what you call it, searched like the name)</span></label><input class="fi" id="sd-alias" type="text" value="${esc(m.alias||'')}" style="margin-bottom:8px">
        <label class="fl">Minimum order level</label><input class="fi" id="sd-min" type="number" inputmode="numeric" min="0" value="${m.min}" style="margin-bottom:8px">
        <div id="sd-save-wrap" style="display:none"><button class="btn bgrs bfl" onclick="stockSaveDetails(${m.serial})">Save changes</button></div></div></details>
      <div class="sl" style="margin-bottom:6px">Recent changes</div><div id="sd-hist" style="font-size:13px;color:var(--texts)">Loading…</div>
      <button class="btn bo bfl" style="margin-top:14px" onclick="closeM('stock-mov')">Close</button>
      ${m.retired?'':`<div style="text-align:center;margin-top:18px"><a href="#" id="sd-retire" onclick="stockRetire(${m.serial},1);return false" style="color:#b91c1c;font-size:13px;text-decoration:underline">Retire this medicine…</a></div>`}`;
    document.getElementById('stock-mov').classList.add('on');
    const h=await stockHistory(m.serial),he=document.getElementById('sd-hist');
    if(he)he.innerHTML=h.length?h.map(r=>{const ch=Number(r[3]),bal=r[4];return `<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)"><span>${esc(String(r[0]).slice(0,17))} · ${esc(r[5])}${r[7]?' · '+esc(r[7]):''}${r[10]?' · '+esc(r[10]):''}</span><b style="color:${ch<0?'#dc2626':ch>0?'#16a34a':'inherit'};white-space:nowrap">${ch>0?'+':''}${ch||''}${ch?' ':''}→ ${esc(bal)}</b></div>`}).join(''):'No changes recorded yet';
  };
})();
