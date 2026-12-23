// 06-HOME.JS


function renderHome(){
  const el=document.getElementById('home-cnt');if(!el)return;
  const today=todayStr();
  const yesterday=yesterdayStr();
  // Day toggle header
  let h=`<div class="day-toggle">
    <button class="dt-btn${S.homeView==='today'?' on':''}" onclick="S.homeView='today';renderHome()">Today</button>
    <button class="dt-btn${S.homeView==='yesterday'?' on':''}" onclick="S.homeView='yesterday';renderHome()">Yesterday</button>
  </div>`;
  if(S.homeView==='yesterday'){
    const ydStart=new Date(yesterday);const ydEnd=new Date(yesterday);ydEnd.setDate(ydEnd.getDate()+1);const ypts=S.patients.filter(p=>{try{const d=parseTs(p.ts);return d>=ydStart&&d<ydEnd}catch(e){return false}});
    const ydone=ypts.filter(p=>p.status==='Done'||p.status==='Checked Out');
    const yrev=ypts.reduce((s,p)=>s+(parseFloat(p.amount)||0),0);
    const ynew=ypts.filter(p=>!p.isRepeat).length;
    const yrpt=ypts.filter(p=>p.isRepeat).length;
    const ypaid=ypts.filter(p=>p.paymentCollected).length;
    if(!ypts.length){
      el.innerHTML=h+`<div class="empty"><div class="empty-ic" style="font-size:40px;color:var(--texts)"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div><p>No patients recorded yesterday.</p></div>`;
      return;
    }
    h+=`<div class="yday-stat">
      <div class="ys"><div class="ys-n">${ypts.length}</div><div class="ys-l">Total patients</div></div>
      <div class="ys"><div class="ys-n" style="color:var(--greend)">₹${yrev.toLocaleString('en-IN')}</div><div class="ys-l">Revenue</div></div>
      <div class="ys"><div class="ys-n" style="color:var(--blue)">${ynew}</div><div class="ys-l">New patients</div></div>
      <div class="ys"><div class="ys-n" style="color:var(--greend)">${yrpt}</div><div class="ys-l">Repeat patients</div></div>
      <div class="ys"><div class="ys-n">${ydone.length}</div><div class="ys-l">Completed</div></div>
      <div class="ys"><div class="ys-n" style="color:var(--greend)">${ypaid}</div><div class="ys-l">Payments done</div></div>
    </div>
    <div class="sl">Yesterday's patients (${ypts.length})</div>`;
    ypts.forEach(p=>{h+=homeCard(p);});
    el.innerHTML=h;
    return;
  }
  // ── TODAY VIEW (original) ──
  const arriving=S.appointments.filter(a=>a.date===today&&!a.checkedIn&&a.status!=='Cancelled'&&a.status!=='Completed'&&!isCourier(a));
  const pendingPay=todayPatients().filter(p=>(p.status==='Done'||p.status==='Checked Out')&&p.amount&&!p.paymentCollected);
  h+=`<div class="wh">
    <button class="wh-btn" onclick="showAddForm('consultation')"><div class="wh-ic" style="background:#FEF0EF;color:#C0392B"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg></div><div class="wh-label">Consultation</div><div class="wh-sub">New complaint or follow-up</div></button>
    <button class="wh-btn" onclick="showAddForm('inquiry')"><div class="wh-ic" style="background:#EEF2FC;color:#1A3A8F"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z"/></svg></div><div class="wh-label">Inquiry</div><div class="wh-sub">Question or callback</div></button>
    <button class="wh-btn" onclick="showStock()"><div class="wh-ic" style="background:#F0FDF4;color:#16A34A"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14l-5-5 1.41-1.41L12 14.17l7.59-7.59L21 8l-9 9z"/></svg></div><div class="wh-label">Stock</div><div class="wh-sub">${window.stockHomeSub?stockHomeSub():'Medicines &amp; stock'}</div></button>
    <button class="wh-btn" onclick="showFitnessForm()"><div class="wh-ic" style="background:#FFFBEB;color:#D97706"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg></div><div class="wh-label">Certificate</div><div class="wh-sub">Fitness / sickness</div></button>
  </div>`;
  if(arriving.length){
    h+=`<div class="sl">Arriving today (${arriving.length})</div>`;
    arriving.forEach(a=>{
      const isRpt=a.mobile?S.patients.some(p=>p.mobile===a.mobile):false;
      h+=`<div class="qc">
        <div class="qc-top"><div><span class="badge b-blue">📅 ${CFG.SL[a.slot]||a.slot}</span> <span class="badge ${isRpt?'b-red':'b-blue'}">${isRpt?'⚠️ Repeat':'New'}</span>
        <div class="qc-name" style="margin-top:5px">${escH(a.first)} ${escH(a.last)}</div>
        <div class="qc-meta">${escH(a.reason)}${a.mobile?' · '+a.mobile:''}</div></div>
        <span class="badge ${a.status==='Confirmed'?'b-green':'b-amber'}">${a.status}</span></div>
        <button class="qc-btn qcb-red" onclick="checkInAppt('${a.id}')">Check in → queue</button>
      </div>`;
    });
  }
  if(pendingPay.length){
    h+=`<div class="sl">Payment pending (${pendingPay.length})</div>`;
    pendingPay.forEach(p=>{
      h+=`<div class="qc" onclick="showP360('${p.id}')">
        <div class="qc-top">
          <div>
            <div class="qc-name">${escH(p.first)} ${escH(p.last)}</div>
            <div class="qc-meta">${escH(p.complaint)}${escH(p.doctorNote)?' · '+escH(p.doctorNote):''}</div>
          </div>
          <span class="badge b-amber">${fmtRev(p.amount)}</span>
        </div>
        <button class="qc-btn qcb-green" onclick="event.stopPropagation();openUpdateM('${p.id}')">Record payment →</button>
      </div>`;
    });
  }
  const tp=todayPatients();
  const active=tp.filter(p=>p.status!=='Done'&&p.status!=='Checked Out');
  const done=tp.filter(p=>p.status==='Done'||p.status==='Checked Out');
  if(active.length||done.length){
    h+=`<div class="sl">Queue · ${tp.length} patients today</div>`;
    active.forEach(p=>{h+=homeCard(p)});
    if(done.length){h+=`<div class="sl">Done today (${done.length})</div>`;done.forEach(p=>{h+=homeCard(p)})}
  } else if(!arriving.length&&!pendingPay.length){
    h+=`<div class="empty"><div class="empty-ic">🪑</div><p>No patients yet today.<br>Use the buttons above to add one.</p></div>`;
  }
  el.innerHTML=h;
}

