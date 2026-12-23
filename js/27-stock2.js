// 27-STOCK2.JS — Stock management, simplified: a compact list you can scan, plain states (OK / Low / Out), type filter, one "Stock health" checklist,
// a reorder list you can share, and deliveries that start from what you marked Ordered.
(function(){
  const esc=window.escH,toNum=v=>{const n=Number(v);return isFinite(n)?n:0};
  const box=()=>document.getElementById('stock-mov-cnt');
  const todayLong=()=>new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  // ---- plain words: OK / Low / Out (+ Needs counting) ----
  const lvl=m=>m.setup?'setup':m.qty<0?'negative':m.qty<=0?'out':m.qty<=m.min?'low':'ok';
  const WORD={ok:{t:'OK',c:'#276749'},low:{t:'Low',c:'#9A6212'},out:{t:'Out of stock',c:'#C0192A'},negative:{t:'Out — stock negative',c:'#C0192A'},setup:{t:'Needs counting',c:'#4259A8'},retired:{t:'Retired',c:'#5F6B88'}};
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
    const SOFTC={low:['#FFF4DC','#9A6212','#D69E2E'],out:['#FDECEE','#C0192A','#E8A3AB'],setup:['#E6EBF8','#243580','#A9B8E3']};const chip=(k,t,n,col)=>{const on=S.stockF===k;const sc=SOFTC[k==='setup'?'setup':k];return `<button class="to${on?' on':''}" style="${on?(sc?'background:'+sc[0]+' !important;color:'+sc[1]+' !important;border:1.5px solid '+sc[2]+' !important;':'')+'font-weight:700;':(col&&n?'color:'+col+';font-weight:700;':'')}white-space:nowrap" onclick="stockFilter('${k}')">${t} ${n}</button>`};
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
    const health=(cnt.setup||nTypeless)&&S.stockF!=='retired'?`<div id="stock-health-nudge" onclick="openStockHealth()" role="button" aria-label="Stock health" tabindex="0" style="grid-column:1/-1;background:#EEF1FA;border:1px solid #D5DCF1;border-radius:12px;padding:10px 12px;margin-bottom:10px;cursor:pointer;font-size:13px"><b>🩺</b> ${[nTypeless?nTypeless+' without a type':'',cnt.setup?cnt.setup+' to count':''].filter(Boolean).join(' · ')} <span style="color:var(--blue);font-weight:700">→ Fix</span></div>`:'';
    const w=m=>S.stockF==='retired'?WORD.retired:WORD[lvl(m)];
    const rowHtml=m=>{const x=w(m);return view==='cards'
      ?`<div class="tc" role="button" tabindex="0" onclick="openStockDetail(${m.serial})" style="border-left:4px solid ${x.c};cursor:pointer"><div class="tc-top"><div style="min-width:0"><div class="tc-name">${esc(m.name)}</div><div class="tc-det">${esc(m.type)} · minimum ${m.min}${m.alias?' · '+esc(m.alias):''}${m.ordered?` · <b>ordered${m.orderedQty?' '+m.orderedQty:''} ${esc(fmtDateSh(m.ordered))}</b>`:''}</div></div><div style="text-align:right;flex-shrink:0"><div style="font-size:24px;font-weight:800;color:${x.c};line-height:1">${m.qty}</div><div style="font-size:11px;color:${x.c}">${x.t}</div></div></div></div>`
      :`<div class="stk-row" role="button" tabindex="0" onclick="openStockDetail(${m.serial})" style="border-left:4px solid ${x.c}"><div style="flex:1;min-width:0"><div class="stk-name">${esc(m.name)}</div><div class="stk-sub">${esc(m.type)} · min ${m.min}${m.ordered?' · 📦 ordered'+(m.orderedQty?' '+m.orderedQty:''):''}</div></div><div class="stk-qty"><div class="stk-n" style="color:${x.c}">${m.qty}</div><div class="stk-st" style="color:${x.c}">${x.t}</div></div></div>`};
    list.innerHTML=health+(rows.length?rows.map(rowHtml).join(''):`<div class="empty" style="padding:24px;text-align:center;color:var(--texts);grid-column:1/-1">${S.stockQ?'No medicines match "'+esc(S.stockQ)+'".':'Nothing here.'}</div>`);
  };
  // ---- Stock health: count, give every medicine a type, set sensible minimums ----
  window.openStockHealth=async function(){
    const act=S.stock.filter(m=>!m.retired),setup=act.filter(m=>m.setup),typeless=act.filter(m=>(m.type||'Unspecified')==='Unspecified').sort((a,b)=>a.name.localeCompare(b.name));
    document.getElementById('stock-mov').classList.add('on');
    const tOpts=medTypeList().all.filter(t=>t!=='Unspecified');
    const tick=ok=>ok?'<span style="color:#2F855A;font-weight:800">✓</span>':'<span style="color:#9A6212;font-weight:800">○</span>';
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
    el.innerHTML=`<div style="font-weight:700">3. Minimums that fit real use</div>`+(sug.length?`<div style="font-size:13px;color:var(--texts);margin:4px 0 8px">Based on the last ${Math.round(win)} days: a minimum of about two weeks of use. Tick the ones you want to apply (nothing is ticked for you), and change a number if needed.</div><div style="display:flex;gap:14px;margin-bottom:6px;font-size:13px"><a href="#" onclick="document.querySelectorAll('[data-shmc]').forEach(c=>c.checked=true);return false" style="color:var(--blue);font-weight:700">Tick all</a><a href="#" onclick="document.querySelectorAll('[data-shmc]').forEach(c=>c.checked=false);return false" style="color:var(--blue);font-weight:700">Clear all</a></div><div style="max-height:40vh;overflow-y:auto;border-top:1px solid var(--border)">${sug.map(x=>`<label style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><input type="checkbox" data-shmc="${x.m.serial}" style="width:20px;height:20px"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(x.m.name)}</div><div style="font-size:12px;color:var(--texts)">${x.u} used · now min ${x.m.min}</div></div><input type="number" min="0" step="1" inputmode="numeric" data-shmn="${x.m.serial}" value="${x.need}" style="width:60px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px"></label>`).join('')}</div><div id="sh-min-err" class="alert al-r" style="display:none;margin-top:8px"></div><button class="btn bgrs bfl" style="margin-top:10px" id="sh-min-save" onclick="shSaveMins()">Apply the ticked minimums</button>`:'<div style="font-size:13px;color:var(--texts);margin-top:4px">✓ Your minimums already match real use.</div>');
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
  // ---- share the reorder list (WhatsApp / copy). SHARING NEVER CHANGES ANYTHING. Marking as ordered is its own, separate, confirmed step with an Undo. ----
  window.snackUndo=function(msg,fn){
    let el=document.getElementById('snack-undo');if(el)el.remove();
    el=document.createElement('div');el.id='snack-undo';el.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:90px;background:#1f2937;color:#fff;padding:12px 14px;border-radius:12px;z-index:9999;display:flex;gap:14px;align-items:center;font-size:14px;max-width:92vw;box-shadow:0 6px 20px rgba(0,0,0,.3)';
    el.innerHTML='<span></span><button style="background:none;border:none;color:#fbbf24;font-weight:800;font-size:14px;cursor:pointer;padding:6px">UNDO</button>';el.firstChild.textContent=msg;
    el.lastChild.onclick=async()=>{el.remove();await fn()};document.body.appendChild(el);setTimeout(()=>{if(el.parentNode)el.remove()},10000);
  };
  window.openShareReorder=function(){
    const act=S.stock.filter(m=>!m.retired);
    const sugg=m=>!m.setup&&m.qty<=m.min+1;                                   // approaching, low, out or negative
    const top=act.filter(sugg).sort((a,b)=>(a.qty-a.min)-(b.qty-b.min)||a.name.localeCompare(b.name));
    const rest=act.filter(m=>!sugg(m)).sort((a,b)=>a.name.localeCompare(b.name));
    S._so={q:''};
    const orderedN=S.stock.filter(m=>m.ordered&&!m.retired).length;
    document.getElementById('stock-mov').classList.add('on');
    const clearBar=orderedN?`<div id="so-clear" style="display:flex;align-items:center;gap:10px;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:13px"><div style="flex:1">📦 <b>${orderedN}</b> medicine${orderedN!==1?'s are':' is'} marked as ordered.</div><button class="btn bo bsm" style="min-height:40px" onclick="clearOrderedAll()">Clear them</button></div>`:'';
    const row=(m,chk)=>`<label data-sorow="${m.serial}" data-sotxt="${esc((m.name+' '+m.type+' '+(m.alias||'')).toLowerCase())}" style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><input type="checkbox" ${chk?'checked ':''}data-soc="${m.serial}" style="width:20px;height:20px" onchange="soCount()"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(m.name)}</div><div style="font-size:12px;color:var(--texts)">${esc(m.type)} · <span style="color:${(WORD[lvl(m)]||WORD.ok).c};font-weight:600">${m.qty<=m.min+1&&m.qty>m.min?'Approaching':stockWordFor(m,m.qty<0?'negative':m.qty<=m.min?'low':'ok')}</span> · ${m.qty} left (min ${m.min})${m.ordered?' · 📦 ordered'+(m.orderedQty?' '+m.orderedQty:''):''}</div></div><input type="number" min="1" step="1" inputmode="numeric" data-soq="${m.serial}" value="${suggestQty(m)}" style="width:60px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px"></label>`;
    box().innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:4px">Reorder Medicines</h2>${clearBar}<div style="font-size:13px;color:var(--texts);margin-bottom:8px">Tick what to order and set the quantity. <b>Nothing is ticked for you.</b> Medicines running low or out are at the top; every other medicine is below, so you can add any of them. <b>Sharing only prepares a message. Your stock does not change.</b></div>
      <input class="fi" id="so-search" type="search" placeholder="Search a medicine to add…" oninput="soFilter(this.value)" style="margin-bottom:8px">
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:6px;font-size:14px"><a href="#" onclick="soTick('all');return false" style="color:var(--blue);font-weight:700;padding:6px 0">Tick all</a><a href="#" onclick="soTick('none');return false" style="color:var(--blue);font-weight:700;padding:6px 0">Clear all</a><a href="#" onclick="soTick('low');return false" style="color:var(--blue);font-weight:700;padding:6px 0">Tick the low or out ones</a></div>
      <div id="so-sum" style="font-size:13px;font-weight:700;margin-bottom:6px"></div>
      <div id="so-list" style="max-height:46vh;overflow-y:auto;border-top:1px solid var(--border)">${top.length?`<div class="sl" data-sosec="top" style="margin:10px 0 2px">Running low or out (${top.length})</div>`+top.map(m=>row(m,false)).join(''):''}<div class="sl" data-sosec="rest" style="margin:14px 0 2px">All other medicines (${rest.length})</div>${rest.map(m=>row(m,false)).join('')}</div>
      <div id="so-err" class="alert al-r" style="display:none;margin:10px 0 0"></div>
      <button class="btn bgrs bfl" style="margin-top:12px" onclick="shareReorder('wa')">📲 Share on WhatsApp</button><button class="btn bo bfl" style="margin-top:8px" onclick="shareReorder('copy')">📋 Copy the text</button><button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">Close</button>`;
    soCount();
  };
  // Tick all / Clear all act on the rows you can SEE (so a search narrows them); "Tick the low or out ones" ticks the top section
  window.soTick=function(mode){
    document.querySelectorAll('[data-sorow]').forEach(r=>{if(r.style.display==='none')return;const c=r.querySelector('[data-soc]');if(!c)return;
      const inTop=(()=>{let p=r.previousElementSibling;while(p){if(p.dataset&&p.dataset.sosec)return p.dataset.sosec==='top';p=p.previousElementSibling}return false})();
      c.checked=mode==='all'?true:mode==='none'?false:inTop});
    soCount();
  };
  window.soCount=function(){const n=[...document.querySelectorAll('[data-soc]')].filter(c=>c.checked).length;const e=document.getElementById('so-sum');if(e)e.textContent=n+' selected to order'};
  window.soFilter=function(v){const q=String(v||'').toLowerCase().trim().split(/\s+/).filter(Boolean);document.querySelectorAll('[data-sorow]').forEach(r=>{const t=r.dataset.sotxt;r.style.display=q.every(x=>t.includes(x))?'flex':'none'})};
  window.reorderText=function(items){return 'Medicine order — Dr Zalak Clinic, '+todayLong()+'\n'+items.map((x,i)=>(i+1)+'. '+x.name+' — '+x.qty).join('\n')};
  const tickedItems=()=>[...document.querySelectorAll('[data-soc]')].filter(c=>c.checked).map(c=>{const s=Number(c.dataset.soc),m=S.stock.find(x=>x.serial===s);return{m,name:m?m.name:'',qty:Number((document.querySelector('[data-soq="'+s+'"]')||{}).value)}});
  window.shareReorder=async function(mode){
    const items=tickedItems(),err=document.getElementById('so-err');err.style.display='none';
    if(!items.length){err.textContent='Tick at least one medicine.';err.style.display='block';return}
    if(items.some(x=>!Number.isInteger(x.qty)||x.qty<1)){err.textContent='Quantities must be whole numbers of 1 or more.';err.style.display='block';return}
    const text=reorderText(items);
    if(mode==='wa')window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank');
    else{try{await navigator.clipboard.writeText(text);toast('📋 Copied')}catch(e){toast('⚠️ Could not copy — use Share on WhatsApp',4000)}}
    askMarkOrdered(items.filter(x=>x.m).map(x=>({m:x.m,qty:x.qty})));
  };
  // after sharing: ONE plain question. Yes marks them; No leaves everything as it was.
  window.askMarkOrdered=function(items){
    if(!items.length)return;
    stockConfirm({title:'Mark these as ordered?',positive:true,body:'You shared an order for <b>'+items.length+' medicine'+(items.length!==1?'s':'')+'</b>. Mark them as <b>ordered</b>, with the quantities you shared? They then disappear from the reminders until their delivery is received. Your stock numbers do not change.',keep:'No',yes:'Yes, mark as ordered',
      onYes:async()=>{const n=await setOrdered(items.map(x=>x.m),'1',x=>(items.find(i=>i.m.serial===x)||{}).qty);closeM('stock-mov');refreshAll();snackUndo('📦 '+n+' marked as ordered',async()=>{await setOrdered(items.map(x=>x.m),'');refreshAll();toast('Undone: '+n+' back in the reminders')})}});
  };
  const setOrdered=async(list,val,qtyOf)=>{let n=0;for(const m of list){const q=val&&qtyOf?qtyOf(m.serial):undefined;const d=await stockAct('stock',Object.assign({op:'ordered',serial:m.serial,value:val},q?{qty:q}:{}),val?'Mark as ordered':'Clear ordered');if(d&&d.success){stockApply([d.balance]);n++}}return n};
  const refreshAll=()=>{try{renderStock();renderBriefing();updateBadges()}catch(e){}};
  window.clearOrderedAll=function(){
    const list=S.stock.filter(m=>m.ordered&&!m.retired);if(!list.length)return;
    stockConfirm({title:'Clear the ordered marks?',body:'<b>'+list.length+' medicine'+(list.length!==1?'s':'')+'</b> will no longer be marked as ordered, and will show in the reminders again if they are low. Your stock numbers do not change.',keep:'Cancel',yes:'Yes, clear them',
      onYes:async()=>{const n=await setOrdered(list,'');refreshAll();toast('Cleared '+n+' ordered mark'+(n!==1?'s':''));openShareReorder()}});
  };
  window.__lastShare=null;
  // ---- Receive delivery starts from what you marked Ordered ----
  const _ord=window.openReceiveDelivery;
  window.openReceiveDelivery=function(){
    _ord.apply(this,arguments);
    const ordered=S.stock.filter(m=>m.ordered&&!m.retired).sort((a,b)=>a.name.localeCompare(b.name));
    if(ordered.length&&S._rd){S._rd.lines=ordered.map(m=>({serial:m.serial,qty:m.orderedQty||suggestQty(m)}));S._rd.fromOrders=ordered.length;rdRender()}
  };
  const _rr=window.rdRender;
  window.rdRender=function(){
    _rr.apply(this,arguments);
    if(S._rd&&S._rd.fromOrders){const b=box();if(b)b.insertAdjacentHTML('afterbegin',`<div id="rd-orders-note" class="alert al-b" style="margin-bottom:10px">📦 Started from the <b>${S._rd.fromOrders}</b> medicine${S._rd.fromOrders!==1?'s':''} you marked as ordered, with the quantity you ordered. Change a quantity to what actually arrived, or remove what has not come yet.</div>`)}
  };
})();
