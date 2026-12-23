// 11-FITNESS.JS

let _fitPending=null;

function showFitnessForm(){
  // Reset form
  document.getElementById('fit-first').value='';
  document.getElementById('fit-last').value='';
  document.getElementById('fit-age').value='';
  document.getElementById('fit-mobile').value='';
  document.getElementById('fit-aadhar').value='';
  document.getElementById('fit-amount').value='';
  document.getElementById('fit-other-cert').style.display='none';
  document.getElementById('fit-other-cert').value='';
  document.getElementById('fit-err').style.display='none';
  document.getElementById('fit-form').style.display='block';
  document.getElementById('fit-pay-step').style.display='none';
  // Reset cert selection to DMart
  document.querySelectorAll('#fit-cert-opts .src-btn').forEach((b,i)=>{
    b.classList.toggle('on', i===0);
  });
  // Reset sex to Male
  document.querySelectorAll('#tg-sex .to').forEach((b,i)=>{
    b.classList.toggle('on', i===0);
  });
  const mv=document.getElementById('mov-fitness');if(mv)mv.classList.add('on');
}

function selFitCert(btn){
  document.querySelectorAll('#fit-cert-opts .src-btn').forEach(b=>b.classList.remove('on'));
  btn.classList.add('on');
  const other=document.getElementById('fit-other-cert');
  other.style.display=btn.dataset.v==='Other'?'block':'none';
  if(btn.dataset.v!=='Other')other.value='';
}

function submitFitness(){
  const first=document.getElementById('fit-first').value.trim();
  const last=document.getElementById('fit-last').value.trim();
  const age=document.getElementById('fit-age').value.trim();
  const mobile=document.getElementById('fit-mobile').value.trim();
  const aadhar=document.getElementById('fit-aadhar').value.trim();
  const amount=document.getElementById('fit-amount').value.trim();
  const sex=document.querySelector('#tg-sex .to.on')?.dataset.v||'Male';
  const certBtn=document.querySelector('#fit-cert-opts .src-btn.on');
  const certType=certBtn?.dataset.v||'DMart Fitness';
  const certOther=document.getElementById('fit-other-cert').value.trim();
  const certFinal=certType==='Other'?(certOther||'Other'):certType;
  const errEl=document.getElementById('fit-err');

  // Validate
  if(!first){errEl.textContent='⚠️ First name required';errEl.style.display='block';return;}
  if(!last){errEl.textContent='⚠️ Surname required';errEl.style.display='block';return;}
  if(!age||parseInt(age)<1||parseInt(age)>120){errEl.textContent='⚠️ Valid age required';errEl.style.display='block';return;}
  if(!mobile||mobile.length!==10||!/^\d{10}$/.test(mobile)){errEl.textContent='⚠️ Valid 10-digit mobile required';errEl.style.display='block';return;}
  if(certType==='Other'&&!certOther){errEl.textContent='⚠️ Please specify the certificate type';errEl.style.display='block';return;}
  if(amount&&!/^\d+$/.test(amount)){errEl.textContent='⚠️ Enter the amount in whole rupees, digits only';errEl.style.display='block';return;}
  if(aadhar&&!/^\d{12}$/.test(aadhar.replace(/\s/g,''))){errEl.textContent='⚠️ Aadhar must be 12 digits (or leave it empty)';errEl.style.display='block';return;}
  errEl.style.display='none';

  // Store pending data, show payment step
  _fitPending={first,last,age,sex,mobile,aadhar,amount,cert:certFinal,ts:nowTs()};
  const summary=document.getElementById('fit-pay-summary');
  summary.innerHTML=`<strong>${escH(first)} ${escH(last)}</strong> · ${escH(age)}y ${escH(sex)} · ${escH(mobile)}<br>${escH(certFinal)}${amount?`<br>Amount entered: <strong>₹${parseInt(amount).toLocaleString('en-IN')}</strong>`:''}`;
  document.getElementById('fit-form').style.display='none';
  document.getElementById('fit-pay-step').style.display='block';
}

