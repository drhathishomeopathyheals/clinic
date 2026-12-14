// 07-QUEUE.JS

function renderQueue(){
  updatePinBtn();
  const se=document.getElementById('q-stats');
  if(se){
    const tp=todayPatients();
    const c={Waiting:0,'Call In':0,'In Room':0,Done:0};
    tp.forEach(p=>{const s=(p.status==='Checked Out')?'Done':p.status;if(c[s]!==undefined)c[s]++;});
    const rev=tp.reduce((s,p)=>s+(parseInt(p.amount)||0),0);
    se.innerHTML=`<div class="sc"><div class="sc-n" style="color:var(--amber)">${c.Waiting}</div><div class="sc-l">Waiting</div></div><div class="sc"><div class="sc-n" style="color:var(--blue)">${c['Call In']}</div><div class="sc-l">Call In</div></div><div class="sc"><div class="sc-n" style="color:var(--green)">${c['In Room']}</div><div class="sc-l">In Room</div></div><div class="sc"><div class="sc-n" style="color:var(--texts);font-size:16px">${c.Done} · ${fmtRev(rev)}</div><div class="sc-l">Done</div></div>`;
  }
  const el=document.getElementById('queue-cnt');if(!el)return;
  const groups={Waiting:[],'Call In':[],'In Room':[],'Checked Out':[]};
  todayPatients().forEach(p=>{
    const st=p.status==='Done'?'Checked Out':p.status;
    if(groups[st])groups[st].push(p);
  });
  const labels={Waiting:'Waiting','Call In':'Called in','In Room':'In room','Checked Out':'Checked out today'};
  const lcolors={Waiting:'#D97706','Call In':'#1A3A8F','In Room':'#166534','Checked Out':'#9CA3AF'};
  let h='';
  Object.entries(groups).forEach(([st,list])=>{
    if(st==='Checked Out'&&!list.length)return;
    h+=`<div class="sl ${st==='Waiting'?'amber':st==='Call In'?'blue':st==='In Room'?'green':''}">${labels[st]} (${list.length})</div>`;
    if(!list.length){h+=`<p style="font-size:13px;color:var(--texts);margin-bottom:10px">None right now</p>`;return;}
    list.forEach(p=>{h+=queueCard(p,st)});
  });
  if(!S.patients.length)h=`<div class="empty" style="padding:48px 24px;text-align:center">
  <div style="font-size:48px;margin-bottom:12px">🏥</div>
  <div style="font-size:17px;font-weight:700;color:var(--text);margin-bottom:6px">Queue is empty</div>
  <div style="font-size:14px;color:var(--texts);margin-bottom:20px">Add a walk-in patient or check in an appointment</div>
  <button class="btn br bsm" onclick="showAddForm('consultation')" style="padding:0 20px">➕ Add patient</button>
</div>`;
  el.innerHTML=h;
}

function queueCard(p,st){
  const sc={Waiting:'b-amber','Call In':'b-blue','In Room':'b-green','Checked Out':'b-grey',Done:'b-grey'}[st]||'b-grey';
  const hint={'Call In':'On the way to you…','In Room':'Currently consulting','Checked Out':'Checked out ✓','Done':'','Waiting':''}[st];
  const noteHtml=p.doctorNote?`<div class="qc-note">${p.doctorNote}${p.amount?' · '+fmtRev(p.amount):''}</div>`:'';
  let btn='';
  if(st==='Waiting')btn=`<button class="qc-btn qcb-red" onclick="event.stopPropagation();updateSt('${p.id}','Call In')">Call in →</button>`;
  if(st==='Call In'){
    btn=`<button class="qc-btn qcb-blue" onclick="event.stopPropagation();updateSt('${p.id}','In Room')">🚪 In room →</button>`;
  }
  if(st==='In Room')btn=`<button class="qc-btn qcb-green" onclick="event.stopPropagation();openUpdateM('${p.id}')">✓ Done — checkout →</button>`;
  
  if(st==='Checked Out')btn=`<span class="badge b-green">Checked out ✓</span>`;
  if(st==='Done'&&p.amount&&!p.paymentCollected)btn=`<button class="qc-btn qcb-green" onclick="event.stopPropagation();openUpdateM('${p.id}')">Record payment →</button>`;
  if(st==='Done'&&p.paymentCollected)btn=`<div style="margin-top:8px"><span class="badge b-green">${fmtRev(p.amount)} ✓ collected</span></div>`;
  return`<div class="qc ${st==='Call In'?'ci':st==='In Room'?'ir':st==='Done'?'dn':''}" onclick="showP360('${p.id}')">
    <div class="qc-top"><div>${p.isAppt&&p.apptTime?p.apptTime?`<span class="badge b-blue" style="margin-bottom:4px;display:inline-flex">📅 ${CFG.SL[p.apptTime]||p.apptTime}</span><br>`:``:''}${p.isRepeat?'<span class="badge b-amber" style="margin-bottom:4px;display:inline-flex">↩ Repeat</span><br>':''}
    <div class="qc-name">${p.first} ${p.last}</div><div class="qc-meta">${[p.location,p.time].filter(Boolean).join(' · ')}</div></div>
    <span class="badge ${sc}">${st}</span></div>
    <div class="qc-cc">${p.complaint}</div>
    ${noteHtml}${hint?`<div class="qc-hint">${hint}</div>`:''}
    ${btn}
  </div>`;
}