function homeCard(p){
  const sc={Waiting:'b-amber','Call In':'b-blue','In Room':'b-green',Done:'b-grey','Checked Out':'b-grey'}[p.status]||'b-grey';
  let acts='';
  if(p.status==='Done'&&p.amount&&!p.paymentCollected)
    acts=`<button class="qc-btn qcb-green" onclick="event.stopPropagation();openUpdateM('${p.id}')">Record payment →</button>`;
  return`<div class="qc ${p.status==='Call In'?'ci':p.status==='In Room'?'ir':p.status==='Done'||p.status==='Checked Out'?'dn':''}" onclick="showP360('${p.id}')">
    <div class="qc-top">
      <div>
        ${p.isAppt&&p.apptTime?`<span class="badge b-blue" style="margin-bottom:4px;display:inline-flex">📅 ${CFG.SL[p.apptTime]||p.apptTime}</span><br>`:''}
        <div class="qc-name">${escH(p.first)} ${escH(p.last)}</div>
        <div class="qc-meta">${escH([p.complaint,p.location].filter(Boolean).join(' · '))}</div>
      </div>
      <span class="badge ${sc}">${p.status==='Checked Out'?'Done':p.status}</span>
    </div>
    ${p.doctorNote?`<div class="qc-note">${escH(p.doctorNote)}</div>`:''}
    ${acts}
  </div>`;
}