async function submitFitnessWillComeAgain(){
  const first=document.getElementById('fit-first').value.trim();
  const last=document.getElementById('fit-last').value.trim();
  const mobile=document.getElementById('fit-mobile').value.trim();
  const certBtn=document.querySelector('#fit-cert-opts .src-btn.on');
  const certType=certBtn?.dataset.v||'DMart Fitness';
  const certOther=document.getElementById('fit-other-cert').value.trim();
  const certFinal=certType==='Other'?(certOther||'Other'):certType;
  const errEl=document.getElementById('fit-err');

  if(!first||!last){errEl.textContent='⚠️ Name required to log callback';errEl.style.display='block';return;}
  if(!mobile||mobile.length!==10){errEl.textContent='⚠️ Valid mobile required for follow-up';errEl.style.display='block';return;}
  errEl.style.display='none';
  showSpinner();

  // Save to Fitness tab as Pending
  const row=[
    'FC-'+Date.now(),
    nowTs(),
    first, last,
    document.getElementById('fit-age').value.trim()||'',
    document.querySelector('#tg-sex .to.on')?.dataset.v||'',
    mobile,
    document.getElementById('fit-aadhar').value.trim()||'',
    certFinal,
    document.getElementById('fit-amount').value.trim()||'',
    '',
    'Pending handover'
  ];
  const _fr=await shAppend(CFG.TABS.fc, row);
  if(!_fr||!_fr.success){errEl.textContent='⚠️ Could not save — check your connection and tap again';errEl.style.display='block';return;}

  // Create follow-up task
  const taskRow=[
    'T-FC-'+Date.now(),
    nowTs(),
    todayStr(0), // due today — show in briefing immediately
    'Fitness Certificate',
    first+' '+last,
    mobile,
    'Certificate: '+certFinal+' — will come again, needs handover',
    'Pending','','','',0,'','','No',0,''
  ];
  // Add to local tasks so it appears in Briefing immediately (row number comes back from the server)
  const _ft={
    _session:true,id:taskRow[0],rowIdx:0,createdAt:taskRow[1],due:todayStr(0),
    type:'Fitness Certificate',name:first+' '+last,mobile,
    detail:'Certificate: '+certFinal+' — will come again, needs handover',
    status:'Pending',retryCount:0,carriedOver:false,daysOverdue:0
  };
  S.tasks.push(_ft);
  shAppend(CFG.TABS.t, taskRow).then(r=>{if(r&&r.rowIdx)_ft.rowIdx=r.rowIdx;});

  haptic();
  const mv2=document.getElementById('mov-fitness');if(mv2)mv2.classList.remove('on');
  updateBadges();renderBriefing();
  toast(`↩ Follow-up logged — ${first} coming back for ${certFinal}`);
  renderHome();
}

async function confirmFitnessPayment(mode){
  if(!_fitPending)return;
  showSpinner();
  const d=_fitPending;
  const payStatus=mode==='yes'?'Collected':'Not needed';
  const row=[
    'FC-'+Date.now(),       // ID
    d.ts,                   // Timestamp
    d.first, d.last,        // Name
    d.age, d.sex,           // Age, Sex
    d.mobile,               // Mobile
    d.aadhar||'',           // Aadhar
    d.cert,                 // Certificate type
    d.amount||'',           // Amount
    payStatus,              // Payment status
    'Done'                  // Status
  ];
  const _cr=await shAppend(CFG.TABS.fc, row);
  if(!_cr||!_cr.success){toast('⚠️ Certificate NOT saved — check your connection and tap again',4500);return;}   // keep the form open (_fitPending stays) so nothing is lost
  if(!S.fitnessCerts) S.fitnessCerts=[];
  S.fitnessCerts.unshift({_session:true,id:row[0],ts:d.ts,first:d.first,last:d.last,age:d.age,sex:d.sex,mobile:d.mobile,aadhar:d.aadhar||'',cert:d.cert,amount:d.amount||'',payStatus,status:'Done'});
  haptic();
  const mv1=document.getElementById('mov-fitness');if(mv1)mv1.classList.remove('on');
  _fitPending=null;
  hideSpinner();toast(`✅ ${d.first} ${d.last} — ${d.cert} recorded`);
  // Go to analytics so user can immediately see the cert listed
  setTimeout(()=>{ S.period='today'; gotoTab('analytics'); }, 400);
}

