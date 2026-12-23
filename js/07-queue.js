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
  const lcolors={Waiting:'#9A6212','Call In':'#2C3D83','In Room':'#166534','Checked Out':'#5F6B88'};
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
  const medsHtml=(p.notes&&p.type!=='Inquiry')?`<div class="qc-note" style="color:var(--blue)">📝 ${String(p.notes).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}</div>`:'';
  const noteHtml=p.doctorNote?`<div class="qc-note">${escH(p.doctorNote)}${p.amount?' · '+fmtRev(p.amount):''}</div>`:'';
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
    <div class="qc-name">${escH(p.first)} ${escH(p.last)}</div><div class="qc-meta">${escH([p.location,p.time].filter(Boolean).join(' · '))}</div></div>
    <span class="badge ${sc}">${st}</span></div>
    <div class="qc-cc">${escH(p.complaint)}</div>
    ${medsHtml}${noteHtml}${hint?`<div class="qc-hint">${hint}</div>`:''}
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
  const _fuEl=document.getElementById('um-fu-date');if(_fuEl){_fuEl.min=todayStr(1);const _fd=fuDateOf(p);_fuEl.value=(_fd&&_fd>todayStr(0))?_fd:'';}
  document.getElementById('update-mov').classList.add('on');
  haptic();
  setTimeout(()=>{const sc=document.querySelector('#update-mov .mcnt');if(sc)sc.scrollTop=0;},30);
}