function showAddForm(type,prefillMob='',isFollowup=false){
  if(type==='followup'||(type==='medicine'&&!window.__legacyMedicine)){isFollowup=true;type='consultation';}     // (window.__legacyMedicine is a TEST-ONLY switch so the old-record logic can still be exercised; it is never set in the real app)     // there is no separate "medicine" visit any more: a request for medicine is a follow-up consultation
  const addScr=document.getElementById('scr-add');
  if(addScr){const sc=addScr.querySelector('.cnt');if(sc)setTimeout(()=>sc.scrollTop=0,10);}
  S.addType=type;S.addSrc='';S._manualTypeChoice=false;S._addVid=null;S._addKey=null;S._addTid=null;
  {const _cp=document.getElementById('med-courier-paid');if(_cp)_cp.value='';}   // a payment amount must never carry over from the previous courier booking
    {const _sb=document.getElementById('add-submit'),_bb=document.getElementById('add-book-btn');   // medicine Courier/Appointment modes used to leave these disabled for the NEXT form
     if(!window.__addLbl)window.__addLbl={s:_sb&&_sb.textContent,b:_bb&&_bb.textContent};
     if(_sb){_sb.disabled=false;_sb.style.opacity='1';_sb.textContent=window.__addLbl.s;}
     if(_bb){_bb.disabled=false;_bb.style.opacity='1';_bb.textContent=window.__addLbl.b;}}
  // Reset all form fields on every open
  ['a-first','a-last','a-mob','a-loc','a-cc','a-q','a-med','a-notes'].forEach(id=>{
    const el=document.getElementById(id);
    if(el){el.value='';el.readOnly=false;el.style.opacity='1';}
  });
  const errEl=document.getElementById('a-err');if(errEl)errEl.style.display='none';
  const srchEl=document.getElementById('add-pt-srch');if(srchEl)srchEl.value='';
  const srchRes=document.getElementById('add-pt-results');if(srchRes)srchRes.innerHTML='';
  // Hide any previous patient banner
  const prevBanner=document.getElementById('consult-pt-banner');
  if(prevBanner)prevBanner.style.display='none';
  const titles={consultation:S.isFollowup?'Add Follow-up':'Add Patient',inquiry:'Add Inquiry',medicine:'Medicine Collection'};
  const addHdr=document.getElementById('add-hdr');
  const addBc=document.getElementById('add-bc');
  const addTitle=document.getElementById('add-title');
  if(addTitle)addTitle.textContent=titles[type]||'Add Patient';
  if(addBc)addBc.innerHTML=`<span onclick="goBack()">Home</span> › <span>${titles[type]||'Add Patient'}</span>`;
  // Show/hide fields based on type
  const ag=id=>document.getElementById(id);
  if(ag('ag-visit-type'))ag('ag-visit-type').style.display=(type==='consultation')?'block':'none';
  if(ag('ag-cc'))ag('ag-cc').style.display=(type==='consultation')?'block':'none';
  if(ag('ag-q'))ag('ag-q').style.display=type==='inquiry'?'block':'none';
  // Show log-only button for inquiry, hide for others
  const logBtn=document.getElementById('add-log-btn');
  const bookBtn2=document.getElementById('add-book-btn');
  const submitBtn2=document.getElementById('add-submit');
  if(type==='inquiry'){
    if(logBtn)logBtn.style.display='block';
    if(submitBtn2)submitBtn2.textContent='Add to queue — here now';
    if(bookBtn2)bookBtn2.textContent='Book appointment instead';
  } else {
    if(logBtn)logBtn.style.display='none';
  }
  if(ag('ag-med'))ag('ag-med').style.display=type==='medicine'?'block':'none';
  if(type==='medicine'){
    S.medMode='clinic';
    setTimeout(()=>setMedMode('clinic'),50);
    // Show new patient note below search
    setTimeout(()=>{
      let note=document.getElementById('med-new-pt-note');
      if(!note){
        note=document.createElement('div');
        note.id='med-new-pt-note';
        note.style.cssText='background:var(--bluel);border:1px solid var(--bluem);border-radius:var(--r);padding:10px 12px;font-size:12px;color:var(--blue);margin-bottom:12px';
        note.innerHTML='<strong>New patient?</strong> Fill name, mobile and source below — details saved permanently to database for future visits.';
        const ptSearch=document.getElementById('add-pt-search-wrap');
        if(ptSearch)ptSearch.insertAdjacentElement('afterend',note);
      } else {
        note.style.display='block';
      }
    },30);
  } else {
    const note=document.getElementById('med-new-pt-note');
    if(note)note.style.display='none';
  }
  // Source: show for consultation (not followup) and medicine; hide for inquiry
  const srcEl=document.querySelector('#a-src')?.closest('.fg');
  if(srcEl)srcEl.style.display=(type==='medicine'||(type==='consultation'&&!S.isFollowup))?'block':'none';
  // Patient type toggle: always hidden — derived automatically
  if(ag('ag-pt'))ag('ag-pt').style.display='none';
  // Medicine mode
  const medWrap=ag('med-mode-wrap');
  if(medWrap)medWrap.style.display=type==='medicine'?'block':'none';
  // Button labels — set after S.isFollowup is finalised
  const btn=document.getElementById('add-submit');
  if(btn)btn.textContent='';
  // Patient search wrap: always show
  const ptSearch=document.getElementById('add-pt-search-wrap');
  if(ptSearch)ptSearch.style.display='block';
  // Clear form
  ['a-first','a-last','a-mob','a-loc','a-cc','a-q','a-med','a-notes'].forEach(id=>{
    const el=ag(id);if(el)el.value='';
  });
  if(ag('a-err'))ag('a-err').style.display='none';
  if(ag('a-rpt'))ag('a-rpt').style.display='none';
  if(ag('add-pt-results'))ag('add-pt-results').innerHTML='';
  if(ag('add-pt-srch'))ag('add-pt-srch').value='';
  // Reset visit type toggle to "New complaint"
  S.isFollowup=isFollowup||(type==='followup');
  const tgVT=document.getElementById('tg-visit-type');
  if(tgVT){
    tgVT.querySelectorAll('.to').forEach((b,i)=>{
      b.classList.toggle('on', S.isFollowup ? i===1 : i===0);
    });
  }
  renderSrcOpts('a-src-sel','addSrc');
  if(btn)btn.textContent=S.isFollowup?'Add follow-up to queue':'Add to queue — here now';
  if(prefillMob){
    if(ag('a-mob'))ag('a-mob').value=prefillMob;
    setTimeout(()=>chkRpt(),50);
  }
  pushScr('scr-add');
  // Briefing section colours
  const srcElWrap=document.querySelector('.pt-search-wrap');
  if(srcElWrap&&S.isFollowup)srcElWrap.style.background='var(--greyl)';
  else if(srcElWrap)srcElWrap.style.background='var(--amberl)';
}

