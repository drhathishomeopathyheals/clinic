// 26-STOCKDAY.JS — the day-wise record of stock, built from the StockLog: Stock by day, the month download (your Excel layout), the stock check,
// and the ONE list for medicines that still need their stock counted.
(function(){
  const esc=window.escH,num=v=>{const n=Number(v);return isFinite(n)?n:0};
  const dk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const nice=d=>{const x=new Date(d+'T12:00:00');return x.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'})};
  const addDays=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return dk(x)};
  const box=()=>document.getElementById('stock-mov-cnt');
  async function loadLog(){
    const v=await shRead(CFG.TABS.slog),out=[];
    (Array.isArray(v)?v:[]).forEach((r,i)=>{if(i===0||!r[0])return;let d;try{d=parseTs(String(r[0]))}catch(e){return}if(!d||isNaN(d.getTime()))return;
      out.push({t:d.getTime(),day:dk(d),serial:num(r[1]),name:String(r[2]||''),chg:num(r[3]),reason:String(r[5]||''),patient:String(r[7]||''),user:String(r[9]||''),note:String(r[10]||'')})});
    return out;
  }
  // the stock at the END of a day = today's stock minus everything that changed after that day (right even when a delivery was entered late)
  const closing=(m,log,day)=>m.qty-log.filter(e=>e.serial===m.serial&&e.day>day).reduce((a,e)=>a+e.chg,0);
  const IN=e=>e.chg>0,OUT=e=>e.chg<0;
  window.openStockDay=async function(day){
    S._sd=S._sd||{};day=day||S._sd.day||todayStr();if(day>todayStr())day=todayStr();S._sd.day=day;
    document.getElementById('stock-mov').classList.add('on');box().innerHTML='<div style="padding:30px;text-align:center;color:var(--texts)">Loading the stock record…</div>';
    let log;try{log=await loadLog()}catch(e){box().innerHTML='<div class="alert al-r">Could not read the stock record. Check the connection and try again.</div><button class="btn bo bfl" onclick="closeM(\'stock-mov\')">Close</button>';return}
    S._sd.log=log;
    const ev=log.filter(e=>e.day===day),by={};ev.forEach(e=>(by[e.serial]=by[e.serial]||[]).push(e));
    const given=ev.filter(e=>/dispense/i.test(e.reason)||/used/i.test(e.reason)).reduce((a,e)=>a+Math.abs(e.chg),0),recv=ev.filter(e=>IN(e)&&/receive|opening|newmed/i.test(e.reason)).reduce((a,e)=>a+e.chg,0);
    const rows=Object.keys(by).map(k=>{const m=S.stock.find(x=>x.serial===Number(k));const es=by[k],ins=es.filter(IN).reduce((a,e)=>a+e.chg,0),outs=es.filter(OUT).reduce((a,e)=>a+e.chg,0);
      const other=es.filter(e=>!/receive|dispense|used|opening|newmed/i.test(e.reason));
      return{name:m?m.name:es[0].name,ins,outs,close:m?closing(m,log,day):'',other}}).sort((a,b)=>a.name.localeCompare(b.name));
    box().innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:8px">Stock by day</h2>
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><button class="btn bo" onclick="openStockDay(addDays_(S._sd.day,-1))" aria-label="Previous day">‹</button><input class="fi" id="sd-day" type="date" max="${todayStr()}" value="${day}" style="flex:1;color-scheme:light" onchange="openStockDay(this.value)"><button class="btn bo" ${day>=todayStr()?'disabled':''} onclick="openStockDay(addDays_(S._sd.day,1))" aria-label="Next day">›</button></div>
      <div style="font-size:13px;color:var(--texts);margin-bottom:10px"><b>${esc(nice(day))}</b> · received <b>${recv}</b> · given out <b>${given}</b> · ${rows.length} medicine${rows.length!==1?'s':''} moved</div>
      ${rows.length?rows.map(r=>`<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(r.name)}</div>${r.other.length?`<div style="font-size:11px;color:var(--texts)">${esc(r.other.map(e=>e.reason+(e.note?': '+e.note:'')).join(' · '))}</div>`:''}</div><div style="font-size:13px;color:#16a34a;min-width:34px;text-align:right">${r.ins?'+'+r.ins:''}</div><div style="font-size:13px;color:#dc2626;min-width:34px;text-align:right">${r.outs?r.outs:''}</div><div style="font-size:15px;font-weight:800;min-width:40px;text-align:right">${r.close}</div></div>`).join(''):'<div class="empty" style="padding:22px;text-align:center;color:var(--texts)">Nothing moved on this day.</div>'}
      <div style="font-size:11px;color:var(--texts);margin:6px 0 10px">+ received · − given or removed · last figure = stock at the end of that day</div>
      <button class="btn bp bfl" onclick="stockDayCsv()">⬇ Download this month (Excel layout)</button>
      <button class="btn bo bfl" style="margin-top:8px" onclick="stockCheck()">✔ Check the stock against the record</button>
      <button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">Close</button>`;
  };
  window.addDays_=addDays;
  window.stockDayCsv=async function(){
    const day=(S._sd&&S._sd.day)||todayStr();let log=(S._sd&&S._sd.log)||await loadLog();
    const y=Number(day.slice(0,4)),mo=Number(day.slice(5,7)),n=new Date(y,mo,0).getDate(),days=[];for(let i=1;i<=n;i++)days.push(y+'-'+String(mo).padStart(2,'0')+'-'+String(i).padStart(2,'0'));
    const q=v=>'"'+String(v).replace(/"/g,'""')+'"',lines=[['Medicine'].concat(days.map(d=>d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4)))];
    S.stock.filter(m=>!m.retired).sort((a,b)=>a.serial-b.serial).forEach(m=>{
      lines.push([m.name].concat(days.map(d=>{if(d>todayStr())return '';const es=log.filter(e=>e.serial===m.serial&&e.day===d),ins=es.filter(IN).reduce((a,e)=>a+e.chg,0),outs=es.filter(OUT).reduce((a,e)=>a+e.chg,0);
        return closing(m,log,d)+(ins?' (+'+ins+')':'')+(outs?' ('+outs+')':'')})))});
    const csv='\ufeff'+lines.map(r=>r.map(q).join(',')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='Stock_'+MON[mo-1]+'-'+y+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
    toast('⬇ Downloaded '+a.download);
  };
  window.stockCheck=async function(){
    let log;try{log=await loadLog()}catch(e){toast('⚠️ Could not read the stock record');return}
    const bad=S.stock.filter(m=>!m.retired).map(m=>({m,sum:log.filter(e=>e.serial===m.serial).reduce((a,e)=>a+e.chg,0)})).filter(x=>x.sum!==x.m.qty);
    const body=bad.length?`<div style="font-size:13px;margin-bottom:8px"><b>${bad.length}</b> medicine${bad.length!==1?'s':''} where the stock does not match the record (usually: stock that was there before the record began):</div>`+bad.slice(0,40).map(x=>`<div style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px"><div style="flex:1">${esc(x.m.name)}</div><div>stock <b>${x.m.qty}</b></div><div>record <b>${x.sum}</b></div></div>`).join(''):`<div class="alert al-g" style="margin-bottom:10px">✓ All ${S.stock.filter(m=>!m.retired).length} medicines agree with the record.</div>`;
    box().innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:8px">Stock check</h2>${body}<button class="btn bo bfl" style="margin-top:12px" onclick="openStockDay()">‹ Back</button>`;
  };
  // ---- ONE list for every medicine that still needs its stock counted ----
  window.openSetupList=function(){
    const list=S.stock.filter(m=>m.setup&&!m.retired).sort((a,b)=>a.name.localeCompare(b.name));
    document.getElementById('stock-mov').classList.add('on');
    box().innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:4px">Count the stock (${list.length})</h2><div style="font-size:13px;color:var(--texts);margin-bottom:10px">Enter what is on the shelf for each medicine. Leave a medicine empty to do it later. The minimum is the number shown; change it if needed.</div>
      ${list.map(m=>`<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(m.name)}</div><div style="font-size:11px;color:var(--texts)">${esc(m.type)}</div></div><div style="text-align:center"><div style="font-size:10px;color:var(--texts)">Count</div><input type="number" inputmode="numeric" min="0" step="1" data-su="${m.serial}" style="width:64px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px"></div><div style="text-align:center"><div style="font-size:10px;color:var(--texts)">Min</div><input type="number" inputmode="numeric" min="0" step="1" data-sm="${m.serial}" value="${m.min}" style="width:54px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px"></div></div>`).join('')}
      <div id="su-err" class="alert al-r" style="display:none;margin-top:8px"></div>
      <button class="btn bgrs bfl" style="margin-top:12px" id="su-save" onclick="saveSetupList()">Save the counts</button><button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">Close</button>`;
  };
  window.saveSetupList=async function(){
    const rows=[...document.querySelectorAll('[data-su]')].map(i=>({serial:Number(i.dataset.su),v:i.value.trim(),min:(document.querySelector('[data-sm="'+i.dataset.su+'"]')||{}).value})).filter(r=>r.v!=='');
    const err=document.getElementById('su-err');err.style.display='none';
    if(!rows.length){err.textContent='Enter at least one count, or close this list to do it later.';err.style.display='block';return}
    for(const r of rows){const q=Number(r.v),mn=Number(r.min);if(!Number.isInteger(q)||q<0||!Number.isInteger(mn)||mn<0){const m=S.stock.find(x=>x.serial===r.serial);err.textContent='Counts and minimums must be whole numbers (0 or more): check '+(m?m.name:'a row')+'.';err.style.display='block';return}}
    const btn=document.getElementById('su-save');btn.disabled=true;btn.textContent='Saving…';let done=0,fail=0;
    for(const r of rows){const d=await stockAct('stock',{op:'edit',serial:r.serial,qty:Number(r.v),min:Number(r.min),done:'1'},'Set up medicine');if(d&&d.success){stockApply([d.balance]);done++}else fail++}
    toast(fail?`✅ ${done} saved · ⚠️ ${fail} could not be saved: try again`:`✅ ${done} medicine${done!==1?'s':''} counted`);
    renderBriefing();updateBadges();try{renderStock()}catch(e){}
    if(S.stock.some(m=>m.setup&&!m.retired))openSetupList();else closeM('stock-mov');
  };
  window.remDismissSetup=function(){
    const n=S.stock.filter(m=>m.setup&&!m.retired).length;
    stockConfirm({title:'⚠️ Dismiss this reminder?',body:'You are about to <b>dismiss</b> the reminder to count <b>'+n+' medicines</b>.<br>It will come back only if their stock gets worse.',keep:'Keep the reminder',yes:'Yes, dismiss',
      onYes:async()=>{for(const m of S.stock.filter(x=>x.setup&&!x.retired)){const d=await stockAct('stock',{op:'dismiss',serial:m.serial,level:'setup'},'Dismiss reminder');if(d&&d.success){stockApply([d.balance]);m.dismissed='setup'}}toast('Reminder dismissed');renderBriefing();updateBadges()}});
  };

  // =====================  ONE grouped stock task in the Briefing  =====================
  // The Briefing shows a single line ("N medicines need attention"); tapping it opens the individual items. Items clear BY THEMSELVES when the stock is
  // updated (a delivery, a count): nothing to tick "done". Each item can be marked ordered or discarded.
  const COLOR={ok:'#16a34a',approaching:'#d97706',at:'#ea580c',below:'#dc2626',negative:'#dc2626',setup:'#7c3aed'};
  const lvName={below:'Below minimum',at:'At minimum',negative:'Stock negative',setup:'Needs counting'};
  window.stockBadgeCount=function(){try{return courierPendingGroups().length+(stockReminders().items.length?1:0)}catch(e){return 0}};
  window.stockRemindersHtml=function(){
    const r=stockReminders();if(!r.items.length&&!r.ordered.length)return '';
    const c={setup:0,negative:0,below:0,at:0};r.items.forEach(x=>c[x.level]++);
    const parts=[];if(c.below+c.at)parts.push((c.below+c.at)+' to reorder');if(c.setup)parts.push(c.setup+' to count');if(c.negative)parts.push(c.negative+' negative');
    let h='';
    if(!r.items.length&&r.ordered.length)h+=`<div class="sl" style="margin-top:14px">💊 Medicines stock</div>`;
    if(r.items.length){const worst=c.negative||c.below?'#dc2626':c.at?'#ea580c':'#7c3aed';
      h+=`<div class="sl" style="margin-top:14px">💊 Medicines stock</div><div class="tc" id="mr-all" style="margin-bottom:10px;border-left:4px solid ${worst}"><div class="tc-top"><div style="min-width:0"><div class="tc-name">${r.items.length} medicine${r.items.length!==1?'s':''} need${r.items.length===1?'s':''} attention</div><div class="tc-det">${esc(parts.join(' · '))}</div><div class="tc-det">${esc(r.items.slice(0,3).map(x=>x.m.name).join(', '))}${r.items.length>3?' and '+(r.items.length-3)+' more':''}</div></div><div style="font-size:22px;font-weight:800;color:${worst}">${r.items.length}</div></div><div style="margin-top:8px"><button class="btn bp bfl" onclick="openStockTask()">Open the list</button></div></div>`}
    if(r.ordered.length)h+=`<div style="font-size:12px;color:var(--texts);margin:2px 0 10px">📦 ${r.ordered.length} ordered, waiting for delivery: ${esc(r.ordered.slice(0,3).map(({m})=>m.name).join(', '))}${r.ordered.length>3?'…':''}</div>`;
    return h;
  };
  window.openStockTask=function(){
    const r=stockReminders(),items=r.items;
    if(!items.length){try{closeM('stock-mov')}catch(e){}try{renderBriefing();updateBadges()}catch(e){}return}
    const by=l=>items.filter(x=>x.level===l).map(x=>x.m).sort((a,b)=>a.name.localeCompare(b.name));
    const setup=by('setup'),neg=by('negative');
    const reord=items.filter(x=>x.level==='below'||x.level==='at').map(x=>x.m).sort((a,b)=>(a.qty-a.min)-(b.qty-b.min)||a.name.localeCompare(b.name));   // most urgent first (below minimum, then at minimum)
    const row=(m,lv,ord)=>`<div style="padding:8px 0;border-bottom:1px solid var(--border)" data-mrow="${m.serial}"><div style="font-size:14px;font-weight:600;line-height:1.25">${esc(m.name)}</div><div style="font-size:12px;color:var(--texts);margin-bottom:6px">${esc(m.type)} · <span style="color:${COLOR[lv]};font-weight:600">${lvName[lv]}</span> · ${m.qty} left (min ${m.min})</div><div style="display:flex;gap:6px;flex-wrap:wrap">${ord?`<button class="btn bo bxs" style="min-height:36px" onclick="stOrdered(${m.serial})">📦 Ordered</button>`:''}<button class="btn bp bxs" style="min-height:36px" onclick="stUpdate(${m.serial})">Update stock</button><button class="btn bsl bxs" style="min-height:36px" onclick="stDiscard(${m.serial},'${lv}')">Discard</button></div></div>`;
    const atMin=reord.filter(m=>m.qty===m.min).length;
    let h=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:4px">Medicines stock (${items.length})</h2><div style="font-size:13px;color:var(--texts);margin-bottom:10px">Update the stock (Receive delivery or Set count) and an item leaves this list by itself, nothing to tick. <b>Discard</b> hides an item until its stock gets worse.</div>`;
    if(reord.length)h+=`<div class="sl" style="margin:10px 0 6px">To reorder (${reord.length})</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px"><button class="btn bo bsm" style="flex:1;min-width:150px;min-height:40px" onclick="stOrderedAll()">📦 Mark all ${reord.length} as ordered</button>${atMin?`<button class="btn bsl bsm" style="flex:1;min-width:150px;min-height:40px" onclick="stDiscardAll()">Discard the ${atMin} at minimum</button>`:''}</div>`+reord.map(m=>{const lv=m.qty<m.min?'below':'at';return row(m,lv,true)}).join('');
    if(neg.length)h+=`<div class="sl" style="margin:14px 0 2px">Stock negative: given without stock (${neg.length})</div>`+neg.map(m=>row(m,'negative',false)).join('');
    if(setup.length)h+=`<div class="sl" style="margin:14px 0 2px">To count (${setup.length})</div><div style="font-size:12px;color:var(--texts);margin-bottom:4px">Enter what is on the shelf. Leave a row empty to do it later.</div>`+setup.map(m=>`<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${esc(m.name)}</div><div style="font-size:11px;color:var(--texts)">${esc(m.type)}</div></div><div style="text-align:center"><div style="font-size:10px;color:var(--texts)">Count</div><input type="number" inputmode="numeric" min="0" step="1" data-su="${m.serial}" style="width:64px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px"></div><div style="text-align:center"><div style="font-size:10px;color:var(--texts)">Min</div><input type="number" inputmode="numeric" min="0" step="1" data-sm="${m.serial}" value="${m.min}" style="width:54px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px"></div><button class="btn bsl bxs" style="min-height:36px" onclick="stDiscard(${m.serial},'setup')">Discard</button></div>`).join('')+`<div id="su-err" class="alert al-r" style="display:none;margin-top:8px"></div><button class="btn bgrs bfl" style="margin-top:10px" id="su-save" onclick="saveSetupList()">Save the counts</button>`;
    h+=`<button class="btn bo bfl" style="margin-top:12px" onclick="closeM('stock-mov')">Close</button>`;
    document.getElementById('stock-mov').classList.add('on');box().innerHTML=h;
  };
  // bulk actions: ask once, then apply to every item in that group
  window.stOrderedAll=function(){
    const list=stockReminders().items.filter(x=>x.level==='below'||x.level==='at').map(x=>x.m);if(!list.length)return;
    stockConfirm({title:'📦 Mark all as ordered?',body:'You are about to mark <b>'+list.length+' medicines</b> as ordered. They stay hidden from the reminders until their stock arrives.',keep:'Cancel',yes:'Yes, mark all',
      onYes:async()=>{let n=0;for(const m of list){const d=await stockAct('stock',{op:'ordered',serial:m.serial,value:'1'},'Mark as ordered');if(d&&d.success){stockApply([d.balance]);n++}}toast('📦 '+n+' marked as ordered');afterAct()}});
  };
  window.stDiscardAll=function(){
    const list=stockReminders().items.filter(x=>x.level==='at').map(x=>x.m);if(!list.length)return;
    stockConfirm({title:'⚠️ Discard these reminders?',body:'You are about to <b>discard '+list.length+' reminders</b> for medicines that are exactly AT their minimum. They come back only if the stock gets worse.',keep:'Keep them',yes:'Yes, discard',
      onYes:async()=>{let n=0;for(const m of list){const d=await stockAct('stock',{op:'dismiss',serial:m.serial,level:'at'},'Dismiss reminder');if(d&&d.success){stockApply([d.balance]);const mm=S.stock.find(x=>x.serial===m.serial);if(mm)mm.dismissed='at';n++}}toast('Discarded '+n);afterAct()}});
  };
  const afterAct=()=>{try{renderBriefing();updateBadges()}catch(e){}try{renderStock()}catch(e){}openStockTask()};
  window.stOrdered=async function(serial){const d=await stockAct('stock',{op:'ordered',serial,value:'1'},'Mark as ordered');if(d&&d.success){stockApply([d.balance]);toast('📦 Marked as ordered')}afterAct()};
  window.stUpdate=function(serial){closeM('stock-mov');showStock(serial)};
  window.stDiscard=function(serial,level){const m=S.stock.find(x=>x.serial===Number(serial));
    stockConfirm({title:'⚠️ Discard this reminder?',body:'You are about to <b>discard</b> the reminder for <b>'+esc(m?m.name:'this medicine')+'</b>.<br>It comes back only if the stock gets worse.',keep:'Keep it',yes:'Yes, discard',
      onYes:async()=>{const d=await stockAct('stock',{op:'dismiss',serial,level},'Dismiss reminder');if(d&&d.success){stockApply([d.balance]);const mm=S.stock.find(x=>x.serial===Number(serial));if(mm)mm.dismissed=level}toast('Discarded');afterAct()}})};
  // saving counts: refuse bad input WITHOUT redrawing (what was typed stays); after a real save the (shorter) list is drawn again, or closes when empty
  window.saveSetupList=async function(){
    const rows=[...document.querySelectorAll('[data-su]')].map(i=>({serial:Number(i.dataset.su),v:i.value.trim(),min:(document.querySelector('[data-sm="'+i.dataset.su+'"]')||{}).value})).filter(r=>r.v!=='');
    const err=document.getElementById('su-err');err.style.display='none';
    if(!rows.length){err.textContent='Enter at least one count, or close this list to do it later.';err.style.display='block';return}
    for(const r of rows){const q=Number(r.v),mn=Number(r.min);if(!Number.isInteger(q)||q<0||!Number.isInteger(mn)||mn<0){const m=S.stock.find(x=>x.serial===r.serial);err.textContent='Counts and minimums must be whole numbers (0 or more): check '+(m?m.name:'a row')+'.';err.style.display='block';return}}
    const btn=document.getElementById('su-save');btn.disabled=true;btn.textContent='Saving…';let done=0,fail=0;
    for(const r of rows){const d=await stockAct('stock',{op:'edit',serial:r.serial,qty:Number(r.v),min:Number(r.min),done:'1'},'Set up medicine');if(d&&d.success){stockApply([d.balance]);done++}else fail++}
    toast(fail?`✅ ${done} saved · ⚠️ ${fail} could not be saved: try again`:`✅ ${done} medicine${done!==1?'s':''} counted`);
    try{renderBriefing();updateBadges()}catch(e){}try{renderStock()}catch(e){}openStockTask();
  };

  // =====================  End-of-day card: the automatic 10 pm WhatsApp summary  =====================
  const eodLine=d=>{
    if(!d||d.error)return {c:'#6b7280',t:'Automatic 10 pm summary: could not check its status right now.'};
    if(!d.configured)return {c:'#b45309',t:'⚠️ Automatic 10 pm WhatsApp summary is NOT set up yet'+(d.emailFallback?' (it will arrive by email only once scheduled).':'.')};
    if(!d.triggers)return {c:'#b45309',t:'⚠️ WhatsApp is set up, but the 10 pm schedule is not switched on (run installDailySummary once).'};
    const st=d.status;
    if(!st)return {c:'#15803d',t:'✅ Automatic 10 pm summary is ON ('+d.provider+'). Nothing has been sent yet.'};
    if(st.ok)return {c:'#15803d',t:'✅ Automatic 10 pm summary is ON. Last sent '+st.at+' on WhatsApp.'};
    return {c:'#b45309',t:'⚠️ The last summary ('+st.at+') could not go on WhatsApp: '+st.error+(st.emailed?' It was EMAILED to you instead.':'')};
  };
  window.eodAutoStatus=async function(){
    const el=document.getElementById('eod-auto-t');if(!el)return;
    let d=null;try{d=await _fx(_u({action:'summary',op:'status'}))}catch(e){}
    const l=eodLine(d);el.style.color=l.c;el.textContent=l.t;
  };
  window.eodSendNow=async function(){
    const btn=document.getElementById('eod-auto-btn');if(btn){btn.disabled=true;btn.textContent='Sending…'}
    let d=null;try{d=await _fx(_u({action:'summary',op:'sendnow'}),30000)}catch(e){}
    if(btn){btn.disabled=false;btn.textContent='📲 Send the summary to WhatsApp now'}
    if(d&&d.sent)toast('✅ Summary sent on WhatsApp');
    else if(d&&d.success)toast('⚠️ WhatsApp could not send it'+(d.emailed?' — it was emailed to you':'')+(d.error?': '+d.error:''),6000);
    else toast('⚠️ Could not reach the clinic sheet — try again',4000);
    eodAutoStatus();
  };
  window.eodAutoInit=function(){
    const root=document.getElementById('briefing-cnt');if(!root)return;const hdr=root.querySelector('.bsec-hdr.eod');if(!hdr)return;
    if(document.getElementById('eod-auto'))return;
    const card=hdr.nextElementSibling;if(!card)return;
    card.insertAdjacentHTML('afterend','<div class="tc" id="eod-auto" style="margin-top:8px"><div id="eod-auto-t" style="font-size:12px;color:#6b7280;margin-bottom:8px">Checking the automatic summary…</div><button class="btn bo bsm bfl" id="eod-auto-btn" onclick="eodSendNow()">📲 Send the summary to WhatsApp now</button></div>');
    eodAutoStatus();
  };
  const _rb=window.renderBriefing;
  // ---- the Briefing's sections always appear in the order the clinic works through its day ----
  const BR_ORDER=[[/Urgent/,10],[/Doctor review/,20],[/Calls to make/,30],[/Google review/,40],[/Tomorrow/,50],[/Courier/,60],[/Medicines stock/,70],[/Before closing/,80],[/End of day/,99]];
  const brPri=t=>{for(const [re,p] of BR_ORDER)if(re.test(t))return p;return 85};
  const isHdr=k=>k.classList&&(k.classList.contains('bsec-hdr')||(k.classList.contains('sl')&&/Courier pending|Medicines stock|Google review/.test(k.innerText||'')));
  window.briefingReorder=function(){
    const root=document.getElementById('briefing-cnt');if(!root)return;
    const groups=[];let cur={p:0,els:[]};groups.push(cur);
    [...root.children].forEach(k=>{if(isHdr(k)){cur={p:brPri(k.innerText||''),els:[k]};groups.push(cur)}else cur.els.push(k)});
    const sorted=groups.map((g,i)=>({g,i})).sort((a,b)=>a.g.p-b.g.p||a.i-b.i);
    if(sorted.every((x,i)=>x.i===i))return;                       // already in order
    sorted.forEach(x=>x.g.els.forEach(el=>root.appendChild(el)));
  };
  if(typeof _rb==='function')window.renderBriefing=function(){const r=_rb.apply(this,arguments);try{briefingReorder()}catch(e){}try{eodAutoInit()}catch(e){}return r};

  // ---- medicine TYPES come from your own list (never a fixed set) ----
  window.medTypeList=function(){
    const cnt={};(S.stock||[]).filter(x=>!x.retired).forEach(x=>{const t=x.type||'Unspecified';cnt[t]=(cnt[t]||0)+1});
    const present=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]||a.localeCompare(b));
    return{present:present,all:present.concat(['Tablets','Gel','Syrup','Drops','Dilution','Ointment','Oil','Unspecified'].filter(t=>present.indexOf(t)<0))};
  };
})();
