// 27-STOCK2.JS — Stock management, simplified: a compact list you can scan, plain states (OK / Low / Out), type filter, one "Stock health" checklist,
// a reorder list you can share, and deliveries that start from what you marked Ordered.
(function(){
  const esc=window.escH,toNum=v=>{const n=Number(v);return isFinite(n)?n:0};
  const box=()=>document.getElementById('stock-mov-cnt');
  const todayLong=()=>new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  // ---- plain words: OK / Low / Out (+ Needs counting) ----
  const lvl=m=>m.setup?'setup':m.qty<0?'negative':m.qty<=0?'out':m.qty<=m.min?'low':'ok';
  const WORD={ok:{t:'OK',c:'#16a34a'},low:{t:'Low',c:'#ea580c'},out:{t:'Out of stock',c:'#dc2626'},negative:{t:'Out — stock negative',c:'#dc2626'},setup:{t:'Needs counting',c:'#7c3aed'},retired:{t:'Retired',c:'#6b7280'}};
  window.stockWordFor=function(m,level){if(level==='negative')return WORD.negative.t;if(level==='setup')return WORD.setup.t;if(m.qty<=0)return WORD.out.t;if(level==='ok'||level==='approaching')return WORD.ok.t;return WORD.low.t};
  const suggestQty=m=>m.qty<0?2*m.min+Math.abs(m.qty):Math.max(1,2*m.min-m.qty);          // order enough to bring the stock back to twice its minimum
  window.stockSuggestQty=suggestQty;
  // ---- the list ----
  window.stockViewSet=function(v){S.stockView=v;renderStock()};
  window.stockTypeFilter=function(t){S.stockType=t;renderStock()};
  window.stockSort=function(v){S.stockSortBy=v;renderStock()};
  const _orig=window.renderStock;
  window.renderStock=function(){
    const list=document.getElementById('stock-list');if(!list)return;
    const types=document.getElementById('stock-types'),vb=document.getElementById('stock-viewbar');
    if(!S.stockReady||!S.stock.length){if(types)types.innerHTML='';if(vb)vb.innerHTML='';return _orig.apply(this,arguments)}
    const chips=document.getElementById('stock-chips'),sub=document.getElementById('stock-sub');
    const F={all:'all',low:'low',out:'out',setup:'setup',retired:'retired',approaching:'all',at:'low',below:'low'};S.stockF=F[S.stockF]||'all';
    const view=S.stockView||'compact',sortBy=S.stockSortBy||'urgency',tf=S.stockType||'All';
    const act=S.stock.filter(m=>!m.retired),retired=S.stock.filter(m=>m.retired);
    const cnt={all:act.length,low:0,out:0,setup:0,retired:retired.length};act.forEach(m=>{const l=lvl(m);if(l==='low')cnt.low++;else if(l==='out'||l==='negative')cnt.out++;if(m.setup)cnt.setup++});
    const chip=(k,t,n,col)=>`<button class="to${S.stockF===k?' on':''}" style="${col&&n?'color:'+col+';font-weight:700;':''}white-space:nowrap" onclick="stockFilter('${k}')">${t} ${n}</button>`;
    if(chips)chips.innerHTML=chip('all','All',cnt.all)+chip('low','Low',cnt.low,WORD.low.c)+chip('out','Out',cnt.out,WORD.out.c)+(cnt.setup?chip('setup','To count',cnt.setup,WORD.setup.c):'')+(cnt.retired?chip('retired','Retired',cnt.retired):'');
    const tl=medTypeList().present,tc={};act.forEach(m=>{const t=m.type||'Unspecified';tc[t]=(tc[t]||0)+1});
    if(types)types.innerHTML='';
    if(sub)sub.textContent=`${cnt.all} medicines`+(cnt.low+cnt.out?` · ${cnt.low+cnt.out} need attention`:'');
    if(vb)vb.innerHTML=`<div style="display:flex;gap:4px"><button class="to${view==='compact'?' on':''}" onclick="stockViewSet('compact')" style="min-height:40px;padding:0 10px" aria-label="Compact list">☰</button><button class="to${view==='cards'?' on':''}" onclick="stockViewSet('cards')" style="min-height:40px;padding:0 10px" aria-label="Cards">▦</button></div>${tl.length>1?`<select class="fi" style="flex:1;min-width:0;margin:0;min-height:40px;font-size:13px" onchange="stockTypeFilter(this.value)" aria-label="Type"><option value="All">All types</option>${tl.map(t=>`<option value="${esc(t)}"${tf===t?' selected':''}>${esc(t)} (${tc[t]})</option>`).join('')}</select>`:''}<select class="fi" style="flex:1;min-width:0;margin:0;min-height:40px;font-size:13px" onchange="stockSort(this.value)" aria-label="Sort"><option value="urgency"${sortBy==='urgency'?' selected':''}>Most urgent</option><option value="az"${sortBy==='az'?' selected':''}>A – Z</option><option value="type"${sortBy==='type'?' selected':''}>By type</option></select>`;
    const pool=S.stockF==='retired'?retired:act;
    let rows=pool.filter(m=>{const l=lvl(m);
      if(S.stockF==='low'&&l!=='low')return false;if(S.stockF==='out'&&l!=='out'&&l!=='negative')return false;if(S.stockF==='setup'&&!m.setup)return false;
      if(tf!=='All'&&(m.type||'Unspecified')!==tf)return false;return stockMatch(m,S.stockQ)});
    const rk=m=>{const l=lvl(m);return l==='negative'||l==='out'?0:l==='low'?1:l==='setup'?2:3};
    rows.sort(sortBy==='az'?(a,b)=>a.name.localeCompare(b.name):sortBy==='type'?(a,b)=>String(a.type).localeCompare(String(b.type))||a.name.localeCompare(b.name):(a,b)=>rk(a)-rk(b)||a.qty-b.qty||a.name.localeCompare(b.name));
    const nTypeless=act.filter(m=>(m.type||'Unspecified')==='Unspecified').length;
    const health=(cnt.setup||nTypeless)&&S.stockF!=='retired'?`<div id="stock-health-nudge" onclick="openStockHealth()" role="button" aria-label="Stock health" tabindex="0" style="grid-column:1/-1;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:10px 12px;margin-bottom:10px;cursor:pointer;font-size:13px"><b>🩺</b> ${[nTypeless?nTypeless+' without a type':'',cnt.setup?cnt.setup+' to count':''].filter(Boolean).join(' · ')} <span style="color:var(--blue);font-weight:700">→ Fix</span></div>`:'';
    const w=m=>S.stockF==='retired'?WORD.retired:WORD[lvl(m)];
    const rowHtml=m=>{const x=w(m);return view==='cards'
      ?`<div class="tc" role="button" tabindex="0" onclick="openStockDetail(${m.serial})" style="border-left:4px solid ${x.c};cursor:pointer"><div class="tc-top"><div style="min-width:0"><div class="tc-name">${esc(m.name)}</div><div class="tc-det">${esc(m.type)} · minimum ${m.min}${m.alias?' · '+esc(m.alias):''}${m.ordered?` · <b>ordered ${esc(fmtDateSh(m.ordered))}</b>`:''}</div></div><div style="text-align:right;flex-shrink:0"><div style="font-size:24px;font-weight:800;color:${x.c};line-height:1">${m.qty}</div><div style="font-size:11px;color:${x.c}">${x.t}</div></div></div></div>`
      :`<div class="stk-row" role="button" tabindex="0" onclick="openStockDetail(${m.serial})" style="border-left:4px solid ${x.c}"><div style="flex:1;min-width:0"><div class="stk-name">${esc(m.name)}</div><div class="stk-sub">${esc(m.type)} · min ${m.min}${m.ordered?' · 📦 ordered':''}</div></div><div class="stk-qty"><div class="stk-n" style="color:${x.c}">${m.qty}</div><div class="stk-st" style="color:${x.c}">${x.t}</div></div></div>`};
    list.innerHTML=health+(rows.length?rows.map(rowHtml).join(''):`<div class="empty" style="padding:24px;text-align:center;color:var(--texts);grid-column:1/-1">${S.stockQ?'No medicines match "'+esc(S.stockQ)+'".':'Nothing here.'}</div>`);
  };
  // ---- Stock health: count, give every medicine a type, set sensible minimums ----
  window.openStockHealth=async function(){
    const act=S.stock.filter(m=>!m.retired),setup=act.filter(m=>m.setup),typeless=act.filter(m=>(m.type||'Unspecified')==='Unspecified').sort((a,b)=>a.name.localeCompare(b.name));
    document.getElementById('stock-mov').classList.add('on');
    const tOpts=medTypeList().all.filter(t=>t!=='Unspecified');
    const tick=ok=>ok?'<span style="color:#16a34a;font-weight:800">✓</span>':'<span style="color:#ea580c;font-weight:800">○</span>';
    let h=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:4px">Stock health</h2><div style="font-size:13px;color:var(--texts);margin-bottom:12px">Three one-time jobs that make the reminders useful. Do them in any order.</div>`;
    h+=`<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px"><div style="font-weight:700">${tick(!setup.length)} 1. Count the stock</div>${setup.length?`<div style="font-size:13px;color:var(--texts);margin:4px 0 8px">${setup.length} medicine${setup.length!==1?'s have':' has'} no stock figure yet.</div><button class="btn bp bsm" onclick="openStockTask()">Count them</button>`:'<div style="font-size:13px;color:var(--texts)">Every medicine has been counted.</div>'}</div>`;
    h+=`<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px"><div style="font-weight:700">${tick(!typeless.length)} 2. Give every medicine a type</div>`;
    if(typeless.length){h+=`<div style="font-size:13px;color:var(--texts);margin:4px 0 8px">${typeless.length} medicine${typeless.length!==1?'s have':' has'} no type. Choose a type for each, or set them all at once. Leave a row on "—" to skip it.</div>
      <div style="display:flex;gap:8px;margin-bottom:8px"><select class="fi" id="sh-all" style="margin:0;flex:1"><option value="">Set all rows to…</option>${tOpts.map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select><button class="btn bo bsm" style="min-height:44px" onclick="shSetAll()">Apply</button></div>
      <div style="max-height:46vh;overflow-y:auto;border-top:1px solid var(--border)">${typeless.map(m=>`<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border)"><div style="flex:1;min-width:0;font-size:14px;font-weight:600">${esc(m.name)}</div><select class="fi" data-shty="${m.serial}" style="margin:0;width:130px;min-height:40px"><option value="">—</option>${tOpts.map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select></div>`).join('')}</div>
      <div id="sh-ty-err" class="alert al-r" style="display:none;margin-top:8px"></div><button class="btn bgrs bfl" style="margin-top:10px" id="sh-ty-save" onclick="shSaveTypes()">Save the types</button>`}
    else h+='<div style="font-size:13px;color:var(--texts);margin-top:4px">Every medicine has a type.</div>';
    h+=`</div><div id="sh-min" style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px"><div style="font-weight:700">3. Minimums that fit real use</div><div style="font-size:13px;color:var(--texts);margin-top:4px">Reading the stock record…</div></div><button class="btn bo bfl" onclick="closeM('stock-mov')">Close</button>`;
    box().innerHTML=h;
    // minimums: about two weeks of real use, from the StockLog
    let log=[];try{log=await stockLoadLog()}catch(e){}
    const el=document.getElementById('sh-min');if(!el)return;
    const now=Date.now(),first=log.length?Math.min(...log.map(e=>e.t)):now,days=Math.max(1,(now-first)/864e5),win=Math.min(28,days),since=now-28*864e5;
    if(days<10||!log.length){el.innerHTML=`<div style="font-weight:700">3. Minimums that fit real use</div><div style="font-size:13px;color:var(--texts);margin-top:4px">There are only ${Math.round(days)} days of stock history so far. Come back after about two weeks of use, and this will suggest a minimum for each medicine.</div>`;return}
    const used={};log.forEach(e=>{if(e.chg<0&&e.t>=since&&/dispense|used/i.test(e.reason))used[e.serial]=(used[e.serial]||0)-e.chg});
    const sug=act.map(m=>{const u=used[m.serial]||0,need=Math.max(1,Math.ceil(u*14/win));return{m,u,need}}).filter(x=>x.u>0&&x.need!==x.m.min).sort((a,b)=>b.u-a.u).slice(0,40);
    el.innerHTML=`<div style="font-weight:700">3. Minimums that fit real use</div>`+(sug.length?`<div style="font-size:13px;color:var(--texts);margin:4px 0 8px">Based on the last ${Math.round(win)} days: a minimum of about two weeks of use. Untick any you do not want, or change the number.</div><div style="max-height:40vh;overflow-y:auto;border-top:1px solid var(--border)">${sug.map(x=>`<label style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><input type="checkbox" checked data-shmc="${x.m.serial}" style="width:20px;height:20px"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(x.m.name)}</div><div style="font-size:12px;color:var(--texts)">${x.u} used · now min ${x.m.min}</div></div><input type="number" min="0" step="1" inputmode="numeric" data-shmn="${x.m.serial}" value="${x.need}" style="width:60px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px"></label>`).join('')}</div><div id="sh-min-err" class="alert al-r" style="display:none;margin-top:8px"></div><button class="btn bgrs bfl" style="margin-top:10px" id="sh-min-save" onclick="shSaveMins()">Apply the ticked minimums</button>`:'<div style="font-size:13px;color:var(--texts);margin-top:4px">✓ Your minimums already match real use.</div>');
  };
  window.shSetAll=function(){const v=document.getElementById('sh-all').value;if(!v)return;document.querySelectorAll('[data-shty]').forEach(s=>s.value=v)};
  window.shSaveTypes=async function(){
    const rows=[...document.querySelectorAll('[data-shty]')].filter(s=>s.value).map(s=>({serial:Number(s.dataset.shty),t:s.value}));const err=document.getElementById('sh-ty-err');err.style.display='none';
    if(!rows.length){err.textContent='Choose a type for at least one medicine.';err.style.display='block';return}
    const b=document.getElementById('sh-ty-save');b.disabled=true;b.textContent='Saving…';let ok=0,bad=0;
    for(const r of rows){const d=await stockAct('stock',{op:'edit',serial:r.serial,type:r.t},'Set type');if(d&&d.success){stockApply([d.balance]);ok++}else bad++}
    toast(bad?`✅ ${ok} saved · ⚠️ ${bad} could not be saved`:`✅ ${ok} type${ok!==1?'s':''} saved`);try{renderStock()}catch(e){}openStockHealth();
  };
  window.shSaveMins=async function(){
    const rows=[...document.querySelectorAll('[data-shmc]')].filter(c=>c.checked).map(c=>({serial:Number(c.dataset.shmc),v:(document.querySelector('[data-shmn="'+c.dataset.shmc+'"]')||{}).value}));const err=document.getElementById('sh-min-err');err.style.display='none';
    if(!rows.length){err.textContent='Tick at least one medicine.';err.style.display='block';return}
    for(const r of rows){const n=Number(r.v);if(r.v===''||!Number.isInteger(n)||n<0){err.textContent='Minimums must be whole numbers (0 or more).';err.style.display='block';return}}
    const b=document.getElementById('sh-min-save');b.disabled=true;b.textContent='Saving…';let ok=0,bad=0;
    for(const r of rows){const d=await stockAct('stock',{op:'edit',serial:r.serial,min:Number(r.v)},'Set minimum');if(d&&d.success){stockApply([d.balance]);ok++}else bad++}
    toast(bad?`✅ ${ok} saved · ⚠️ ${bad} could not be saved`:`✅ ${ok} minimum${ok!==1?'s':''} updated`);try{renderStock();renderBriefing();updateBadges()}catch(e){}openStockHealth();
  };
  // ---- share the reorder list (WhatsApp / copy) ----
  window.openShareReorder=function(){
    const r=stockReminders(),list=r.items.filter(x=>x.level==='at'||x.level==='below'||x.level==='negative').map(x=>x.m).sort((a,b)=>(a.qty-a.min)-(b.qty-b.min)||a.name.localeCompare(b.name));
    document.getElementById('stock-mov').classList.add('on');
    if(!list.length){box().innerHTML='<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:8px">Reorder list</h2><div style="font-size:14px;color:var(--texts);margin-bottom:12px">Nothing needs reordering right now.</div><button class="btn bo bfl" onclick="closeM(\'stock-mov\')">Close</button>';return}
    box().innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:4px">Reorder list (${list.length})</h2><div style="font-size:13px;color:var(--texts);margin-bottom:10px">Untick what you do not want to order, and change a quantity if needed. The suggested quantity brings the stock back to twice its minimum.</div>
      <div style="max-height:48vh;overflow-y:auto;border-top:1px solid var(--border)">${list.map(m=>`<label style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><input type="checkbox" checked data-soc="${m.serial}" style="width:20px;height:20px"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(m.name)}</div><div style="font-size:12px;color:var(--texts)">${esc(m.type)} · ${m.qty} left (min ${m.min})</div></div><input type="number" min="1" step="1" inputmode="numeric" data-soq="${m.serial}" value="${suggestQty(m)}" style="width:60px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px"></label>`).join('')}</div>
      <label style="display:flex;align-items:center;gap:8px;margin:10px 0;font-size:13px"><input type="checkbox" id="so-mark" checked style="width:20px;height:20px"> Also mark these as ordered</label>
      <div id="so-err" class="alert al-r" style="display:none;margin-bottom:8px"></div>
      <button class="btn bgrs bfl" onclick="shareReorder('wa')">📲 Share on WhatsApp</button><button class="btn bo bfl" style="margin-top:8px" onclick="shareReorder('copy')">📋 Copy the text</button><button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">Close</button>`;
  };
  window.reorderText=function(items){return 'Medicine order — Dr Zalak Clinic, '+todayLong()+'\n'+items.map((x,i)=>(i+1)+'. '+x.name+' — '+x.qty).join('\n')};
  window.shareReorder=async function(mode){
    const items=[...document.querySelectorAll('[data-soc]')].filter(c=>c.checked).map(c=>{const s=Number(c.dataset.soc),m=S.stock.find(x=>x.serial===s);return{m,name:m?m.name:'',qty:Number((document.querySelector('[data-soq="'+s+'"]')||{}).value)}});
    const err=document.getElementById('so-err');err.style.display='none';
    if(!items.length){err.textContent='Tick at least one medicine.';err.style.display='block';return}
    if(items.some(x=>!Number.isInteger(x.qty)||x.qty<1)){err.textContent='Quantities must be whole numbers of 1 or more.';err.style.display='block';return}
    const text=reorderText(items);
    if(mode==='wa')window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank');
    else{try{await navigator.clipboard.writeText(text);toast('📋 Copied: paste it anywhere')}catch(e){toast('⚠️ Could not copy — use Share on WhatsApp',4000)}}
    if(document.getElementById('so-mark').checked){for(const x of items){if(!x.m)continue;const d=await stockAct('stock',{op:'ordered',serial:x.m.serial,value:'1'},'Mark as ordered');if(d&&d.success)stockApply([d.balance])}toast('📦 '+items.length+' marked as ordered');try{renderStock();renderBriefing();updateBadges()}catch(e){}closeM('stock-mov')}
  };
  window.__lastShare=null;
  // ---- Receive delivery starts from what you marked Ordered ----
  const _ord=window.openReceiveDelivery;
  window.openReceiveDelivery=function(){
    _ord.apply(this,arguments);
    const ordered=S.stock.filter(m=>m.ordered&&!m.retired).sort((a,b)=>a.name.localeCompare(b.name));
    if(ordered.length&&S._rd){S._rd.lines=ordered.map(m=>({serial:m.serial,qty:suggestQty(m)}));S._rd.fromOrders=ordered.length;rdRender()}
  };
  const _rr=window.rdRender;
  window.rdRender=function(){
    _rr.apply(this,arguments);
    if(S._rd&&S._rd.fromOrders){const b=box();if(b)b.insertAdjacentHTML('afterbegin',`<div id="rd-orders-note" class="alert al-b" style="margin-bottom:10px">📦 Started from the <b>${S._rd.fromOrders}</b> medicine${S._rd.fromOrders!==1?'s':''} you marked as ordered. Change a quantity to what actually arrived, or remove what has not come yet.</div>`)}
  };
})();