function showAddFormPrefill(type,mob,first,last,isFollowup){
  showAddForm(type,mob,isFollowup||false);
  setTimeout(()=>{
    const f=document.getElementById('a-first');if(f&&first)f.value=first;
    const l=document.getElementById('a-last');if(l&&last)l.value=last;
    const m=document.getElementById('a-mob');if(m&&mob)m.value=mob;
  },50);
}

function selAddType(val, manual=true){
  // Toggle active button
  document.querySelectorAll('#tg-visit-type .to').forEach(b=>b.classList.toggle('on',b.dataset.v===val));
  S.isFollowup = (val==='followup');
  if(manual) S._manualTypeChoice=true; // user explicitly chose — don't auto-override
  // Update placeholder and submit button text
  const ccEl=document.getElementById('a-cc');
  if(ccEl) ccEl.placeholder = S.isFollowup ? 'e.g. Hairfall — month 2' : 'e.g. Hairfall, Back pain';
  const subBtn=document.getElementById('add-submit');
  if(subBtn) subBtn.textContent = S.isFollowup ? 'Add follow-up to queue' : 'Add to queue — here now';
  // Hide source field for follow-ups
  const srcEl=document.querySelector('.fg:has(#a-src)');
  if(srcEl) srcEl.style.display = S.isFollowup ? 'none' : 'block';
  // If a patient is already selected, update complaint field accordingly
  const mob=document.getElementById('a-mob')?.value.trim();
  if(mob){
    const lastVisit=S.patients.filter(x=>x.mobile===mob).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts))[0];
    if(lastVisit){
      const ccEl=document.getElementById('a-cc');
      if(ccEl){
        if(S.isFollowup){
          autoCC(lastVisit.complaint||'');
          ccEl.placeholder='e.g. Hairfall — month 2';
        } else {
          autoCC(lastVisit.complaint||'');
          ccEl.placeholder=lastVisit.complaint?`Last visit: ${lastVisit.complaint}`:'e.g. Hairfall, Back pain';
        }
      }
    }
  }
}

function searchAddPatient(q){
  const res=document.getElementById('add-pt-results');
  if(!q||q.length<2){res.innerHTML='';return;}
  q=q.toLowerCase();
  const hits=S.patients.filter(p=>{
    const mob=String(p.mobile||'').replace(/\s/g,'');
    const name=(p.first+' '+p.last).toLowerCase();
    return mob.includes(q)||name.includes(q);
  });
  // one entry per PERSON (people can share a mobile number), keeping the most recent visit of each
  const seen={};const unique=[];
  hits.forEach(p=>{const k=(p.mobile||'')+'|'+pNameKey(p);if(!seen[k]){seen[k]=true;unique.push(p);}});
  if(!unique.length){res.innerHTML='<div class="pt-sr-row" style="color:var(--texts)">No matches found</div>';return;}
  res.innerHTML=unique.slice(0,5).map(p=>`
    <div class="pt-sr-row" onclick="fillAddPatient('${jsq(p.mobile)}','${jsq(p.id)}')">
      <div class="pt-sr-name">${escH(p.first)} ${escH(p.last)}</div>
      <div class="pt-sr-det">${p.mobile} · ${escH(p.location||'—')} · Last: ${(p.ts||'').split(',')[0]}</div>
    </div>`).join('');
}