function setMedMode(mode){
  S.medMode=mode;
  // Update option button styles
  ['clinic','appt','courier'].forEach(m=>{
    const btn=document.getElementById('med-opt-'+m);
    if(!btn)return;
    if(m===mode){
      btn.style.borderColor='var(--red)';
      btn.querySelector('div').style.color='var(--red)';
      btn.style.background='var(--redl)';
    } else {
      btn.style.borderColor='var(--border)';
      btn.querySelector('div').style.color='var(--text)';
      btn.style.background='#fff';
    }
  });

  const submitBtn=document.getElementById('add-submit');
  const bookBtn=submitBtn?.nextElementSibling;
  const courierFields=document.getElementById('med-courier-fields');

  if(mode==='clinic'){
    // Add to queue — here now
    if(submitBtn){submitBtn.style.display='block';submitBtn.style.opacity='1';submitBtn.disabled=false;submitBtn.textContent='Add to queue — here now';}
    if(bookBtn){bookBtn.style.display='block';bookBtn.style.opacity='0.4';bookBtn.disabled=true;}
    if(courierFields)courierFields.style.display='none';
    const cb1=document.getElementById('add-courier-btn');if(cb1)cb1.style.display='none';
  } else if(mode==='appt'){
    // Book collection appointment
    if(submitBtn){submitBtn.style.display='block';submitBtn.style.opacity='0.4';submitBtn.disabled=true;}
    if(bookBtn){bookBtn.style.display='block';bookBtn.style.opacity='1';bookBtn.disabled=false;bookBtn.textContent='Book collection appointment';}
    if(courierFields)courierFields.style.display='none';
    const cb2=document.getElementById('add-courier-btn');if(cb2)cb2.style.display='none';
  } else if(mode==='courier'){
    // Courier — both queue/appt greyed out
    if(submitBtn){submitBtn.style.display='block';submitBtn.style.opacity='0.4';submitBtn.disabled=true;}
    if(bookBtn){bookBtn.style.display='block';bookBtn.style.opacity='0.4';bookBtn.disabled=true;}
    if(courierFields)courierFields.style.display='block';
    const courierBtn=document.getElementById('add-courier-btn');
    if(courierBtn)courierBtn.style.display='block';
    // Set default dispatch date to tomorrow
    const dateEl=document.getElementById('med-courier-date');
    if(dateEl&&!dateEl.value)dateEl.value=todayStr(1);
  }
}

