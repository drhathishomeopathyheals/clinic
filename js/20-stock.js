// 20-STOCK.JS — the medicine list and live stock (Stock Management), stock reminders and courier-pending cards for the Briefing.
// Data: Medicines (list + stock), Dispensing (what each visit gave), StockLog (every change). All stock changes are made by the SCRIPT
// (atomic, and a repeated request does nothing twice): this file only asks, then shows what the script says.
(function(){
  const esc=window.escH||(s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])));
  const norm=s=>String(s||'').toLowerCase().replace(/[\s\u00a0]+/g,' ').trim();
  const num=v=>{const n=Number(v);return isFinite(n)?n:0};
  const jq=s=>String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
  S.stock=S.stock||[];S.disp=S.disp||[];S.stockReady=false;S.stockF='all';S.stockQ='';
  window.__stockNorm=norm;
  // ---------------- load (called by loadAll with the raw rows of the two tabs) ----------------
  const ordDate=v=>{const s=(typeof v==='string'?v.split('|')[0]:v);return(typeof normDate==='function'?normDate(s):_T(s))||''};
  const ordQty=v=>typeof v==='string'&&v.indexOf('|')>=0?(Number(v.split('|')[1])||0):0;       // the OrderedOn cell is "date" or "date|quantity"
  window.stockLoad=function(sv,dv,failed){
    if(failed)return;                                             // could not read: what is on screen stays
    const rows=Array.isArray(sv)?sv:[];
    S.stockReady=rows.length>0&&String(rows[0][0]||'').trim()==='Serial No';
    S.stock=[];
    rows.forEach((r,i)=>{if(i===0||(r[0]===''&&r[1]===''))return;
      S.stock.push({row:i+1,serial:num(r[0]),name:_T(r[1]),qty:num(r[2]),type:_T(r[3])||'Unspecified',min:num(r[4]),setup:_T(r[5])==='Yes',
        ordered:ordDate(r[6]),orderedQty:ordQty(r[6]),dismissed:_T(r[7]),retired:_T(r[9])==='Yes',alias:_T(r[10])})});
    S.disp=[];
    (Array.isArray(dv)?dv:[]).forEach((r,i)=>{if(i===0||!r[0])return;
      S.disp.push({visitId:_T(r[0]),ts:_T(r[1]),first:_T(r[2]),last:_T(r[3]),mobile:String(r[4]==null?'':r[4]).replace(/\D/g,''),serial:num(r[5]),name:_T(r[6]),type:_T(r[7]),
        qty:num(r[8]),before:num(r[9]),after:num(r[10]),courier:_T(r[11])==='Yes',cstatus:_T(r[12]),cdone:_T(r[13]),addr:_T(r[14]),user:_T(r[15])})});
  };
  // ---------------- states ----------------
  const stateOf=m=>m.qty<0?'negative':m.qty<m.min?'below':m.qty===m.min?'at':m.qty===m.min+1?'approaching':'ok';
  const RANK={at:1,below:2,negative:3,setup:4};
  const COLOR={ok:'#2F855A',approaching:'#9A6212',at:'#9A6212',below:'#C0192A',negative:'#C0192A',setup:'#4259A8'};
  const LABEL={ok:'OK',approaching:'OK',at:'Low',below:'Low',negative:'Out — stock negative',setup:'Needs counting'};
  window.stockStateOf=stateOf;
  const levelOf=m=>{if(m.retired)return '';if(m.setup)return 'setup';const s=stateOf(m);return(s==='negative'||s==='below'||s==='at')?s:''};
  window.stockReminders=function(){
    const items=[],ordered=[];
    S.stock.forEach(m=>{const lv=levelOf(m);if(!lv)return;
      if(m.dismissed&&(RANK[m.dismissed]||0)>=RANK[lv])return;                       // dismissed, and it has not got worse
      if(m.ordered&&(lv==='at'||lv==='below')){ordered.push({m,level:lv});return}
      items.push({m,level:lv})});
    items.sort((a,b)=>RANK[b.level]-RANK[a.level]||a.m.name.localeCompare(b.m.name));
    return{items,ordered};
  };
  window.courierPendingGroups=function(){
    const g={};S.disp.forEach(d=>{if(d.courier&&d.cstatus==='Pending'){const k=d.visitId;(g[k]=g[k]||{visitId:k,first:d.first,last:d.last,mobile:d.mobile,addr:d.addr,ts:d.ts,lines:[]}).lines.push(d)}});
    return Object.values(g).sort((a,b)=>parseTs(a.ts)-parseTs(b.ts));
  };
  window.stockBadgeCount=function(){try{const it=stockReminders().items,ns=it.filter(x=>x.level==='setup').length;return courierPendingGroups().length+it.length-(ns>=2?ns-1:0)}catch(e){return 0}};
  window.stockHomeSub=function(){try{const n=S.stock.filter(m=>levelOf(m)).length;return n?`<span style="color:#C0192A;font-weight:700">${n} need attention</span>`:'Medicines &amp; stock'}catch(e){return 'Medicines &amp; stock'}};
  // the medicines this person was given last time (structured), else the free text of an older visit
  window.lastMedsFor=function(p){
    if(!p)return null;const mob=String(p.mobile||'').replace(/\D/g,''),nk=pNameKey(p);
    const mine=S.disp.filter(d=>d.mobile===mob&&pNameKey({first:d.first,last:d.last})===nk);
    if(mine.length){const by={},last={};mine.forEach(d=>{(by[d.visitId]=by[d.visitId]||[]).push(d);last[d.visitId]=S.disp.indexOf(d)});
      // newest visit first; if two carry the same minute, the one written later (further down the sheet) wins
      const ids=Object.keys(by).sort((a,b)=>(parseTs(by[b][0].ts)-parseTs(by[a][0].ts))||(last[b]-last[a]));const v=by[ids[0]];
      return{visitId:ids[0],ts:v[0].ts,lines:v.map(d=>({serial:d.serial,name:d.name,type:d.type,qty:d.qty}))}}
    const vis=S.patients.filter(x=>String(x.mobile||'').replace(/\D/g,'')===mob&&pNameKey(x)===nk&&x.type!=='Inquiry'&&String(x.doctorNote||'').trim())
      .sort((a,b)=>parseTs(b.ts)-parseTs(a.ts))[0];
    return vis?{legacy:String(vis.doctorNote).trim(),ts:vis.ts}:null;
  };
  window.lastCourierAddr=function(p){
    const mob=String(p.mobile||'').replace(/\D/g,''),nk=pNameKey(p);
    const r=S.disp.filter(d=>d.mobile===mob&&pNameKey({first:d.first,last:d.last})===nk&&d.addr).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts))[0];
    return r?{addr:r.addr,ts:r.ts}:null;
  };
  // ---------------- asking the script (queued, and safely repeatable, if the connection drops) ----------------
  window.stockAct=async function(action,params,label){
    const p=Object.assign({},params);if(action==='stock'&&!p.opId)p.opId='op'+uid();
    let d=null;window.__pendingWrites++;window.__lastWriteAt=Date.now();
    try{d=await _fx(_u(Object.assign({action},p)))}catch(e){d=null}finally{window.__pendingWrites--;window.__lastWriteAt=Date.now()}
    if(d&&d.success)return d;
    if(d&&(d.error==='auth'||d.error==='locked'))return null;
    if(d&&d.error&&!/lock|timed out|too many/i.test(String(d.error)))return{error:String(d.error)};      // refused for a real reason: nothing to retry
    if(window.outboxAdd)outboxAdd({kind:'act',action,params:p,label:label||action});
    if(!window.__pinOpen)toast('⚠️ Not saved — it is kept in the "Not saved yet" list',4200);
    return null;
  };
  window.stockApply=function(bals){
    (bals||[]).forEach(b=>{let m=S.stock.find(x=>x.serial===b.serial);
      if(!m){m={row:0,serial:b.serial,name:b.name,qty:0,type:b.type||'Other',min:0,setup:false,ordered:'',dismissed:''};S.stock.push(m)}
      if(b.qty!==undefined)m.qty=b.qty;if(b.min!==undefined)m.min=b.min;if(b.setup!==undefined)m.setup=!!b.setup;if(b.type)m.type=b.type;if(b.name)m.name=b.name;
      if(b.ordered!==undefined){m.ordered=ordDate(b.ordered);m.orderedQty=ordQty(b.ordered)}if(b.dismissed!==undefined)m.dismissed=b.dismissed;if(b.retired!==undefined)m.retired=!!b.retired;if(b.alias!==undefined)m.alias=b.alias;
      if(m.qty>m.min&&b.dismissed===undefined&&b.after===undefined&&m.dismissed&&(RANK[m.dismissed]||0)>0&&stateOf(m)==='ok')m.dismissed='';});
  };
  // ---------------- a plain confirmation question (used for "Dismiss") ----------------
  window.stockConfirm=function(o){
    if(document.getElementById('stk-ask'))return;
    const ov=document.createElement('div');ov.id='stk-ask';ov.style.cssText='position:fixed;inset:0;z-index:9800;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Arial,sans-serif';
    const pos=!!o.positive;
    ov.innerHTML='<div role="dialog" aria-modal="true" style="background:#fff;border-radius:16px;width:100%;max-width:380px;padding:20px"><div style="font-size:18px;font-weight:700;margin-bottom:8px">'+esc(o.title)+'</div>'
      +'<div style="font-size:14px;color:#3B4768;margin-bottom:16px;line-height:1.45">'+o.body+'</div>'
      +(pos?'<button id="stk-yes" style="width:100%;background:var(--red);color:#fff;border:0;border-radius:12px;padding:13px;font-size:15px;font-weight:700">'+esc(o.yes||'Yes')+'</button><button id="stk-no" style="width:100%;margin-top:10px;background:#fff;color:#3B4768;border:1px solid #D3DAEA;border-radius:12px;padding:11px;font-size:14px;font-weight:600">'+esc(o.keep||'Cancel')+'</button>'
        :'<button id="stk-no" style="width:100%;background:var(--red);color:#fff;border:0;border-radius:12px;padding:13px;font-size:15px;font-weight:700">'+esc(o.keep||'Keep it')+'</button><button id="stk-yes" style="width:100%;margin-top:10px;background:#fff;color:#C0192A;border:1px solid #F5C2C7;border-radius:12px;padding:11px;font-size:14px;font-weight:600">'+esc(o.yes||'Yes')+'</button>')+'</div>';
    document.body.appendChild(ov);const close=()=>ov.remove();
    ov.querySelector('#stk-no').onclick=close;ov.addEventListener('click',e=>{if(e.target===ov)close()});
    ov.querySelector('#stk-yes').onclick=function(){
      const data=o.collect?o.collect(ov):undefined;
      if(o.validate){const msg=o.validate(data);if(msg){let e=ov.querySelector('#stk-err');if(!e){e=document.createElement('div');e.id='stk-err';e.style.cssText='color:#C0192A;font-size:13px;margin:-8px 0 12px';ov.querySelector('#stk-yes').before(e)}e.textContent=msg;return}}
      this.disabled=true;close();if(o.onYes)o.onYes(data)};
  };
  // ================= STOCK MANAGEMENT SCREEN =================
  window.showStock=function(focus){
    S.stockF='all';S.stockQ='';
    const q=document.getElementById('stock-q');if(q)q.value='';
    pushScr('scr-stock');
    if(focus){const m=S.stock.find(x=>x.serial===Number(focus));if(m){S.stockQ=m.name;if(q)q.value=m.name}}
    renderStock();
    if(focus&&S.stock.find(x=>x.serial===Number(focus)))setTimeout(()=>openStockDetail(Number(focus)),150);
  };
  window.stockFilter=function(f){S.stockF=f;renderStock()};
  window.stockSearch=function(v){S.stockQ=String(v||'');renderStock()};
  window.stockSetup=async function(){
    const d=await stockAct('setupmeds',{},'Create the stock tabs');
    if(d&&d.success){toast('✅ Stock tabs created — paste your medicine list into the Medicines tab');try{await loadAll()}catch(e){}renderStock()}
    else if(d&&d.error)toast('⚠️ '+d.error,4500);
  };
  window.renderStock=function(){
    const list=document.getElementById('stock-list'),chips=document.getElementById('stock-chips'),sub=document.getElementById('stock-sub');if(!list)return;
    if(!S.stockReady){
      if(chips)chips.innerHTML='';if(sub)sub.textContent='Not set up yet';
      list.innerHTML='<div class="empty" style="padding:24px;text-align:center;line-height:1.5">The medicine list is not set up in the sheet yet.<br><br><button class="btn bp" onclick="stockSetup()">Create the stock tabs</button><div style="font-size:12px;color:var(--texts);margin-top:10px">This adds three tabs: Medicines, Dispensing and StockLog. Then paste your medicine list into the Medicines tab.</div></div>';return}
    if(!S.stock.length){if(chips)chips.innerHTML='';if(sub)sub.textContent='0 medicines';list.innerHTML='<div class="empty" style="padding:24px;text-align:center;line-height:1.5">The medicine list is empty.<br>Paste your medicines into the <b>Medicines</b> tab of the sheet (Serial No, Medicine Name, Current Quantity, Type, Minimum Order Quantity), or use the <b>＋</b> button to add them one by one.</div>';return}
    const act=S.stock.filter(m=>!m.retired);const tools=document.getElementById('stock-tools');if(tools)tools.style.display='flex';
    const cnt={all:act.length,approaching:0,at:0,below:0,setup:0,retired:S.stock.length-act.length};
    act.forEach(m=>{const s=stateOf(m);if(s==='approaching')cnt.approaching++;else if(s==='at')cnt.at++;else if(s==='below'||s==='negative')cnt.below++;if(m.setup)cnt.setup++});
    const chip=(k,t,n,col)=>`<button class="to${S.stockF===k?' on':''}" style="${col&&n?'color:'+col+';font-weight:700;':''}white-space:nowrap" onclick="stockFilter('${k}')">${t} ${n}</button>`;
    if(chips)chips.innerHTML=chip('all','All',cnt.all)+chip('approaching','Approaching',cnt.approaching,COLOR.approaching)+chip('at','At minimum',cnt.at,COLOR.at)+chip('below','Below minimum',cnt.below,COLOR.below)+(cnt.setup?chip('setup','Needs setup',cnt.setup,COLOR.setup):'')+(cnt.retired?chip('retired','Retired',cnt.retired,'#5F6B88'):'');
    if(sub)sub.textContent=`${cnt.all} medicines`+(cnt.below+cnt.at?` · ${cnt.below+cnt.at} need attention`:'');
    const toks=norm(S.stockQ).split(' ').filter(Boolean);
    let rows=(S.stockF==='retired'?S.stock.filter(m=>m.retired):act).filter(m=>{const s=stateOf(m);
      if(S.stockF==='approaching'&&s!=='approaching')return false;if(S.stockF==='at'&&s!=='at')return false;
      if(S.stockF==='below'&&s!=='below'&&s!=='negative')return false;if(S.stockF==='setup'&&!m.setup)return false;
      return stockMatch(m,S.stockQ)});
    const rk=m=>{const s=stateOf(m);return m.setup?0:s==='negative'?1:s==='below'?2:s==='at'?3:s==='approaching'?4:5};
    rows.sort((a,b)=>rk(a)-rk(b)||a.name.localeCompare(b.name));
    list.innerHTML=rows.length?rows.map(m=>{const s=m.setup?'setup':stateOf(m),c=m.retired?'#5F6B88':COLOR[s];
      return `<div class="tc" onclick="openStockDetail(${m.serial})" style="margin-bottom:8px;cursor:pointer;border-left:4px solid ${c}"><div class="tc-top"><div style="min-width:0"><div class="tc-name">${esc(m.name)}</div>
        <div class="tc-det">${esc(m.type)} · minimum ${m.min}${m.alias?' · '+esc(m.alias):''}${m.ordered?` · <b>ordered ${esc(fmtDateSh(m.ordered))}</b>`:''}</div></div>
        <div style="text-align:right;flex-shrink:0"><div style="font-size:24px;font-weight:800;color:${c};line-height:1">${m.qty}</div><div style="font-size:11px;color:${c};margin-top:3px">${m.retired?'Retired':LABEL[s]}</div></div></div></div>`}).join('')
      :`<div class="empty" style="padding:24px;text-align:center">No medicines match${S.stockQ?` "${esc(S.stockQ)}"`:''}.</div>`;
  };
  async function stockHistory(serial){
    try{const v=await shRead(CFG.TABS.slog);const out=[];
      for(let i=v.length-1;i>=1&&out.length<12;i--){const r=v[i];if(Number(r[1])===serial)out.push(r)}
      return out}catch(e){return[]}
  }
  window.stockHistory=stockHistory;
  window.openStockDetail=async function(serial){
    const m=S.stock.find(x=>x.serial===Number(serial));if(!m)return;
    const s=m.setup?'setup':stateOf(m),c=COLOR[s];
    const box=document.getElementById('stock-mov-cnt');
    box.innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:2px">${esc(m.name)}</h2>
      <div style="font-size:13px;color:var(--texts);margin-bottom:10px">${esc(m.type)} · serial ${m.serial}</div>
      <div style="display:flex;gap:10px;align-items:center;margin-bottom:12px;background:var(--greyl);border-radius:var(--r);padding:12px">
        <div style="font-size:34px;font-weight:800;color:${c};line-height:1" id="sd-qty">${m.qty}</div>
        <div style="flex:1"><div style="font-weight:700;color:${c}" id="sd-state">${(window.stockWordFor?stockWordFor(m,s):LABEL[s])}</div><div style="font-size:13px;color:var(--texts)">minimum ${m.min}${m.ordered?` · ordered ${esc(fmtDateSh(m.ordered))}`:''}</div></div></div>
      ${m.setup?`<div style="background:#EEF1FA;border:1px solid #D5DCF1;border-radius:var(--r);padding:12px;margin-bottom:12px"><div style="font-weight:700;margin-bottom:6px">New medicine — set it up</div>
        <div style="display:flex;gap:8px;margin-bottom:8px"><div style="flex:1"><label class="fl">Real stock count</label><input class="fi" id="sd-su-qty" type="number" inputmode="numeric" min="0" value="${Math.max(0,m.qty)}"></div>
        <div style="flex:1"><label class="fl">Minimum order level</label><input class="fi" id="sd-su-min" type="number" inputmode="numeric" min="0" value="${m.min}"></div></div>
        <button class="btn bgrs bfl" onclick="stockFinishSetup(${m.serial})">Finish setup</button></div>`:''}
      <div class="sl" style="margin-bottom:6px">Add stock (delivery received)</div>
      <div style="display:flex;gap:8px;margin-bottom:12px"><input class="fi" id="sd-recv" type="number" inputmode="numeric" min="1" placeholder="How many?" style="flex:1"><button class="btn bgrs" onclick="stockReceive(${m.serial})">Add</button></div>
      <div class="sl" style="margin-bottom:6px">Set the real count (stock-take)</div>
      <div style="display:flex;gap:8px;margin-bottom:12px"><input class="fi" id="sd-count" type="number" inputmode="numeric" min="0" placeholder="Count on the shelf" style="flex:1"><button class="btn bo" onclick="stockSetCount(${m.serial})">Save count</button></div>
      <div class="sl" style="margin-bottom:6px">Details</div>
      <div style="margin-bottom:12px"><label class="fl">Medicine name</label><input class="fi" id="sd-name" type="text" value="${esc(m.name)}" style="margin-bottom:8px">
        <label class="fl">Type</label><div class="tg" id="sd-type" style="margin-bottom:8px">${medTypeList().all.concat(m.type&&medTypeList().all.indexOf(m.type)<0?[m.type]:[]).map(t=>`<button class="to${m.type===t?' on':''}" data-v="${esc(t)}" onclick="selTg(this)">${esc(t)}</button>`).join('')}</div><input class="fi" id="sd-type-new" type="text" maxlength="30" placeholder="…or type a new type (optional)" style="margin-bottom:8px">
        <label class="fl">Short name <span style="font-weight:400;color:var(--texts)">(optional — what you call it, searched like the name)</span></label><input class="fi" id="sd-alias" type="text" value="${esc(m.alias||'')}" style="margin-bottom:8px">
        <label class="fl">Minimum order level</label><input class="fi" id="sd-min" type="number" inputmode="numeric" min="0" value="${m.min}" style="margin-bottom:8px">
        <button class="btn bo bfl" onclick="stockSaveDetails(${m.serial})">Save details</button></div>
      <div style="display:flex;gap:8px;margin-bottom:12px">${m.ordered?`<button class="btn bo bfl" onclick="stockOrdered(${m.serial},'')">Clear "ordered"</button>`:`<button class="btn bo bfl" onclick="stockOrdered(${m.serial},'1')">📦 Mark as ordered</button>`}</div>
      <button class="btn bsl bfl" style="color:#C0192A;margin-bottom:12px" onclick="stockRetire(${m.serial},${m.retired?0:1})">${m.retired?'↩ Restore this medicine':'Retire this medicine (no longer stocked)'}</button>
      <div class="sl" style="margin-bottom:6px">Recent changes</div><div id="sd-hist" style="font-size:13px;color:var(--texts)">Loading…</div>
      <button class="btn bo bfl" style="margin-top:12px" onclick="closeM('stock-mov')">Close</button>`;
    document.getElementById('stock-mov').classList.add('on');
    const h=await stockHistory(m.serial),he=document.getElementById('sd-hist');
    if(he)he.innerHTML=h.length?h.map(r=>{const ch=Number(r[3]);return `<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid var(--border)"><span>${esc(String(r[0]).slice(0,17))} · ${esc(r[5])}${r[7]?' · '+esc(r[7]):''}</span><b style="color:${ch<0?'#C0192A':ch>0?'#2F855A':'inherit'}">${ch>0?'+':''}${ch} → ${r[4]}</b></div>`}).join(''):'No changes recorded yet.';
  };
  async function stockDo(serial,params,okMsg){
    const d=await stockAct('stock',Object.assign({serial},params),'Stock change');
    if(d&&d.success){if(d.balance)stockApply([d.balance]);toast(okMsg||'✅ Saved');renderStock();try{renderBriefing()}catch(e){}try{updateBadges()}catch(e){}
      if(document.getElementById('stock-mov').classList.contains('on'))openStockDetail(serial);return true}
    if(d&&d.error)toast('⚠️ '+d.error,4200);return false;
  }
  const wholeNum=(id,lo)=>{const v=document.getElementById(id)?.value;const n=Number(v);if(v===''||v==null||!isFinite(n)||Math.floor(n)!==n||n<lo){toast('⚠️ Enter a whole number'+(lo>0?' of '+lo+' or more':'')+'.');return null}return n};
  window.stockReceive=async function(serial){const q=wholeNum('sd-recv',1);if(q===null)return;await stockDo(serial,{op:'receive',qty:q},'✅ '+q+' added to stock')};
  window.stockSetCount=async function(serial){const q=wholeNum('sd-count',0);if(q===null)return;await stockDo(serial,{op:'edit',qty:q},'✅ Count saved')};
  window.stockFinishSetup=async function(serial){const q=wholeNum('sd-su-qty',0),m=wholeNum('sd-su-min',0);if(q===null||m===null)return;await stockDo(serial,{op:'edit',qty:q,min:m,done:'1'},'✅ Medicine set up')};
  window.stockOrdered=async function(serial,v){await stockDo(serial,{op:'ordered',value:v},v?'📦 Marked as ordered':'Cleared')};
  window.stockAddForm=function(){
    const box=document.getElementById('stock-mov-cnt');
    box.innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:10px">Add a medicine</h2>
      <label class="fl">Medicine name (with the potency)</label><input class="fi" id="sa-name" type="text" placeholder="e.g. HAIR Fall" style="margin-bottom:10px">
      <label class="fl">Type</label><div class="tg" id="sa-type" style="margin-bottom:6px">${medTypeList().all.map(t=>`<button class="to${t==='Unspecified'?' on':''}" data-v="${esc(t)}" onclick="selTg(this)">${esc(t)}</button>`).join('')}</div><input class="fi" id="sa-type-new" type="text" maxlength="30" placeholder="…or type a new type (optional)" style="margin-bottom:10px">
      <label class="fl">Short name <span style="font-weight:400;color:var(--texts)">(optional)</span></label><input class="fi" id="sa-alias" type="text" placeholder="e.g. what you call it" style="margin-bottom:10px">
      <div style="display:flex;gap:8px;margin-bottom:12px"><div style="flex:1"><label class="fl">Stock now *</label><input class="fi" id="sa-qty" type="number" inputmode="numeric" min="0" placeholder="count"></div><div style="flex:1"><label class="fl">Minimum order level *</label><input class="fi" id="sa-min" type="number" inputmode="numeric" min="0" placeholder="reorder at"></div></div>
      <button class="btn bgrs bfl" onclick="stockAddSave()">Add medicine</button><button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">Cancel</button>`;
    document.getElementById('stock-mov').classList.add('on');
  };
  window.stockAddSave=async function(){
    const name=(document.getElementById('sa-name').value||'').trim();if(!name){toast('⚠️ Type the medicine name');return}
    const q=wholeNum('sa-qty',0),m=wholeNum('sa-min',0);if(q===null||m===null)return;
    const type=((document.getElementById('sa-type-new')||{}).value||'').trim()||document.querySelector('#sa-type .to.on')?.dataset.v||'Unspecified';
    const alias=(document.getElementById('sa-alias')?.value||'').trim();const d=await stockAct('stock',{op:'add',name,type,qty:q,min:m,alias},'Add medicine');
    if(d&&d.success){stockApply([d.balance]);closeM('stock-mov');toast('✅ '+name+' added');renderStock();return}
    if(d&&d.error==='exists'){closeM('stock-mov');toast('That medicine is already in the list');showStockFocus(d.serial);return}
    if(d&&d.error)toast('⚠️ '+d.error,4200);
  };
  window.showStockFocus=function(serial){S.stockF='all';S.stockQ='';const m=S.stock.find(x=>x.serial===Number(serial));if(m){S.stockQ=m.name;const q=document.getElementById('stock-q');if(q)q.value=m.name}renderStock()};

  window.stockSaveDetails=async function(serial){
    const name=(document.getElementById('sd-name').value||'').trim();if(!name){toast('⚠️ The medicine needs a name');return}
    const mn=wholeNum('sd-min',0);if(mn===null)return;
    const type=((document.getElementById('sd-type-new')||{}).value||'').trim()||document.querySelector('#sd-type .to.on')?.dataset.v||'Unspecified',alias=(document.getElementById('sd-alias').value||'').trim();
    const d=await stockAct('stock',{op:'edit',serial,name,type,alias,min:mn},'Edit medicine');
    if(d&&d.success){if(d.balance)stockApply([d.balance]);toast('✅ Details saved');renderStock();try{renderBriefing()}catch(e){}try{updateBadges()}catch(e){}openStockDetail(serial);return}
    if(d&&d.error==='exists'){toast('⚠️ Another medicine already has that name');return}
    if(d&&d.error)toast('⚠️ '+d.error,4200);
  };
  window.stockRetire=function(serial,on){
    const m=S.stock.find(x=>x.serial===Number(serial));if(!m)return;
    if(!on){stockDo(serial,{op:'retire',value:''},'↩ Restored');return}
    stockConfirm({title:'Retire this medicine?',body:'<b>'+esc(m.name)+'</b> will disappear from the lists, the picker and the reminders. Its history is kept, and you can restore it any time.',keep:'Keep it',yes:'Yes, retire it',onYes:()=>stockDo(serial,{op:'retire',value:'1'},'Retired')});
  };
  // ---- receive a whole delivery: several medicines, each with its quantity, in one step ----
  window.openReceiveDelivery=function(){S._rd={lines:[],q:''};rdRender();document.getElementById('stock-mov').classList.add('on')};
  window.rdRender=function(){
    const rd=S._rd;if(!rd)return;const box=document.getElementById('stock-mov-cnt');
    box.innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:4px">Receive delivery</h2><div style="font-size:13px;color:var(--texts);margin-bottom:10px">Add each medicine that arrived, with how many.</div>
      ${rd.lines.length?rd.lines.map((l,i)=>{const m=S.stock.find(x=>x.serial===l.serial)||{name:'?',qty:0};return `<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px">${esc(m.name)}</div><div style="font-size:12px;color:var(--texts)">stock ${m.qty} → <b id="rd-new-${i}">${m.qty+l.qty}</b></div></div>
        <input type="number" inputmode="numeric" min="1" value="${l.qty}" data-rdi="${i}" style="width:70px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px" oninput="rdQty(${i},this.value,true)" onchange="rdQty(${i},this.value)"><button class="btn bsl" style="padding:4px 9px;min-height:34px" onclick="rdRemove(${i})" aria-label="remove">✕</button></div>`}).join(''):'<div style="font-size:13px;color:var(--texts);padding:6px 0 8px">Nothing added yet.</div>'}
      <button class="btn bo bfl" style="margin-top:10px" onclick="rdBrowse()">📋 Browse medicines</button>
      <input class="fi" id="rd-q" type="search" autocomplete="off" autocapitalize="none" placeholder="…or type to search" oninput="rdSearch(this.value)" value="${esc(rd.q||'')}" style="margin-top:8px"><div id="rd-res"></div>
      <div style="margin:12px 0 4px;font-size:13px;font-weight:600">Received on</div><input class="fi" id="rd-on" type="date" max="${todayStr()}" value="${esc(rd.on||todayStr())}" style="color-scheme:light" onchange="S._rd.on=this.value">
      <input class="fi" id="rd-note" type="text" placeholder="Note (optional), e.g. supplier / bill number" style="margin:12px 0 10px" value="${esc(rd.note||'')}" oninput="S._rd.note=this.value">
      <button class="btn bgrs bfl" onclick="rdSave()">Save delivery${rd.lines.length?' ('+rd.lines.length+' medicine'+(rd.lines.length>1?'s':'')+')':''}</button><button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">Cancel</button>`;
    if(rd.q)rdSearch(rd.q);
  };
  window.rdSearch=function(v){const rd=S._rd;rd.q=String(v||'');const out=document.getElementById('rd-res');if(!out)return;if(!norm(v)){out.innerHTML='';return}
    out.innerHTML=S.stock.filter(m=>!m.retired&&stockMatch(m,v)).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,8).map(m=>`<div class="pt-sr-row" onclick="rdAdd(${m.serial})"><div class="pt-sr-name">${esc(m.name)}</div><div class="pt-sr-det">${esc(m.type)} · stock ${m.qty}</div></div>`).join('')||'<div style="padding:8px;font-size:13px;color:var(--texts)">No medicine matches.</div>'};
  window.rdAdd=function(serial){const rd=S._rd;const l=rd.lines.find(x=>x.serial===Number(serial));if(l)l.qty+=1;else rd.lines.push({serial:Number(serial),qty:1});rd.q='';rdRender()};
  // a quantity is changed IN PLACE (no redraw): redrawing replaced the Save button under the finger, so the first tap on Save was lost
  window.rdQty=function(i,v,live){const l=S._rd.lines[i];if(!l)return;let n=Math.floor(Number(v));if(!isFinite(n)||n<1){if(live)return;n=1}if(n>1000000)n=1000000;l.qty=n;
    const sp=document.getElementById('rd-new-'+i),m=S.stock.find(x=>x.serial===l.serial);if(sp&&m)sp.textContent=m.qty+n;
    if(!live){const inp=document.querySelector(`#stock-mov-cnt input[data-rdi="${i}"]`);if(inp)inp.value=n}};
  window.rdRemove=function(i){S._rd.lines.splice(i,1);rdRender()};
  window.rdBrowse=function(){openMedPicker({title:'Delivery received',getQty:s=>(S._rd.lines.find(l=>l.serial===s)||{qty:0}).qty,setQty:(s,n)=>{const rd=S._rd,i=rd.lines.findIndex(l=>l.serial===s);if(n<=0){if(i>=0)rd.lines.splice(i,1)}else if(i>=0)rd.lines[i].qty=n;else rd.lines.push({serial:s,qty:n})},allowNew:false,onClose:rdRender})};
  window.rdSave=async function(){
    const rd=S._rd;if(!rd||!rd.lines.length){toast('⚠️ Add at least one medicine');return}
    document.querySelectorAll('#stock-mov-cnt input[data-rdi]').forEach(inp=>rdQty(Number(inp.dataset.rdi),inp.value));       // whatever is typed in the boxes right now counts
    if(rd.on&&rd.on>todayStr()){toast('⚠️ The delivery date cannot be in the future');return}
    const lines=rd.lines.map(l=>({serial:l.serial,qty:l.qty}));
    const d=await stockAct('stock',{op:'receivebatch',lines:JSON.stringify(lines),note:rd.note||'',on:(rd.on&&rd.on<todayStr())?rd.on:''},'Delivery received');
    if(d&&d.success){stockApply(d.balances||[]);closeM('stock-mov');toast('✅ Delivery received — '+lines.length+' medicine'+(lines.length>1?'s':''));S._rd=null;renderStock();try{renderBriefing()}catch(e){}try{updateBadges()}catch(e){}return}
    if(d&&d.error){toast('⚠️ '+d.error,4500);return}
    lines.forEach(l=>{const m=S.stock.find(x=>x.serial===l.serial);if(m)m.qty+=l.qty});closeM('stock-mov');S._rd=null;renderStock();     // not reachable: kept in the "Not saved yet" list (the script ignores a repeat)
  };


  // ================= ANALYTICS / PATIENTS HELPERS =================
  const isCourierVisit=id=>S.disp.some(d=>d.visitId===id&&d.courier&&d.cstatus!=='Dismissed');     // a dismissed courier was never couriered
  window.courierVisitCount=vis=>(vis||[]).filter(v=>isCourierVisit(v.id)).length;
  window.medStats=function(pts){
    const ids=new Set((pts||[]).map(p=>p.id)),units={},seenV=new Set();let u=0,cv=0,cRev=0,cPend=0,cDone=0,mv=0;
    (pts||[]).forEach(p=>{const rows=S.disp.filter(d=>d.visitId===p.id);if(!rows.length)return;mv++;rows.forEach(d=>{u+=d.qty;units[d.name]=(units[d.name]||0)+d.qty});
      const cr=rows.filter(d=>d.courier&&d.cstatus!=='Dismissed');if(cr.length){cv++;cRev+=parseInt(p.amount)||0;if(cr.some(d=>d.cstatus==='Pending'))cPend++;else cDone++}});
    return{visits:mv,units:u,courierVisits:cv,courierRev:cRev,pending:cPend,done:cDone,top:Object.entries(units).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5)};
  };
  window.dispLine=function(visitId,courierOnly){
    const rows=S.disp.filter(d=>d.visitId===visitId&&(!courierOnly||d.courier));if(!rows.length)return '';
    const c=rows.find(d=>d.courier);const st=c?(c.cstatus==='Pending'?'📦 courier pending':c.cstatus==='Completed'?'📦 courier completed':c.cstatus==='Dismissed'?'📦 courier dismissed':''):'';
    return `<div class="qc-note">💊 ${rows.map(d=>esc(d.name)+' ×'+d.qty).join(', ')}${st?' · '+st:''}</div>`;
  };

  // ================= BRIEFING SECTIONS =================
  const money=n=>n;
  window.courierPendingHtml=function(){
    const g=courierPendingGroups();if(!g.length)return '';
    let h=`<div class="sl" style="margin-top:14px">📦 Courier pending (${g.length})</div>`;
    g.forEach(c=>{const nm=esc((c.first+' '+c.last).trim());
      h+=`<div class="tc" id="cp-${esc(c.visitId)}" style="margin-bottom:10px;border-left:4px solid #4259A8"><div class="tc-top"><div style="min-width:0"><div class="tc-name">${nm}</div>
        <div class="tc-det">${c.mobile?`<a href="tel:${esc(c.mobile)}" style="color:inherit">📞 ${esc(c.mobile)}</a> · `:''}given ${esc(String(c.ts).slice(0,11))}</div></div><span class="badge b-blue">COURIER</span></div>
        <div style="margin:8px 0;font-size:13px"><b>Medicines to courier:</b><br>${c.lines.map(l=>`• ${esc(l.name)} <span style="color:var(--texts)">(${esc(l.type)})</span> × <b>${l.qty}</b>`).join('<br>')}</div>
        <div style="margin:8px 0;font-size:13px"><b>Address:</b> ${c.addr?esc(c.addr):'<span style="color:#C0192A">no address recorded</span>'}</div>
        <div style="display:flex;gap:8px"><button class="btn bgrs" style="flex:1" onclick="cpDone('${jq(c.visitId)}')">📦 Courier completed</button><button class="btn bo" onclick="cpDismiss('${jq(c.visitId)}')">Dismiss</button></div></div>`});
    return h;
  };
  async function cpSet(visitId,status){
    const d=await stockAct('courier',{visitId,status},'Courier '+status.toLowerCase());
    S.disp.forEach(x=>{if(x.visitId===visitId&&x.courier&&x.cstatus==='Pending'){x.cstatus=status}});     // shown at once; the sheet is updated by the script (or kept in the "not saved" list)
    try{const v=S.patients.find(x=>x.id===visitId);if(v)syncPatientRow(v)}catch(e){}                        // the Patients tab Couriers count follows (a dismissed courier is not a courier)
    renderBriefing();updateBadges();
    return d;
  }
  window.cpDone=async function(visitId){await cpSet(visitId,'Completed');toast('📦 Courier marked completed')};
  window.cpDismiss=function(visitId){
    const g=courierPendingGroups().find(x=>x.visitId===visitId);
    stockConfirm({title:'⚠️ Dismiss this courier task?',body:'You are about to <b>dismiss</b> the courier task'+(g?' for <b>'+esc((g.first+' '+g.last).trim())+'</b>':'')+'.<br>The medicines will <b>not</b> be marked as couriered, and the card will disappear from Briefing.',keep:'Keep the task',yes:'Yes, dismiss it',onYes:async()=>{await cpSet(visitId,'Dismissed');toast('Courier task dismissed')}});
  };
  window.stockRemindersHtml=function(){
    const r=stockReminders();if(!r.items.length&&!r.ordered.length)return '';
    const _setup=r.items.filter(x=>x.level==='setup'),_group=_setup.length>=2;
    let h=`<div class="sl" style="margin-top:14px">💊 Medicines stock reminders (${r.items.length-(_group?_setup.length-1:0)})</div>`;
    if(_group)h+=`<div class="tc" id="mr-setup" style="margin-bottom:10px;border-left:4px solid ${COLOR.setup}"><div class="tc-top"><div style="min-width:0"><div class="tc-name">${_setup.length} medicines need their stock counted</div><div class="tc-det">${esc(_setup.slice(0,3).map(x=>x.m.name).join(', '))}${_setup.length>3?' and '+(_setup.length-3)+' more':''}</div></div><div style="font-size:22px;font-weight:800;color:${COLOR.setup}">${_setup.length}</div></div><div style="margin:8px 0;font-size:13px;color:${COLOR.setup}">Count what is on the shelf and enter it: one list, all in one go.</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn bp" style="flex:1;min-width:120px" onclick="openSetupList()">Count them now</button><button class="btn bsl" onclick="remDismissSetup()">Dismiss</button></div></div>`;
    const why=(m,lv)=>lv==='setup'?`<b>New medicine</b> — set the real stock count and minimum order level${m.qty<0?` (stock shows ${m.qty}: it was given without stock)`:''}.`
      :lv==='negative'?`<b>Given without stock</b> — the stock shows <b>${m.qty}</b>. Update the real count.`
      :lv==='below'?`<b>Below minimum</b> — ${m.qty} left (minimum ${m.min}). Reorder.`:`<b>At minimum</b> — ${m.qty} left (minimum ${m.min}). Reorder now.`;
    (_group?r.items.filter(x=>x.level!=='setup'):r.items).forEach(({m,level})=>{const c=COLOR[level];
      h+=`<div class="tc" id="mr-${m.serial}" style="margin-bottom:10px;border-left:4px solid ${c}"><div class="tc-top"><div style="min-width:0"><div class="tc-name">${esc(m.name)}</div><div class="tc-det">${esc(m.type)}</div></div>
        <div style="text-align:right"><div style="font-size:22px;font-weight:800;color:${c};line-height:1">${m.qty}</div><div style="font-size:11px;color:var(--texts)">min ${m.min}</div></div></div>
        <div style="margin:8px 0;font-size:13px;color:${c}">${why(m,level)}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn bp" style="flex:1;min-width:120px" onclick="remUpdate(${m.serial})">Update stock</button>${(level==='at'||level==='below')?`<button class="btn bo" onclick="remOrdered(${m.serial})">📦 Ordered</button>`:''}<button class="btn bsl" onclick="remDismiss(${m.serial},'${level}')">Dismiss</button></div></div>`});
    if(r.ordered.length)h+=`<div style="font-size:12px;color:var(--texts);margin:2px 0 10px">${r.ordered.map(({m})=>`📦 ${esc(m.name)} — ordered ${esc(fmtDateSh(m.ordered))} (${m.qty} left)`).join('<br>')}</div>`;
    return h;
  };
  window.remUpdate=function(serial){showStock(serial)};
  window.remOrdered=async function(serial){const d=await stockAct('stock',{op:'ordered',serial,value:'1'},'Mark as ordered');if(d&&d.success){stockApply([d.balance]);toast('📦 Marked as ordered')}renderBriefing();updateBadges()};
  window.remDismiss=function(serial,level){
    const m=S.stock.find(x=>x.serial===Number(serial));
    stockConfirm({title:'⚠️ Dismiss this reminder?',body:'You are about to <b>dismiss</b> the reminder for <b>'+esc(m?m.name:'this medicine')+'</b>.<br>It will come back only if the stock gets worse.',keep:'Keep the reminder',yes:'Yes, dismiss it',
      onYes:async()=>{const d=await stockAct('stock',{op:'dismiss',serial,level},'Dismiss reminder');if(d&&d.success){stockApply([d.balance]);const mm=S.stock.find(x=>x.serial===Number(serial));if(mm)mm.dismissed=level}toast('Reminder dismissed');renderBriefing();updateBadges()}});
  };
})();