function fillAddPatient(mobile,pid){
  // the person who was tapped (not just "whoever last used this mobile number")
  const _base=pid?S.patients.find(x=>x.id===pid):null;
  const _same=x=>_base?(String(x.mobile||'')===String(_base.mobile||'')&&pNameKey(x)===pNameKey(_base)):x.mobile===mobile;
  const p=S.patients.filter(_same).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts))[0];
  if(!p)return;
  document.getElementById('a-first').value=p.first||'';
  document.getElementById('a-last').value=p.last||'';
  document.getElementById('a-mob').value=p.mobile||'';
  const locEl=document.getElementById('a-loc');if(locEl)locEl.value=p.location||'';

  if(S.addType==='medicine'){
    // For medicine, unlock all fields by default for new patient entry
    ['a-first','a-last','a-mob','a-loc'].forEach(id=>{
      const el=document.getElementById(id);
      if(el){el.readOnly=false;el.style.opacity='1';}
    });
    const srcWrap=document.querySelector('.fg:has(#a-src)');if(srcWrap)srcWrap.style.display='none';
    const note=document.getElementById('med-new-pt-note');if(note)note.style.display='none';
    // Lock name/mobile/location — already confirmed via search
    ['a-first','a-last','a-mob','a-loc'].forEach(id=>{
      const el=document.getElementById(id);
      if(el){el.readOnly=true;el.style.opacity='0.65';}
    });
    // Note: for NEW medicine patients (no search result), fields stay editable
    // Locking only happens inside searchAddPatient when a patient IS selected
    // Show compact patient summary banner
    const visits=S.patients.filter(_same);
    const visitNum=visits.length;
    const lastDate=(visits[0]?.ts||'').split(',')[0];
    let banner=document.getElementById('med-pt-banner');
    if(!banner){
      banner=document.createElement('div');
      banner.id='med-pt-banner';
      banner.style.cssText='background:var(--greyl);border-radius:var(--r);padding:10px 12px;font-size:12px;margin-bottom:12px;border:0.5px solid var(--border)';
      const ptSearch=document.getElementById('add-pt-search-wrap');
      if(ptSearch)ptSearch.insertAdjacentElement('afterend',banner);
    }
    banner.style.display='block';
    banner.innerHTML=`<strong>${escH(p.first)} ${escH(p.last)}</strong> · ${p.mobile}${escH(p.location)?' · '+escH(p.location):''}<br><span style="color:var(--texts)">${visitNum} visit${visitNum>1?'s':''} · Last: ${lastDate}</span>`;
    // Auto-fill medicine field from last complaint
    const medEl=document.getElementById('a-med');
    const lastComplaint=visits[0]?.complaint||'';
    if(medEl)medEl.value=lastComplaint+(visitNum>1?` — visit ${visitNum}`:'');
    // Courier address hint
    const addrEl=document.getElementById('med-courier-addr');
    if(addrEl&&!addrEl.value&&p.location)addrEl.placeholder='e.g. '+p.location+' (enter full address)';
  } else {
    // Hide source for existing patients
    const srcWrap=document.querySelector('.fg:has(#a-src)');if(srcWrap)srcWrap.style.display='none';

    // Get all visits for this patient, sorted newest first
    const allVisits=S.patients.filter(_same).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts));
    const lastVisit=allVisits[0];
    const visitCount=allVisits.length;
    const lastDate=(lastVisit?.ts||'').split(',')[0];
    const lastComplaint=lastVisit?.complaint||'';
    const lastDrNote=lastVisit?.doctorNote||'';
    const lastNotes=(lastVisit&&lastVisit.type!=='Inquiry'?lastVisit.notes:'')||'';
    const _nEl=document.getElementById('a-notes');if(_nEl){_nEl.dataset.last=lastNotes;_nEl.placeholder=lastNotes?('Last given: '+lastNotes):'e.g. AA 200, His 30 — what the patient was last given';}

    // Always fill complaint from last visit (for BOTH follow-up and new complaint)
    // For follow-up: fill as-is (patient continuing same issue)
    // For new complaint: show as placeholder hint so staff can see last reason
    const ccEl=document.getElementById('a-cc');
    if(ccEl){
      if(S.isFollowup){
        autoCC(lastComplaint); // filled from the last visit; never over what was typed
      } else {
        autoCC(lastComplaint);
        ccEl.placeholder=lastComplaint?`Last visit: ${lastComplaint}`:'Enter chief complaint';
      }
    }

    // Show last visit info banner
    let ptBanner=document.getElementById('consult-pt-banner');
    if(!ptBanner){
      ptBanner=document.createElement('div');
      ptBanner.id='consult-pt-banner';
      ptBanner.style.cssText='background:var(--greyl);border-radius:var(--r);padding:10px 12px;font-size:12px;margin-bottom:12px;border:0.5px solid var(--border)';
      const srchWrap=document.getElementById('add-pt-search-wrap');
      if(srchWrap)srchWrap.insertAdjacentElement('afterend',ptBanner);
    }
    ptBanner.style.display='block';
    ptBanner.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div>
        <strong>${escH(p.first)} ${escH(p.last)}</strong> · ${p.mobile}${escH(p.location)?' · '+escH(p.location):''}
        <div style="color:var(--texts);margin-top:2px">${visitCount} visit${visitCount!==1?'s':''} · Last: ${lastDate}</div>
        ${lastComplaint?`<div style="color:var(--text);margin-top:3px;font-style:italic">Last complaint: ${escH(lastComplaint)}</div>`:''}
        ${lastDrNote?`<div style="color:var(--blue);margin-top:2px;font-size:11px">Dr note: ${escH(lastDrNote.substring(0,80))}${lastDrNote.length>80?'…':''}</div>`:''}
      </div>
      <span class="badge b-blue" style="flex-shrink:0;margin-left:8px">↩ Returning</span>
    </div>`;

    // Auto-toggle to follow-up for returning patients (unless user already chose manually)
    if(!S._manualTypeChoice){
      selAddType('followup', false); // false = not manual, won't lock further auto-changes
    }
  }
  document.getElementById('add-pt-results').innerHTML='';
  document.getElementById('add-pt-srch').value=p.first+' '+p.last;
  const _vCount=S.patients.filter(_same).length;
  toast(`✓ ${p.first}'s details loaded — ${_vCount} previous visit${_vCount!==1?'s':''}`);
}