async function confirmCourier(){
  const first=(document.getElementById('a-first')?.value||'').trim();
  const mob=(document.getElementById('a-mob')?.value||'').trim();
  const med=(document.getElementById('a-med')?.value||'').trim();
  const addr=(document.getElementById('med-courier-addr')?.value||'').trim();
  const dispatchDate=(document.getElementById('med-courier-date')?.value)||todayStr(1);
  const paid=parseInt(String(document.getElementById('med-courier-paid')?.value||'').replace(/[^\d]/g,''))||0;   // payment already received for the medicine (0 = still to collect)

  const showAErr=(msg,focusId)=>{
    const e=document.getElementById('a-err');
    if(e){e.textContent=msg;e.style.display='block';}
    document.getElementById(focusId)?.focus();
  };
  if(!first){showAErr('Please enter patient name','a-first');return;}
  if(!addr){showAErr('Please enter courier address','med-courier-addr');return;}

  showSpinner();
  const last=(document.getElementById('a-last')?.value||'').trim();
  const _cdK=[first,mob,dispatchDate,addr,med].join('|');if(S._cdKey!==_cdK){S._cdKey=_cdK;S._cdAid=uid();S._cdTid=uid();}
  const aid=S._cdAid;
  const reason=`Medicine courier: ${med||'prescription'}`;
  const bookedAt=nowTs();

  // 1) the dispatch appointment — checked: if it cannot be saved, NOTHING is recorded and the form stays open
  const row=[aid,bookedAt,first,last,mob,addr,dispatchDate,'11:00',reason,'Clinic','Booked','','No','',S.addSrc];   // 15 columns, same layout as a normal booking (a missing ConfirmationHistory cell used to shift CheckedIn/LinkedVisit/Source one column left)
  // ledger row: H = amount received, J = when it was confirmed, K = status. (The courier's own charge is never recorded: the patient pays it directly.)
  const _cdLedger=[aid,bookedAt,first,last,mob,med||'prescription','Courier',paid||'',`Courier to: ${addr} · dispatch ${dispatchDate}`,paid?bookedAt:'',paid?'Received':'To collect'];
  // ONE task: due the day before dispatch (or today if that has passed), stays visible until resolved
  const _pd=new Date(dispatchDate+'T00:00:00');_pd.setDate(_pd.getDate()-1);
  const _pds=_pd.getFullYear()+'-'+String(_pd.getMonth()+1).padStart(2,'0')+'-'+String(_pd.getDate()).padStart(2,'0');
  const _cdDue=_pds>todayStr(0)?_pds:todayStr(0);
  const _cdDetail=`Dispatch ${fmtDateSh(dispatchDate)}: ${med||'prescription'} → ${addr} · ${paid?'payment ₹'+paid.toLocaleString('en-IN')+' received':'payment to be collected before dispatch'}`;
  const _cdTask=[S._cdTid||uid(),nowTs(),_cdDue,'Courier payment',(first+(last?' '+last:'')).trim(),mob,_cdDetail,'Pending','Both',aid,'',0,'','','No',0,''];
  const _ar=await shAppend(CFG.TABS.a,row,{follow:[{tab:CFG.TABS.m,row:_cdLedger},{tab:CFG.TABS.t,row:_cdTask}]});
  if(!_ar||!_ar.success){hideSpinner();showAErr('⚠️ Could not save the courier booking — check your connection and tap again',null);return;}
  S._cdAid=null;S._cdKey=null;S._cdTid=null;
  S.appointments.push({id:aid,rowIdx:_ar.rowIdx||0,bookedAt,first,last,mobile:mob,location:addr,date:dispatchDate,slot:'11:00',
    reason,bookedBy:'Clinic',status:'Booked',history:[],checkedIn:false,_session:true,source:'Medicine',type:'Courier'});

  // 2) the medicine ledger — every courier dispatch is recorded in MedicineCollection (CollectedBy = Courier).
  //    Ledger rows are not clinic visits: loadAll() skips CollectedBy=Courier, so analytics are unaffected.
  const _lr=await shAppend(CFG.TABS.m,_cdLedger);
  (S.courierPay=S.courierPay||[]).push({id:aid,rowIdx:(_lr&&_lr.rowIdx)||0,first,last,mobile:mob,med:med||'prescription',amount:paid,notes:_cdLedger[8],paidOn:paid?bookedAt:'',ts:bookedAt,status:paid?'Received':'To collect'});
  if(paid&&window.syncPatientRow)syncPatientRow({mobile:mob,first,last,location:''});      // paid in advance: the person is on the Patients list now

  // 3) reminder task for dispatch day
  const task={
    _session:true,id:_cdTask[0],rowIdx:0,createdAt:_cdTask[1],due:_cdTask[2],
    type:'Courier payment',name:(first+(last?' '+last:'')).trim(),mobile:mob,
    detail:_cdDetail,
    status:'Pending',linkedAppt:aid,linkedVisit:'',retryCount:0,actionHistory:'',resolvedAt:'',
    carriedOver:false,daysOverdue:0,calledAt:''
  };
  S.tasks.push(task);
  shAppend(CFG.TABS.t,[task.id,task.createdAt,task.due,task.type,task.name,task.mobile,task.detail,task.status,'Both',task.linkedAppt,'',0,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)task.rowIdx=r.rowIdx;});

  haptic();
  toast((_lr&&_lr.success)?`✅ Courier booked — ${first} · dispatch ${fmtDateSh(dispatchDate)}${paid?' · ₹'+paid.toLocaleString('en-IN')+' payment recorded':' · payment to be collected'}`:`⚠️ Courier booked, but the medicine-ledger entry was NOT saved — tell the admin`,4200);
  goBack();
  setTimeout(()=>renderAll(),100);
}