async function saveUpdate(){
  showSpinner();
  if(S._saveInProgress){hideSpinner();return;}
  const p=S.patients.find(x=>x.id===_uid);if(!p){hideSpinner();return;}
  const note=document.getElementById('um-note').value.trim();
  const ccNew=(document.getElementById('um-cc')?.value||'').trim();
  const notesNew=(document.getElementById('um-notes')?.value||'').trim();
  const amt=document.getElementById('um-amt').value.trim();
  const fu=(document.getElementById('um-fu-date')?.value||'').trim();
  const payMode=document.querySelector('#tg-pay .to.on')?.dataset.v||'collected';
  const fuMode=document.querySelector('#tg-fu .to.on')?.dataset.v||'needed';
  const umErr=document.getElementById('um-err');
  if(umErr)umErr.style.display='none';

  // Warn if follow-up not set and fuMode is "needed"
  if(fuMode==='needed'&&!fu){
    if(umErr){umErr.textContent='⚠️ Please pick a follow-up date or choose Not needed';umErr.style.display='block';}
    document.getElementById('um-fu-date')?.focus();hideSpinner();return;
  }
  if(fuMode==='needed'&&fu&&fu<=todayStr(0)){
    if(umErr){umErr.textContent='⚠️ The follow-up date must be tomorrow or later';umErr.style.display='block';}
    document.getElementById('um-fu-date')?.focus();hideSpinner();return;
  }
  // the amount is WHOLE RUPEES in digits: "1e3" or "500.75" are refused (they would be misread as ₹1 / ₹500 in the totals)
  if(amt&&!/^\d+$/.test(amt)){
    if(umErr){umErr.textContent='⚠️ Enter the amount in whole rupees, digits only (no decimals, commas or letters)';umErr.style.display='block';}
    document.getElementById('um-amt')?.focus();hideSpinner();return;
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
  // the doctor sees a separate confirmation form first (medicines, stock effect, payment, follow-up, courier); "Proceed and Close" comes back here
  if(!S._coConfirmed){hideSpinner();coOpenConfirm({p,note,amt,fu,fuMode,payMode});return;}
  S._coConfirmed=false;
  const _co=(S._co&&S._co.pid===p.id)?S._co:null;
  const _lines=_co&&_co.lines?_co.lines.filter(l=>l.qty>0):[];
  const _final=(_co&&_co.final)||{mode:'No',flags:[],addr:''};
  const _medSummary=_lines.map(l=>l.name+' ×'+l.qty).join('; ');
  S._saveInProgress=true;
  const saveBtn=document.querySelector('#update-mov button[onclick*="saveUpdate"]');
  if(saveBtn){saveBtn.disabled=true;saveBtn.textContent='Saving…';}

  // ── Optimistic UI update ──
  p.status='Checked Out';
  p.doctorNote=note;if(ccNew)p.complaint=ccNew;p.notes=notesNew;                // this visit's own complaint / notes / typed medicines are saved with it
  p.amount=amt;
  p.followup=fuMode==='none'?'none':fu;
  p.paymentCollected=payMode==='collected'&&!!amt||payMode==='notneeded';
  haptic([10,50,10]);
  closeM('update-mov');
  if(saveBtn){saveBtn.disabled=false;saveBtn.textContent='✓ Confirm & check out';}
  S._saveInProgress=false;
  renderAll();updateBadges();
  const toastMsg=payMode==='notneeded'?`✓ ${escH(p.first)} checked out — no payment`:`✅ ${escH(p.first)} checked out — ₹${parseInt(amt).toLocaleString('en-IN')} received`;
  hideSpinner();
  toast(toastMsg);

  // ── Background sheet save ──
  if(p.rowIdx){   // each tab has its own schema: never write consultation columns into Inquiries / MedicineCollection
    if(p.tab===CFG.TABS.c)shPutRow(p.tab,p.rowIdx,Object.assign({J:'Checked Out',K:note,L:amt,M:p.followup,I:notesNew},ccNew?{H:ccNew}:{}));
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
      p.complaint||'',notesNew||'','Checked Out',note,amt,p.followup||'',
      '','','',p.source||'',''];
    shAppend(CFG.TABS.c,crow).then(r=>{if(r&&r.rowIdx)p.rowIdx=r.rowIdx;});
    // the visit now lives in Consultations: the in-memory record BECOMES that row (same id), so a refresh never shows it twice
    p.id=cid;p.rowIdx=0;p.tab=CFG.TABS.c;
  }

  // ── Follow-up: the doctor picked a DATE; one reminder call is set for the day before (no appointment slot is blocked) ──
  if(_lines.length)coDispense(p,_lines,_final);       // the script subtracts the stock, once; a dropped connection is kept in the "Not saved yet" list
  S._co=null;
  try{reviewMaybeCreate(p)}catch(e){}          // first follow-up visit: ask for a Google review in CFG.REVIEW_AFTER_DAYS days (once per person)
  try{fuStale(p,'Done')}catch(e){}   // and any reminder another phone created a moment ago (compared with this screen AFTER the read, so the one being created now is never touched)
  fuOpenTasks(p).forEach(t=>fuClose(t,'Done'));      // any older reminder for this patient is no longer needed: they have just been seen
  if(fu&&fuMode==='needed'){
    const ft=fuMakeTask(p,fu);
    if(!ft)setTimeout(()=>toast('📅 Follow-up date saved — no mobile number, so no reminder call was created',4200),900);
  }
}

function updateSt(pid,ns){
  const p=S.patients.find(x=>x.id===pid);if(!p)return;
  p.status=(p.status||'').trim(); // ensure no whitespace from sheet
  if(!VTRANS[p.status]?.includes(ns))return;
  p.status=ns;renderAll();updateBadges();
  const msgs={'Call In':`📢 ${escH(p.first)} called in`,'In Room':`🚪 ${escH(p.first)} now in room`,'Checked Out':`✅ ${escH(p.first)} checked out`,'Done':`✓ ${escH(p.first)} done`};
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
  try{const lv=lastVisitMap(S.patients)[mobile];const key=mobile+'|'+(lv?lapsedYmd(lv.date):'');const d=JSON.parse(localStorage.getItem('lapsedDismissed')||'[]');if(d.indexOf(key)<0){d.push(key);localStorage.setItem('lapsedDismissed',JSON.stringify(d))}}catch(e){}      // remembered on this phone until that person visits again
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