async function submitAdd(){
  showSpinner();
  const first=document.getElementById('a-first').value.trim();
  const last=document.getElementById('a-last').value.trim();
  const mob=document.getElementById('a-mob').value.trim();
  const loc=document.getElementById('a-loc').value.trim();
  const dob='';                                      // date of birth is no longer collected
  const complaint=document.getElementById('a-cc').value.trim()||
    document.getElementById('a-q').value.trim()||
    document.getElementById('a-med').value.trim();
  const notes=document.getElementById('a-notes').value.trim();
  const sex=document.querySelector('#a-sex .to.on')?.dataset.v||'';
  const age=(document.getElementById('a-age')?.value||'').trim();
  const type=S.addType||'consultation';

  // Validation
  const showAErr=(msg,focusId)=>{
    const e=document.getElementById('a-err');
    if(e){e.textContent=msg;e.style.display='block';}
    document.getElementById(focusId)?.focus();
  };
  if(!first){hideSpinner();showAErr('Please enter first name','a-first');return;}
  if(age&&(!/^\d{1,3}$/.test(age)||parseInt(age)>120)){hideSpinner();showAErr('Age must be a whole number from 0 to 120 (or leave it empty)','a-age');return;}
  if(type==='inquiry'&&mob&&mob.length!==10){hideSpinner();showAErr('Mobile must be 10 digits','a-mob');return;}
  if((type==='consultation')&&!mob){          // a patient may prefer not to share a number: allowed, but only on purpose
    if(!S._noMobOK){hideSpinner();askNoMobile(()=>{S._noMobOK=true;submitAdd()});return;}
  }
  S._noMobOK=false;
  if(mob&&mob.length!==10){hideSpinner();showAErr('Mobile must be exactly 10 digits','a-mob');return;}
  if(type==='consultation'&&!complaint){hideSpinner();showAErr('Please enter the chief complaint','a-cc');return;}

  calcRepeat();
  const isRepeat=mob?S.patients.some(p=>p.mobile===mob):false;
  const ptype=isRepeat?'Repeat Patient':'New Patient';
  // the SAME form keeps the SAME id, so a retry after a lost reply cannot create a second patient
  const _addK=[type,first,mob,(document.getElementById('a-last')?.value||'').trim()].join('|');
  if(S._addKey!==_addK){S._addKey=_addK;S._addVid=uid();S._addTid=uid();}
  const vid=S._addVid;
  const ts=nowTs();
  const tab={consultation:CFG.TABS.c,inquiry:CFG.TABS.i,medicine:CFG.TABS.m}[type]||CFG.TABS.c;
  const visitType=S.isFollowup?'Followup':'Consultation';

  document.getElementById('a-sav').style.display='block';

  let row;
  if(type==='consultation'){
    row=[vid,ts,first,last,mob,loc,ptype,complaint,notes,'Waiting','','','',
      isRepeat?'⚠️ Repeat Patient':'','','',S.addSrc,dob,sex,age];
  } else if(type==='inquiry'){
    row=[vid,ts,first,last||'',mob,loc,complaint,'','No',notes,isRepeat?'⚠️ Repeat Patient':''];
  } else {
    // Medicine Collection — matches sheet schema: VisitID,Timestamp,FirstName,Surname,Mobile,MedicineDetails,CollectedBy,AmountCharged
    row=[vid,ts,first,last||'',mob,complaint||notes,loc||'Walk-in',''];
  }

  const _addTid=S._addTid||uid();
  const _follow=(type==='inquiry'&&mob)?[{tab:CFG.TABS.t,row:[_addTid,nowTs(),todayStr(1),'Inquiry callback',`${first} ${last||''}`.trim(),mob,complaint||'General inquiry','Pending','Both','',vid,0,'','','No',0,'']}]:[];
  const result=await shAppend(tab,row,{follow:_follow});
  document.getElementById('a-sav').style.display='none';
  if(!result||!result.success){hideSpinner();showAErr('⚠️ Could not save to the sheet — check your connection and tap again',null);return;}
  S._addVid=null;S._addKey=null;S._addTid=null;

  if(type==='inquiry'){
    S.patients.unshift({id:vid,rowIdx:(result&&result.rowIdx)||0,tab:CFG.TABS.i,ts,first,last:last||'',
      mobile:mob,location:loc,ptype:'Inquiry',complaint,notes,status:'Waiting',
      doctorNote:'',amount:'',followup:'',_session:true,isAppt:false,apptTime:'',
      source:S.addSrc,time:timeNow(),type:'Inquiry',paymentCollected:false,dob:''});
    calcRepeat();
    haptic(); toast('Inquiry added - '+first+' in queue');
    goBack(); setTimeout(()=>renderAll(),100); updateBadges();
  }

  if(type==='medicine'){
    // Add medicine to queue
    S.patients.unshift({
      id:vid,rowIdx:(result&&result.rowIdx)||0,tab,ts,first,last:last||'',
      mobile:mob,location:loc,ptype:ptype,complaint,notes,
      status:'Waiting',doctorNote:'',amount:'',followup:'',
      _session:true,isAppt:false,apptTime:'',source:S.addSrc,
      time:timeNow(),type:'Medicine',
      paymentCollected:false,dob
    });
    calcRepeat();
    syncPatientRow({mobile:mob,first,last,location:loc,complaint,ts,dob,source:S.addSrc});     // a new person who only collects medicine is on the Patients list from the moment they are queued
  }

  if(type==='consultation'){
    S.patients.unshift({
      id:vid,rowIdx:(result&&result.rowIdx)||0,tab,ts,first,last,
      mobile:mob,location:loc,ptype,complaint,notes,
      status:'Waiting',doctorNote:'',amount:'',followup:'',
      _session:true,
      isAppt:false,apptTime:'',source:S.addSrc,
      time:timeNow(),type:visitType,
      paymentCollected:false,dob,sex,age
    });
    // Inquiry callback handled in inquiry branch above
    haptic();
    const label=S.isFollowup?'Follow-up':'Consultation';
    hideSpinner();toast(`✅ ${label} added — ${first} in queue`);
    // Sync to Patients master tab
    syncPatientRow({mobile:mob,first,last,location:loc,complaint,ts,dob});
    calcRepeat();goBack();setTimeout(()=>renderAll(),100);
    // (no automatic 14-day reminder any more: a follow-up reminder exists only when the doctor picks a date at checkout, or sets one from the patient card)
  } else if(type==='inquiry'){
    // Push to local S.inquiries immediately
    if(!S.inquiries) S.inquiries=[];
    S.inquiries.unshift({
      id:vid, ts, first, _session:true, last:last||'', mobile:mob,
      location:loc, query:complaint, notes,
      status:'No', detail:complaint
    });
    // Create callback task if mobile provided
    if(mob){
      const cbTask={
        id:_addTid, createdAt:nowTs(), due:todayStr(1),
        type:'Inquiry callback',
        name:`${first} ${last||''}`.trim(),
        mobile:mob, detail:complaint||'General inquiry',
        status:'Pending', linkedAppt:'', linkedVisit:vid,
        retryCount:0, actionHistory:'', resolvedAt:'',
        carriedOver:false, daysOverdue:0, calledAt:''
      };
      cbTask._session=true;S.tasks.push(cbTask);
      shAppend(CFG.TABS.t,[cbTask.id,cbTask.createdAt,cbTask.due,cbTask.type,
        cbTask.name,cbTask.mobile,cbTask.detail,cbTask.status,
        'Both','',cbTask.linkedVisit,0,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)cbTask.rowIdx=r.rowIdx});
      haptic();
      toast(`✅ Inquiry logged — callback set for tomorrow · ${first}`);
    } else {
      haptic();
      toast(`📋 Inquiry logged — ${first}`);
    }
    goBack(); setTimeout(()=>renderAll(),100);
  } else {
    haptic();
    toast(`✅ Medicine collection logged — ${first||'Patient'}`);
    goBack();setTimeout(()=>renderAll(),100);
  }
  S.isFollowup=false;
}