function openUpdateM(pid){
  // Reset form state
  document.getElementById('um-fu-wrap').style.display='block';
  const tgPay=document.querySelectorAll('#tg-pay .to');
  tgPay.forEach((b,i)=>b.classList.toggle('on',i===0));
  const tgFu=document.querySelectorAll('#tg-fu .to');
  // Default follow-up to 'none' for medicine/inquiry patients
  const _p=S.patients.find(x=>x.id===pid);
  const _defFu=(_p?.type==='Medicine'||_p?.ptype==='Medicine Collection')?'none':'needed';
  tgFu.forEach((b,i)=>b.classList.toggle('on',b.dataset.v===_defFu));
  const umErr=document.getElementById('um-err');
  if(umErr)umErr.style.display='none';
  _uid=pid;const p=S.patients.find(x=>x.id===pid);if(!p)return;
  document.getElementById('um-title').textContent=`${p.first} ${p.last}`;
  document.getElementById('um-note').value=p.doctorNote||'';
  document.getElementById('um-amt').value=p.amount||'';
  document.getElementById('um-fu').value=p.followup||'';
  document.getElementById('update-mov').classList.add('on');
  haptic();
  setTimeout(()=>{const sc=document.querySelector('#update-mov .mcnt');if(sc)sc.scrollTop=0;},30);
}

async function saveUpdate(){
  showSpinner();
  if(S._saveInProgress){hideSpinner();return;}
  const p=S.patients.find(x=>x.id===_uid);if(!p){hideSpinner();return;}
  const note=document.getElementById('um-note').value.trim();
  const amt=document.getElementById('um-amt').value.trim();
  const fu=document.getElementById('um-fu').value;
  const payMode=document.querySelector('#tg-pay .to.on')?.dataset.v||'collected';
  const fuMode=document.querySelector('#tg-fu .to.on')?.dataset.v||'needed';
  const umErr=document.getElementById('um-err');
  if(umErr)umErr.style.display='none';

  // Warn if follow-up not set and fuMode is "needed"
  if(fuMode==='needed'&&!fu){
    if(umErr){umErr.textContent='⚠️ Please select a follow-up period or choose Not needed';umErr.style.display='block';}
    document.getElementById('um-fu')?.focus();return;
  }
  // Warn if payment collected but no amount
  if(payMode==='collected'&&(!amt||parseInt(amt)<=0)){
    if(umErr){umErr.textContent='⚠️ Enter the amount collected — must be more than ₹0';umErr.style.display='block';}
    document.getElementById('um-amt')?.focus();return;
  }
  // Warn if "Not needed" selected but amount entered — contradiction
  if(payMode==='notneeded'&&amt&&parseInt(amt)>0){
    if(umErr){umErr.textContent='⚠️ You entered an amount (₹'+parseInt(amt).toLocaleString('en-IN')+') but selected "Not needed". Please select "Collected" or clear the amount.';umErr.style.display='block';}
    document.getElementById('um-amt')?.focus();return;
  }

  // ── All validation passed — now lock and save ──
  S._saveInProgress=true;
  const saveBtn=document.querySelector('#update-mov button[onclick*="saveUpdate"]');
  if(saveBtn){saveBtn.disabled=true;saveBtn.textContent='Saving…';}

  // ── Optimistic UI update ──
  p.status='Checked Out';
  p.doctorNote=note;
  p.amount=amt;
  p.followup=fuMode==='none'?'none':fu;
  p.paymentCollected=payMode==='collected'&&!!amt||payMode==='notneeded';
  haptic([10,50,10]);
  closeM('update-mov');
  if(saveBtn){saveBtn.disabled=false;saveBtn.textContent='✓ Confirm & check out';}
  S._saveInProgress=false;
  renderAll();updateBadges();
  const toastMsg=payMode==='notneeded'?`✓ ${p.first} checked out — no payment`:`✅ ${p.first} checked out — ₹${parseInt(amt).toLocaleString('en-IN')} received`;
  hideSpinner();
  toast(toastMsg);

  // ── Background sheet save ──
  if(p.rowIdx){   // each tab has its own schema: never write consultation columns into Inquiries / MedicineCollection
    if(p.tab===CFG.TABS.c)shPutRow(p.tab,p.rowIdx,{J:'Checked Out',K:note,L:amt,M:p.followup});
    else if(p.tab===CFG.TABS.m)shPutRow(p.tab,p.rowIdx,{H:amt});
    else if(p.tab===CFG.TABS.i)shPutRow(p.tab,p.rowIdx,{I:'yes'});
  }

  // ── Upsert Patients master tab ──
  syncPatientRow(p);

  // ── If not already a Consultation row — write to Consultations on checkout ──
  if(p.tab!==CFG.TABS.c){
    const cid=uid();
    const crow=[cid,p.ts,p.first,p.last||'',p.mobile,p.location||'',
      p.type==='Inquiry'?'Inquiry Patient':'Medicine Collection',
      p.complaint||'','','Checked Out',note,amt,p.followup||'',
      '','','',p.source||'',p.dob||''];
    shAppend(CFG.TABS.c,crow).then(r=>{if(r&&r.rowIdx)p.rowIdx=r.rowIdx;});
    // the visit now lives in Consultations: the in-memory record BECOMES that row (same id), so a refresh never shows it twice
    p.id=cid;p.rowIdx=0;p.tab=CFG.TABS.c;
  }

  // ── Create follow-up task ──
  if(fu&&fuMode==='needed'){
    const days=parseInt(fu);
    const ft={id:uid(),createdAt:nowTs(),due:todayStr(days-2),type:'Follow-up call',
      name:`${p.first} ${p.last}`,mobile:p.mobile,
      detail:`${fu}-day follow-up after: ${p.complaint}`,
      status:'Pending',linkedAppt:'',linkedVisit:p.id,
      retryCount:0,_session:true,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
    S.tasks.push(ft);
    shAppend(CFG.TABS.t,[ft.id,ft.createdAt,ft.due,ft.type,ft.name,ft.mobile,ft.detail,ft.status,'Both','',ft.linkedVisit,0,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)ft.rowIdx=r.rowIdx});
    // Google review nudge for meaningful visits
    if((parseInt(amt)||0)>=300&&p.mobile){
      const rt={id:uid(),createdAt:nowTs(),due:todayStr(CFG.FOLLOWUP_DEFAULT_DAYS*2),type:'Google Review',
        name:`${p.first} ${p.last}`,mobile:p.mobile,
        detail:`15 days after ${p.complaint}`,status:'Pending',
        linkedAppt:'',linkedVisit:p.id,retryCount:0,actionHistory:'',
        resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
      S.tasks.push(rt);
      shAppend(CFG.TABS.t,[rt.id,rt.createdAt,rt.due,rt.type,rt.name,rt.mobile,rt.detail,rt.status,'Both','',rt.linkedVisit,0,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)rt.rowIdx=r.rowIdx});
    }
  }
}