function openEditM(pid){
  const p=S.patients.find(x=>x.id===pid);if(!p)return;
  _uid=pid;S.editPid=pid;   // saveEdit() reads S.editPid, which was never set, so Save silently did nothing
  document.getElementById('edit-title').textContent=`Edit — ${p.first} ${p.last}`;
  document.getElementById('edit-first').value=p.first||'';
  document.getElementById('edit-last').value=p.last||'';
  document.getElementById('edit-mob').value=p.mobile||'';
  document.getElementById('edit-loc').value=p.location||'';
  document.querySelectorAll('#edit-sex .to').forEach(b=>b.classList.toggle('on',b.dataset.v===(p.sex||'')));
  document.getElementById('edit-age').value=p.age||'';
  const _vf=p.tab===CFG.TABS.c;document.getElementById('edit-visit-fields').style.display=_vf?'block':'none';
  document.getElementById('edit-cc').value=p.complaint||'';document.getElementById('edit-notes').value=p.notes||'';document.getElementById('edit-meds').value=p.doctorNote||'';
  document.getElementById('edit-err').style.display='none';
  document.getElementById('edit-mov').classList.add('on');
  setTimeout(()=>{const sc=document.querySelector('#edit-mov .mcnt');if(sc)sc.scrollTop=0;},30);
}

async function saveEdit(){
  const p=S.patients.find(x=>x.id===S.editPid);if(!p)return;
  const first=document.getElementById('edit-first').value.trim();const last=document.getElementById('edit-last').value.trim();
  const mob=document.getElementById('edit-mob').value.trim();const loc=document.getElementById('edit-loc').value.trim();
  const eeErr=document.getElementById('edit-err');
  if(eeErr)eeErr.style.display='none';
  const showEeErr=(msg,focusId)=>{if(eeErr){eeErr.textContent=msg;eeErr.style.display='block';}document.getElementById(focusId)?.focus();};
  if(!first.trim()||!last.trim()){showEeErr('First and last name cannot be empty','ep-first');return;}
  if(mob&&mob.length!==10){showEeErr('Mobile must be exactly 10 digits','ep-mob');return;}
  const _sex=document.querySelector('#edit-sex .to.on')?.dataset.v||'',_age=(document.getElementById('edit-age').value||'').trim();
  if(_age&&(!/^\d{1,3}$/.test(_age)||parseInt(_age)>120)){showEeErr('Age must be a whole number from 0 to 120 (or leave it empty)','edit-age');return;}
  p.first=first;p.last=last;p.mobile=mob;p.location=loc;
  if(p.rowIdx){const cm={C:first,D:last,E:mob};if(p.tab!==CFG.TABS.m)cm.F=loc;
    if(p.tab===CFG.TABS.c){p.sex=_sex;p.age=_age;p.complaint=document.getElementById('edit-cc').value.trim();p.notes=document.getElementById('edit-notes').value.trim();p.doctorNote=document.getElementById('edit-meds').value.trim();
      Object.assign(cm,{H:p.complaint,I:p.notes,K:p.doctorNote,S:_sex,T:_age});}
    await shPutRow(p.tab,p.rowIdx,cm);}   // in MedicineCollection column F is MedicineDetails, not Location
  calcRepeat();haptic();
  toast(`✅ ${p.first} ${p.last} updated`);
  closeM('edit-mov');
  if(document.getElementById('scr-p360').classList.contains('on'))showP360(p.id);
  renderAll();
}