function submitAddAsBooking(){
  S._pendingBkSrc=(S.addType==='medicine')?'Medicine':'';   // the next booking form is a MEDICINE collection
  const first=document.getElementById('a-first').value.trim();
  const mob=document.getElementById('a-mob').value.trim();
  if(!first){
    const err=document.getElementById('a-err');
    if(err){err.textContent='Please enter at least a first name';err.style.display='block';}
    hideSpinner();
    return;
  }
  // Capture ALL form data before navigating away
  const last=document.getElementById('a-last')?.value.trim()||'';
  const loc=document.getElementById('a-loc')?.value.trim()||'';
  const complaint=(document.getElementById('a-cc')?.value.trim()||document.getElementById('a-q')?.value.trim()||'');
  const dob='';
  // Medicine form: the "Ongoing Treatment / Medicine" box (a-med) was never read, so Reason came out blank
  const med=(document.getElementById('a-med')?.value||'').trim();
  const isMed=S.addType==='medicine';
  const reasonText=isMed?('Medicine collection'+(med?': '+med:'')):complaint;
  goBack();
  toast('📅 Opening booking form for '+first+'…');
  openApptBooking(todayStr(1),'');
  setTimeout(()=>{
    if(mob){
      // Try existing patient first (fills from DB)
      fillBookPatient(mob,todayStr(1),fuPidOf(mob,first+' '+(typeof last!=='undefined'?last:'')));
      // After fillBookPatient, also fill reason if it came from inquiry form
      setTimeout(()=>{
        const br=document.getElementById('bk-reason');
        if(br&&reasonText&&(isMed||!br.value))br.value=reasonText;
      },100);
    }
    // Always fill form fields — works for both new and returning patients
    const bf=document.getElementById('bk-first');if(bf&&!bf.value)bf.value=first;
    const bl=document.getElementById('bk-last');if(bl&&!bl.value)bl.value=last;
    const bm=document.getElementById('bk-mob');if(bm&&!bm.value)bm.value=mob;
    const bc=document.getElementById('bk-loc');if(bc&&!bc.value)bc.value=loc;
    const br=document.getElementById('bk-reason');if(br&&reasonText&&(isMed||!br.value))br.value=reasonText;
  },120);
}

