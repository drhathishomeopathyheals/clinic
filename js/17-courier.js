// 17-COURIER.JS — payment for medicine that is COURIERED.
// The patient pays the courier's own charge directly (never recorded here). What the patient pays the CLINIC for the medicine is real revenue:
// it is recorded on the courier's ledger row (MedicineCollection: H = amount, J = date confirmed, K = status) and counted in Analytics on the date it is confirmed.
// Statuses: 'To collect' | 'Received' | 'Not made' | 'Refunded'.   Briefing tasks: 'Courier payment' (staff) -> 'Courier payment review' (doctor, no dismiss).
(function(){
  const TASKS=['Courier payment','Courier payment review'];
  window.COURIER_TASK_TYPES=TASKS;
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const money=n=>'₹'+(parseInt(n)||0).toLocaleString('en-IN');
  const entry=aid=>(S.courierPay||[]).find(c=>c.id===aid);
  const openTasks=aid=>S.tasks.filter(t=>t.linkedAppt===aid&&TASKS.includes(t.type)&&t.status==='Pending');
  window.courierEntry=entry;
  // ---------- small dialogs ----------
  function ask(o){
    if(document.getElementById('cp-ask'))return;
    const ov=document.createElement('div');ov.id='cp-ask';
    ov.style.cssText='position:fixed;inset:0;z-index:9650;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Arial,sans-serif';
    ov.innerHTML='<div role="dialog" aria-modal="true" style="background:#fff;border-radius:16px;width:100%;max-width:380px;padding:20px"><div style="font-size:18px;font-weight:700;margin-bottom:8px">'+esc(o.title)+'</div><div style="font-size:14px;color:#3B4768;margin-bottom:16px;line-height:1.4">'+o.body+'</div>'
      +'<button id="cp-no" style="width:100%;background:#2F855A;color:#fff;border:0;border-radius:12px;padding:13px;font-size:15px;font-weight:700">'+esc(o.no||'Not yet')+'</button>'
      +'<button id="cp-yes" style="width:100%;margin-top:10px;background:#fff;color:'+(o.danger?'#C0192A':'#4259A8')+';border:1px solid #D3DAEA;border-radius:12px;padding:11px;font-size:14px;font-weight:600">'+esc(o.yes)+'</button></div>';
    const k=e=>{if(e.key==='Escape')close()};const close=()=>{document.removeEventListener('keydown',k);ov.remove()};
    document.addEventListener('keydown',k);ov.addEventListener('click',e=>{if(e.target===ov)close()});document.body.appendChild(ov);
    ov.querySelector('#cp-no').onclick=close;ov.querySelector('#cp-yes').onclick=function(){this.disabled=true;close();if(o.onYes)o.onYes()};
    setTimeout(()=>{try{ov.querySelector('#cp-no').focus()}catch(e){}},50);
  }
  function askAmount(o){
    if(document.getElementById('cp-amt'))return;
    const ov=document.createElement('div');ov.id='cp-amt';
    ov.style.cssText='position:fixed;inset:0;z-index:9650;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Arial,sans-serif';
    ov.innerHTML='<div role="dialog" aria-modal="true" style="background:#fff;border-radius:16px;width:100%;max-width:380px;padding:20px"><div style="font-size:18px;font-weight:700;margin-bottom:4px">'+esc(o.title)+'</div><div style="font-size:13px;color:#5F6B88;margin-bottom:12px">'+esc(o.sub||'')+'</div>'
      +'<label style="font-size:13px;font-weight:600">Amount received from the patient for the medicine (₹)</label><input id="cp-amt-in" type="number" inputmode="numeric" min="1" step="1" style="width:100%;box-sizing:border-box;font-size:20px;padding:12px;margin:6px 0 4px;border:2px solid #D3DAEA;border-radius:10px" value="'+esc(o.def||'')+'">'
      +'<div style="font-size:12px;color:#5F6B88;margin-bottom:12px">Do not include the courier\'s own charge — the patient pays that directly.</div>'
      +'<button id="cp-amt-save" disabled style="width:100%;background:#2F855A;color:#fff;border:0;border-radius:12px;padding:13px;font-size:15px;font-weight:700;opacity:.5">'+esc(o.confirm||'Save')+'</button>'
      +'<button id="cp-amt-cancel" style="width:100%;margin-top:10px;background:#fff;color:#3B4768;border:1px solid #D3DAEA;border-radius:12px;padding:11px;font-size:14px;font-weight:600">Cancel</button></div>';
    const inp=()=>ov.querySelector('#cp-amt-in'),sv=()=>ov.querySelector('#cp-amt-save');
    const val=()=>parseInt(String(inp().value).replace(/[^\d]/g,''))||0;
    const sync=()=>{const ok=val()>0;sv().disabled=!ok;sv().style.opacity=ok?'1':'.5'};
    const k=e=>{if(e.key==='Escape')close();if(e.key==='Enter'&&val()>0)save()};const close=()=>{document.removeEventListener('keydown',k);ov.remove()};
    const save=()=>{const a=val();if(a<=0)return;sv().disabled=true;close();o.onSave(a)};
    document.addEventListener('keydown',k);document.body.appendChild(ov);
    inp().addEventListener('input',sync);sv().onclick=save;ov.querySelector('#cp-amt-cancel').onclick=close;ov.addEventListener('click',e=>{if(e.target===ov)close()});
    sync();setTimeout(()=>{try{inp().focus();inp().select()}catch(e){}},50);
  }
  // ---------- sheet writes ----------
  async function ledgerRow(e){
    if(e.rowIdx)return e.rowIdx;
    const v=await _readRaw(CFG.TABS.m);if(!v)return 0;
    for(let i=1;i<v.length;i++)if(String(v[i][0])===String(e.id)){e.rowIdx=i+1;return e.rowIdx}
    return 0;
  }
  async function ledgerPut(e,cells){
    const row=await ledgerRow(e);
    if(!row){_netFail('⚠️ Could not reach the medicine ledger — please check it when back online');return false}
    for(const [col,val] of Object.entries(cells))await shPut(CFG.TABS.m,col+row,val,{rowId:e.id,who:((e.first||'')+' '+(e.last||'')).trim()});
    return true;
  }
  function taskPut(t,cells){
    const w=()=>{if(t.rowIdx)Object.entries(cells).forEach(([c,v])=>shPut(CFG.TABS.t,c+t.rowIdx,v))};
    if(t.rowIdx)w();else if(t._rowP)t._rowP.then(w);
  }
  function taskClose(t,status){t.status=status||'Done';t.resolvedAt=nowTs();taskPut(t,{H:t.status,N:t.resolvedAt})}
  function refresh(){try{renderAll();updateBadges();if(S.tab==='briefing')renderBriefing()}catch(e){}}
  // ---------- recording the payment ----------
  async function save(aid,amt){
    const e=entry(aid);if(!e)return;
    const when=nowTs();e.amount=amt;e.status='Received';e.paidOn=when;e.ts=when;
    openTasks(aid).forEach(t=>taskClose(t,'Done'));
    haptic();toast('✅ Payment '+money(amt)+' recorded — counted in revenue',4200);refresh();
    if(window.syncPatientRow)syncPatientRow({mobile:e.mobile,first:e.first,last:e.last,location:''});
    await ledgerPut(e,{H:amt,J:when,K:'Received'});
  }
  window.recordCourierPayment=function(aid){
    const e=entry(aid);if(!e){toast('Courier record not found');return}
    askAmount({title:'Payment received',sub:((e.first||'')+' '+(e.last||'')).trim()+' · '+(e.med||''),confirm:'Save payment',def:e.status==='Received'?e.amount:'',onSave:a=>save(aid,a)});
  };
  window.courierPayYes=function(tid){const t=S.tasks.find(x=>x.id===tid);if(t)window.recordCourierPayment(t.linkedAppt)};
  // staff: "payment NOT received" -> the SAME task becomes the doctor's review card (no duplicate)
  window.courierPayNo=function(tid){
    const t=S.tasks.find(x=>x.id===tid);if(!t||t.type==='Courier payment review')return;
    t.type='Courier payment review';t.due=todayStr(0);
    if(!/Payment not received/.test(t.detail||''))t.detail='💰 Payment not received · '+(t.detail||'');
    t.actionHistory=(t.actionHistory||'')+' | Staff: payment not received '+nowTs();
    taskPut(t,{C:t.due,D:t.type,G:t.detail,M:t.actionHistory});
    toast('Sent to doctor review — payment not received');refresh();
  };
  window.courierRetry=function(tid){
    const t=S.tasks.find(x=>x.id===tid);if(!t)return;
    t.retryCount=(t.retryCount||0)+1;t.calledAt=nowTs();t.actionHistory=(t.actionHistory||'')+' | Not reachable '+nowTs();
    taskPut(t,{L:t.retryCount,M:t.actionHistory,Q:t.calledAt});
    toast('Logged — still open (tried '+t.retryCount+'×)');refresh();
  };
  window.courierKeepOpen=function(tid){
    const t=S.tasks.find(x=>x.id===tid);if(!t)return;
    t.retryCount=(t.retryCount||0)+1;t.due=todayStr(1);t.actionHistory=(t.actionHistory||'')+' | Doctor: kept open '+nowTs();
    taskPut(t,{C:t.due,L:t.retryCount,M:t.actionHistory});
    toast('Kept open — it will show again tomorrow');refresh();
  };
  window.courierNotMade=function(aid){
    const e=entry(aid);if(!e)return;
    ask({title:'Payment not made?',body:'This <b>will not count as revenue</b> and the card closes. Use it only when the patient will not pay.',yes:'Yes, payment not made',no:'Not yet',danger:true,onYes:async()=>{
      e.status='Not made';e.amount=0;openTasks(aid).forEach(t=>taskClose(t,'Done'));
      toast('Recorded: payment not made — not counted in revenue',4200);refresh();await ledgerPut(e,{H:'',K:'Not made'});
    }});
  };
  // ---------- dispatch ----------
  window.courierDispatch=function(aid){
    const a=S.appointments.find(x=>x.id===aid),e=entry(aid);if(!a||!e)return;
    if(a.status==='Cancelled'){toast('This dispatch was cancelled');return}
    if(a.checkedIn||a.status==='Completed'){toast('Already dispatched');return}
    const go=async unpaid=>{
      a.status='Completed';a.checkedIn=true;if(!a.history)a.history=[];a.history.push({from:'Booked',to:'Completed',at:nowTs()});
      if(a.rowIdx){shPut(CFG.TABS.a,'K'+a.rowIdx,'Completed');shPut(CFG.TABS.a,'M'+a.rowIdx,'Yes')}
      const note=(e.notes||'')+' · Dispatched '+fmtDateSh(todayStr(0));e.notes=note;
      const ts=openTasks(aid);
      if(!unpaid){ts.forEach(t=>taskClose(t,'Done'))}
      else{       // dispatched but NOT paid: exactly ONE flagged doctor-review card (the existing task is converted, never duplicated)
        let t=ts[0];
        if(t){t.type='Courier payment review';t.due=todayStr(0);t.detail='DISPATCHED — payment NOT received · '+String(t.detail||'').replace(/^(💰 Payment not received · |DISPATCHED — payment NOT received · )/,'');t.actionHistory=(t.actionHistory||'')+' | Dispatched without payment '+nowTs();taskPut(t,{C:t.due,D:t.type,G:t.detail,M:t.actionHistory});ts.slice(1).forEach(x=>taskClose(x,'Done'))}
        else{
          t={_session:true,id:uid(),rowIdx:0,createdAt:nowTs(),due:todayStr(0),type:'Courier payment review',name:((a.first||'')+' '+(a.last||'')).trim(),mobile:a.mobile,detail:'DISPATCHED — payment NOT received · '+(e.med||''),status:'Pending',linkedAppt:aid,linkedVisit:'',retryCount:0,actionHistory:'Dispatched without payment '+nowTs(),resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
          S.tasks.push(t);
          t._rowP=shAppend(CFG.TABS.t,[t.id,t.createdAt,t.due,t.type,t.name,t.mobile,t.detail,t.status,'Both',aid,'',0,t.actionHistory,'','No',0,'']).then(r=>{if(r&&r.rowIdx)t.rowIdx=r.rowIdx;return r});
        }
      }
      haptic();toast(unpaid?'📦 Dispatched — payment still to be collected (doctor review)':'📦 Dispatched',4200);refresh();
      if(S.stack&&S.stack.length&&S.tab!=='briefing'){try{showApptDetail(aid)}catch(x){}}
      if(window.syncPatientRow)syncPatientRow({mobile:e.mobile,first:e.first,last:e.last,location:''});
      await ledgerPut(e,{I:note});
    };
    if(e.status==='Received'||e.status==='Not made')return go(false);
    ask({title:'Payment not received yet',body:'<b>'+esc(((a.first||'')+' '+(a.last||'')).trim())+'</b>: dispatch anyway? A <b>doctor-review card</b> will keep chasing the payment.',yes:'Dispatch anyway',no:'Not yet',danger:true,onYes:()=>go(true)});
  };
  // the dispatch was rescheduled: the payment reminder moves to the day before the NEW date, and the ledger note shows the new date
  window.courierRescheduled=function(a){
    const e=entry(a.id),pd=new Date(a.date+'T00:00:00');pd.setDate(pd.getDate()-1);
    const p=n=>String(n).padStart(2,'0'),day=pd.getFullYear()+'-'+p(pd.getMonth()+1)+'-'+p(pd.getDate()),due=day>todayStr(0)?day:todayStr(0);
    openTasks(a.id).forEach(t=>{t.due=due;t.detail=String(t.detail||'').replace(/Dispatch \d{1,2} \w{3}/,'Dispatch '+fmtDateSh(a.date));taskPut(t,{C:due,G:t.detail})});
    if(e){const note=String(e.notes||'').replace(/dispatch \d{4}-\d{2}-\d{2}/,'dispatch '+a.date);e.notes=note;ledgerPut(e,{I:note})}
  };
  // cancelled after payment was recorded: should it stop counting?
  window.askCourierRefund=function(aid){
    const e=entry(aid);if(!e||e.status!=='Received')return;
    ask({title:'Payment was recorded',body:money(e.amount)+' was recorded for this dispatch. Was it <b>refunded</b>? A refund removes it from revenue.',yes:'Yes, refunded — remove from revenue',no:'No, keep it as revenue',danger:true,onYes:async()=>{
      e.status='Refunded';toast('Marked as refunded — removed from revenue',4200);refresh();if(window.syncPatientRow)syncPatientRow({mobile:e.mobile,first:e.first,last:e.last,location:''});await ledgerPut(e,{K:'Refunded'});
    }});
  };
  // ---------- screens ----------
  window.courierDetailBlock=function(a){
    const e=entry(a.id);if(!e)return '';
    const done=a.checkedIn||a.status==='Completed';
    const chip=done?'<span class="badge b-green">📦 Dispatched</span> ':'';
    const pay=e.status==='Received'?'<span class="badge b-green">✅ Payment '+money(e.amount)+' received</span>':e.status==='Not made'?'<span class="badge b-grey">✕ Payment not made</span>':e.status==='Refunded'?'<span class="badge b-grey">↩ Payment refunded</span>':'<span class="badge b-amber">💰 Payment to be collected before dispatch</span>';
    const acts=done?'':'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'
      +((e.status==='Received'||e.status==='Refunded')?'':'<button class="btn bgr bsm" onclick="recordCourierPayment(\''+a.id+'\')">💰 Record payment</button>')
      +'<button class="btn br bsm" onclick="courierDispatch(\''+a.id+'\')">📦 Mark dispatched</button></div>';
    return '<div style="margin-bottom:12px">'+chip+pay+acts+'</div>';
  };
  window.courierPayCard=function(t){
    const aid=t.linkedAppt,e=entry(aid),review=t.type==='Courier payment review';
    const paid=e&&e.status==='Received',flagged=/DISPATCHED/.test(t.detail||'');
    const tries=t.retryCount>0?'<span class="retry-badge">tried '+t.retryCount+'x</span>':'';
    const banner=flagged?'<div style="background:#fee2e2;color:#991b1b;font-weight:700;font-size:12px;padding:6px 8px;border-radius:8px;margin:6px 0">⚠️ DISPATCHED — payment NOT received</div>':'';
    const call=t.mobile?'<a href="tel:'+t.mobile+'" class="btn br bxs" style="text-decoration:none">📞 Call</a>':'';
    const b=(cls,fn,label)=>'<button class="btn '+cls+' bxs" onclick="'+fn+'(\''+(fn==='courierNotMade'||fn==='recordCourierPayment'||fn==='courierDispatch'?aid:t.id)+'\')">'+label+'</button>';
    let acts;
    if(review)acts=call+b('bgr','recordCourierPayment','💰 Payment received (enter amount)')+b('bsl','courierNotMade','✕ Payment not made')+b('bsl','courierKeepOpen','⏳ Keep open');
    else if(paid)acts=call+b('br','courierDispatch','📦 Mark dispatched');
    else acts=call+b('bgr','courierPayYes','💰 Payment received — Yes')+b('bsl','courierPayNo','✕ Not received')+b('bsl','courierRetry','📵 Not reachable')+b('br','courierDispatch','📦 Mark dispatched');
    return '<div class="tc" id="btc-'+t.id+'"><div class="tc-top"><div><div class="tc-name" onclick="showP360ByMob(\''+t.mobile+'\',\''+esc(t.name)+'\')">'+esc(t.name)+'</div>'
      +'<div class="tc-det"><span class="badge '+(review?'b-red':'b-blue')+'" style="margin-right:4px">'+(review?'👩‍⚕️ Doctor review — courier payment':'📦 Courier payment')+'</span>'+esc(t.detail||'')+' '+tries+'</div></div></div>'
      +banner+(review?'<div style="font-size:11px;color:var(--texts);margin:4px 0">Reminders given: '+(t.retryCount||0)+' · this card cannot be dismissed — record the payment, record that it was not made, or keep it open</div>':'')
      +'<div class="tc-acts" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'+acts+'</div></div>';
  };
  // ---------- a collection appointment is a MEDICINE visit, not a consultation ----------
  window.checkInMedicine=async function(a,prevSt){
    const vid=a._vid||(a._vid=uid()),ts=nowTs();
    const med=String(a.reason||'').replace(/^Medicine collection:?\s*/i,'')||'Medicine';
    const row=[vid,ts,a.first,a.last||'',a.mobile,med,a.location||'Walk-in',''];
    const r=await shAppend(CFG.TABS.m,row);
    if(!r||!r.success){a.checkedIn=false;a.status=prevSt;if(a.rowIdx){shPut(CFG.TABS.a,'K'+a.rowIdx,prevSt);shPut(CFG.TABS.a,'M'+a.rowIdx,'No')}renderAll();updateBadges();toast('⚠️ Check-in could not be saved — try again');return}
    S.patients.unshift({id:vid,rowIdx:r.rowIdx||0,tab:CFG.TABS.m,ts,first:a.first,last:a.last||'',mobile:a.mobile,location:a.location||'',ptype:'Medicine Collection',complaint:med,notes:'',status:'Waiting',doctorNote:'',amount:'',followup:'',_session:true,isAppt:true,apptTime:a.slot,source:a.source||'',time:timeNow(),type:'Medicine',paymentCollected:false,dob:''});
    if(typeof closeApptCalls==='function')closeApptCalls(a.id);
    if(window.syncPatientRow)syncPatientRow({mobile:a.mobile,first:a.first,last:a.last,location:a.location||'',complaint:med,ts,dob:''});
    calcRepeat();renderAll();updateBadges();if(S.stack.length)goBack();
  };
})();