function updateSt(pid,ns){
  const p=S.patients.find(x=>x.id===pid);if(!p)return;
  p.status=(p.status||'').trim(); // ensure no whitespace from sheet
  if(!VTRANS[p.status]?.includes(ns))return;
  p.status=ns;renderAll();updateBadges();
  const msgs={'Call In':`📢 ${p.first} called in`,'In Room':`🚪 ${p.first} now in room`,'Checked Out':`✅ ${p.first} checked out`,'Done':`✓ ${p.first} done`};
  if(msgs[ns])toast(msgs[ns]);
  haptic();
  if(p.rowIdx&&p.tab===CFG.TABS.c)shPut(p.tab,`J${p.rowIdx}`,ns);   // column J is Status ONLY in Consultations (it is Notes in Inquiries)
}

function lastVisitMap(patients){
  const lv={};
  const todayD=todayStr();
  patients.forEach(p=>{
    if(!p.mobile||p.followup==='none')return;
    try{
      const d=parseTs(p.ts);if(!d||isNaN(d.getTime()))return;
      // Don't use today's visits as "last visit" for win-back purposes
      if(d.toISOString().split('T')[0]===todayD)return;
      if(!lv[p.mobile]||d>lv[p.mobile].date)lv[p.mobile]={date:d,patient:p};
    }catch(e){}
  });
  return lv;
}

function dismissLapsed(mobile){
  // Use a separate dismissed set — does NOT affect followup field
  S.lapsedDismissed.add(mobile);
  hideSpinner();toast(`✓ Removed from win-back list`);
  renderAll();
}

async function dismissFu(pid){
  const p=S.patients.find(x=>x.id===pid);if(!p)return;
  p.followup='none';
  if(p.rowIdx)await shPut(p.tab,`M${p.rowIdx}`,'none');
  toast(`✓ ${p.first} — no follow-up needed`);
  renderAll();
}

async function setFollowUp(pid,fu){return quickSetFu(pid,fu);}


async function quickSetFu(pid,fu){
  toast('Saving follow-up…');
  if(!fu)return;
  const p=S.patients.find(x=>x.id===pid);if(!p)return;
  p.followup=fu;
  if(p.rowIdx)await shPut(p.tab,`M${p.rowIdx}`,fu);
  const days=parseInt(fu);
  const ft={id:uid(),createdAt:nowTs(),due:todayStr(days-2),type:'Follow-up call',name:`${p.first} ${p.last}`,mobile:p.mobile,detail:`${fu}-day follow-up after: ${p.complaint}`,status:'Pending',linkedAppt:'',linkedVisit:p.id,retryCount:0,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
  S.tasks.push(ft);
  await shAppend(CFG.TABS.t,[ft.id,ft.createdAt,ft.due,ft.type,ft.name,ft.mobile,ft.detail,ft.status,'Both','',ft.linkedVisit,0,'','','No',0,'']);
  renderAll();updateBadges();
}