async function submitAddLogOnly(){
  // Log inquiry with no follow-up action — no queue, no appointment
  const first=document.getElementById('a-first').value.trim();
  const mob=document.getElementById('a-mob').value.trim();
  const complaint=document.getElementById('a-q').value.trim()||document.getElementById('a-cc').value.trim();
  if(!first){
    const e=document.getElementById('a-err');
    if(e){e.textContent='Please enter a name';e.style.display='block';}
    return;
  }
  const _lgK=['log',first,mob].join('|');if(S._lgKey!==_lgK){S._lgKey=_lgK;S._lgVid=uid();}
  const vid=S._lgVid;
  const ts=nowTs();
  const row=[vid,ts,first,document.getElementById('a-last').value.trim(),mob,
    document.getElementById('a-loc').value.trim(),complaint,'','No',
    document.getElementById('a-notes').value.trim(),''];
  const _lr=await shAppend(CFG.TABS.i,row);
  if(!_lr||!_lr.success){const e2=document.getElementById('a-err');if(e2){e2.textContent='⚠️ Could not save — check your connection and tap again';e2.style.display='block';}return;}
  S._lgVid=null;S._lgKey=null;
  // Push to local state immediately
  if(!S.inquiries) S.inquiries=[];
  S.inquiries.unshift({
    id:vid, ts, first,
    last: document.getElementById('a-last').value.trim(),
    mobile: mob,
    location: document.getElementById('a-loc').value.trim(),
    query: complaint, notes: document.getElementById('a-notes')?.value.trim()||'',
    status:'No', detail: complaint
  });
  haptic();
  toast(`📋 Inquiry logged — ${first}`);
  goBack();
  setTimeout(()=>renderAll(),100);
}

function showNewPtOptions(mob,name){
  pushScr('scr-p360');
  const nameParts=(name||'').trim().split(' ');
  const prefillFirst=nameParts[0]||'';
  const prefillLast=nameParts.slice(1).join(' ')||'';
  document.getElementById('p360-name').textContent=name||'New patient';
  document.getElementById('p360-cnt').innerHTML=`<div style="text-align:center;padding:40px 20px"><div style="width:56px;height:56px;border-radius:50%;background:var(--greyl);display:flex;align-items:center;justify-content:center;margin:0 auto 14px;font-size:28px">👤</div><div style="font-size:16px;font-weight:700;margin-bottom:6px">New patient</div><div style="font-size:14px;color:var(--texts);margin-bottom:24px">No records found for <strong>${mob}</strong></div><div style="display:flex;flex-direction:column;gap:9px"><button class="btn br bfl" onclick="showAddFormPrefill('consultation','${mob}',prefillFirst,prefillLast)">Add as consultation patient</button><button class="btn bfl" style="background:var(--blue);color:#fff" onclick="openApptBooking(todayStr(1),'');setTimeout(()=>{const bf=document.getElementById('bk-first');const bl=document.getElementById('bk-last');const bm=document.getElementById('bk-mob');if(bf)bf.value=prefillFirst;if(bl)bl.value=prefillLast;if(bm)bm.value='${mob}';},80)">Book appointment</button><button class="btn bo bfl" onclick="showAddFormPrefill('inquiry','${mob}',prefillFirst,prefillLast)">Log as inquiry</button></div></div>`;
}