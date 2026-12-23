// 08-APPOINTMENTS.JS

function renderCalendar(){
  const el=document.getElementById('appts-cnt');if(!el)return;
  // Week strip (7 days) + a real "More" button that opens the calendar for any other date
  let wh='';const stripDays=[];
  const _add=(ymd,n)=>{const d=new Date(ymd+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  if(!S.calStart)S.calStart=todayStr(-1);                                    // the strip starts at YESTERDAY, so yesterday is one tap away; the arrows move it
  for(let i=0;i<7;i++){
    const d=_add(S.calStart,i);stripDays.push(d);
    const hasA=S.appointments.some(a=>a.date===d&&a.status!=='Cancelled');
    const isT=d===todayStr(),isSel=d===S.calDate;
    wh+=`<div class="cal-day${isT?' today':''}${isSel&&!isT?' sel':''}${hasA?' has':''}" onclick="selCalD('${d}')">
      <div class="cal-dn">${new Date(d+'T12:00:00').toLocaleDateString('en-IN',{weekday:'short'})}</div>
      <div class="cal-num">${new Date(d+'T12:00:00').getDate()}</div>
    </div>`;
  }
  const cw=document.getElementById('cw');
  // the More button is built ONCE and never rebuilt, so a background refresh cannot close the calendar while it is open
  if(!document.getElementById('cal-more')||!document.getElementById('cw-days')){
    cw.innerHTML='<div class="cal-day" id="cal-prev" role="button" tabindex="0" aria-label="Earlier days" title="Earlier days" onclick="calShift(-7)" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();calShift(-7)}"><div class="cal-dn" style="font-size:9px">&nbsp;</div><div class="cal-num" style="font-size:22px">‹</div></div>'
      +'<div id="cw-days" style="display:contents"></div>'
      +'<div class="cal-day" id="cal-next" role="button" tabindex="0" aria-label="Later days" title="Later days" onclick="calShift(7)" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();calShift(7)}"><div class="cal-dn" style="font-size:9px">&nbsp;</div><div class="cal-num" style="font-size:22px">›</div></div>'
      +'<div class="cal-day" id="cal-more" style="position:relative" role="button" tabindex="0" title="Pick any date" aria-label="Pick any date" onclick="openCalPicker()" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openCalPicker()}">'
      +'<div class="cal-dn" id="cal-more-lbl" style="font-size:9px">More</div>'
      +'<input type="date" id="cal-more-input" tabindex="-1" aria-hidden="true" style="position:absolute;left:50%;bottom:2px;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0" onchange="if(this.value)selCalD(this.value)">'
      +'<div class="cal-num" id="cal-more-num" style="font-size:16px">📅</div></div>';
  }
  document.getElementById('cw-days').innerHTML=wh;
  {
    const farSel=!!S.calDate&&stripDays.indexOf(S.calDate)<0;               // a date outside the 7-day strip is shown in the More button itself
    const mo=document.getElementById('cal-more'),inp=document.getElementById('cal-more-input');
    if(mo)mo.classList.toggle('sel',farSel);
    if(inp){inp.removeAttribute('min');inp.value=S.calDate||''}        // ANY date can be picked, past or future
    const lbl=document.getElementById('cal-more-lbl'),num=document.getElementById('cal-more-num');
    if(lbl)lbl.textContent=farSel?new Date(S.calDate+'T12:00:00').toLocaleDateString('en-IN',{month:'short'}):'More';
    if(num)num.textContent=farSel?String(new Date(S.calDate+'T12:00:00').getDate()):'📅';
  }
  // Slots — PLAIN TABLES, NO FANCY CSS
  const past=!!S.calDate&&S.calDate<todayStr();                              // a past day: everything that happened is shown (arrived, no-show, cancelled), read-only
  const live=past?S.appointments.filter(x=>x.date===S.calDate):S.appointments.filter(x=>x.date===S.calDate&&x.status!=='Cancelled'&&!x.checkedIn);
  function slotsHtml(slots,label){
    let h=`<div class="slot-section-hdr">${label}</div>`;
    slots.forEach(slot=>{
      const list=live.filter(x=>x.slot===slot);                      // ALL appointments in this slot (it used to show only the first, hiding the rest)
      list.forEach((a,i)=>{ h+=apptRow(a,i===0?(CFG.SL[slot]||slot):''); });
      if(!past&&!list.some(a=>!isCourier(a))){                       // a courier dispatch does not occupy the slot (and nothing can be booked in the past)
        h+=`<div class="slot-item" onclick="openBookM('','','','${S.calDate}','${slot}')">
          <div class="slot-t av" style="color:var(--blue);font-weight:600">${CFG.SL[slot]||slot}</div>
          <div class="slot-av" style="color:var(--blue);font-weight:500">+ Book</div>
          <div style="color:var(--blue)">›</div>
        </div>`;
      }
    });
    return (past&&h.indexOf('slot-item')<0)?'':h;                        // a past day shows only the parts of the day that had appointments
  }
  function apptRow(a,tlabel){
    const cls=a.status==='Confirmed'?'cf':'uc';
    return `<div class="slot-item" style="${a.status==='Cancelled'?'opacity:.55':''}" onclick="showApptDetail('${a.id}')">
          <div class="slot-t ${cls}">${tlabel}</div>
          <div class="slot-body"><div class="slot-n">${escH(a.first)} ${escH(a.last)}${isCourier(a)?' · 🚚 courier':''}</div><div class="slot-d">${escH(a.reason||'')}</div></div>
          <span class="slot-pill ${cls}">${a.status}</span>
        </div>`;
  }
  // anything on this day whose time is not in the two slot lists is shown too, so no appointment can ever be invisible
  const _known=new Set([...CFG.MS,...CFG.ES]);
  const _other=live.filter(x=>!_known.has(x.slot));
  const otherHtml=_other.length?`<div class="slot-section-hdr">Other / time not set</div>`+_other.map(a=>apptRow(a,a.slot&&/^\d\d:\d\d$/.test(a.slot)?a.slot:'?')).join(''):'';
  const _nd=(S.calDate?Math.round((new Date(S.calDate+'T12:00:00')-new Date(todayStr()+'T12:00:00'))/864e5):0);
  const _lbl=_nd===0?'Today':_nd===-1?'Yesterday':_nd===1?'Tomorrow':'';
  const head=S.calDate&&_nd!==0?`<div id="cal-headline" style="padding:8px 0 4px;font-size:13px;color:var(--texts)"><b>${new Date(S.calDate+'T12:00:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'short'})}</b>${_lbl?' · '+_lbl:''}${past?' · past day (read-only)':''} · <a href="#" style="color:var(--blue);font-weight:600" onclick="calToday();return false">Go to today</a></div>`:'';
  const empty=past&&!live.length?'<div class="empty" style="padding:26px;text-align:center;color:var(--texts)">No appointments on this day.</div>':'';
  el.innerHTML=`<div style="background:#fff;padding:0 16px 16px">${head}${empty}${slotsHtml(CFG.MS,'Morning · 11am–1pm')}${slotsHtml(CFG.ES,'Evening · 6:30pm–9pm')}${otherHtml}</div>`;
  updateDates();
}


// the confirmation call is due the DAY BEFORE the appointment (today, if the appointment is today or tomorrow)
function confirmDue(date){const d=new Date(String(date)+'T12:00:00');d.setDate(d.getDate()-1);const s=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return s<todayStr(0)?todayStr(0):s}
function selCalD(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(d||'')))return;S.calDate=d;renderCalendar()}
// move the day strip a week back / forward (the selected day stays selected)
function calShift(n){const d=new Date((S.calStart||todayStr(-1))+'T12:00:00');d.setDate(d.getDate()+n);S.calStart=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');renderCalendar()}
function calToday(){S.calStart=todayStr(-1);S.calDate=todayStr();renderCalendar()}
// opens the browser's calendar for the More button (explicitly: an invisible date field is not reliable on laptops and some phones)
function openCalPicker(){
  const i=document.getElementById('cal-more-input');if(!i)return;
  i.removeAttribute('min');
  try{if(typeof i.showPicker==='function'){i.showPicker();return}}catch(e){}
  try{i.style.pointerEvents='auto';i.focus();i.click();setTimeout(()=>{i.style.pointerEvents='none'},400)}catch(e){}
}


function openApptBooking(date, slot, prefillMob=''){
  S.bkSrc=S._pendingBkSrc||'';S._pendingBkSrc='';   // only the form opened straight from the Medicine form carries 'Medicine'
  S._bkAid=null;S._bkKey=null;S._bkTid=null;   // a new booking form is a new booking
  // Open booking form pre-filled with date+slot
  // Smart: if mobile entered and found → ask followup/medicine vs new consultation
  S.bkSlot=slot||'';
  const bkCnt=document.getElementById('book-mov-cnt');
  if(!bkCnt)return;
  const d=date||todayStr();
  bkCnt.innerHTML=`
    <h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:12px">Book appointment</h2>
    <button onclick="document.getElementById('book-mov').classList.remove('on')" style="position:absolute;top:14px;right:14px;background:none;border:none;font-size:20px;cursor:pointer;color:var(--texts);line-height:1;padding:4px">✕</button>
    <div class="fg">
      <label class="fl">Date</label>
      <div style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap">
        <button class='btn bo bsm bk-day-btn' onclick='setBkD(0)'>Today</button>
        <button class='btn bo bsm bk-day-btn' onclick='setBkD(1)'>Tomorrow</button>
        <button class='btn bo bsm bk-day-btn' onclick='setBkD(2)'>Day after</button>
      </div>
      <input class="fi" id="bk-date" type="date" min="${todayStr()}" value="${d}" 
        style="color-scheme:light" onchange="setBkDate(this.value)">
    </div>
    <div class="pt-search-wrap" style="margin-bottom:12px">
      <label>Search existing patient (or fill below for new)</label>
      <input class="fi" id="bk-srch" type="search" inputmode="text" autocomplete="off" autocapitalize="words"
        placeholder="Name or mobile…" data-date="${d}" oninput="searchBookPatientDebounced(this.value,this.dataset.date)">
      <div id="bk-srch-results"></div>
      <div id="bk-type-sugg" style="display:none"></div>
    </div>
    <div class="fg"><label class="fl">Morning slots (11am–1pm)</label><div class="slots" id="bk-m"></div></div>
    <div class="fg"><label class="fl">Evening slots (6:30pm–9pm)</label><div class="slots" id="bk-e"></div></div>
    <div class="fg"><label class="fl">First name * <span class="badge b-green" id="bk-repeat-badge" style="display:none;font-size:10px"></span></label><input class="fi" id="bk-first" type="text" enterkeyhint="next" placeholder="Type name or mobile to search…" autocomplete="off"></div>
    <div class="fg"><label class="fl">Surname</label><input class="fi" id="bk-last" type="text" enterkeyhint="next"></div>
    <div class="fg"><label class="fl">Mobile</label><input class="fi" id="bk-mob" type="tel" placeholder="10 digits"></div>
    <div class="fg"><label class="fl">Location</label><input class="fi" id="bk-loc" type="text" enterkeyhint="next" placeholder="Area"></div>
    <div class="fg"><label class="fl">Chief complaint / Reason</label><input class="fi" id="bk-reason" type="text" placeholder="e.g. Hairfall follow-up"></div>
    <div id="bk-err" class="alert al-r" style="display:none;margin-bottom:8px"></div>
    <button class="btn bp bfl" style="padding:14px;font-size:var(--fs-base)" onclick="confirmBook()">Confirm booking</button>
    <button class="btn bo bfl" style="margin-top:8px" onclick="closeM('book-mov')">Cancel</button>`;
  document.getElementById('book-mov').classList.add('on');
  setTimeout(()=>{
    const sc=document.querySelector('#book-mov .mcnt');
    if(sc){sc.scrollTop=0;}
    renderBkSlots(d);
    // Pre-select slot if passed
    if(slot)selBkSlot(slot);
  },30);
}

function searchBookPatient(q, date){
  const res=document.getElementById('bk-srch-results');
  if(!res||!q||q.length<2){if(res)res.innerHTML='';return;}
  q=q.toLowerCase();
  const hits=S.patients.filter(p=>{
    const mob=String(p.mobile||'').replace(/\s/g,'');
    const name=(p.first+' '+p.last).toLowerCase();
    return mob.includes(q)||name.includes(q);
  });
  const seen={};const unique=[];        // one entry per PERSON: people can share a mobile number
  hits.forEach(p=>{const k=(p.mobile||'')+'|'+pNameKey(p);if(!seen[k]){seen[k]=true;unique.push(p);}});
  if(!unique.length){res.innerHTML='<div class="pt-sr-row" style="color:var(--texts)">No matches</div>';return;}
  res.innerHTML=unique.slice(0,5).map(p=>`
    <div class="pt-sr-row" onclick="fillBookPatient('${jsq(p.mobile)}','${date}','${jsq(p.id)}')">
      <div class="pt-sr-name">${escH(p.first)} ${escH(p.last)}</div>
      <div class="pt-sr-det">${p.mobile} · ${escH(p.location||'—')} · Last: ${(p.ts||'').split(',')[0]}</div>
    </div>`).join('');
}

function fillBookPatient(mobile, date, pid){
  const _base=pid?S.patients.find(x=>x.id===pid):null;
  const _same=x=>_base?(String(x.mobile||'')===String(_base.mobile||'')&&pNameKey(x)===pNameKey(_base)):x.mobile===mobile;
  const p=S.patients.filter(_same).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts))[0];
  if(!p)return;
  document.getElementById('bk-first').value=p.first||'';
  document.getElementById('bk-last').value=p.last||'';
  document.getElementById('bk-mob').value=p.mobile||'';
  document.getElementById('bk-loc').value=p.location||'';
  document.getElementById('bk-reason').value=p.complaint||'';
  document.getElementById('bk-srch-results').innerHTML='';
  document.getElementById('bk-srch').value=p.first+' '+p.last;
  toast('✓ Filled from '+p.first+'\'s last visit');
  // Show visit type suggestion
  const reas=document.getElementById('bk-reason');
  const suggWrap=document.getElementById('bk-type-sugg');
  if(suggWrap){
    const visits=S.patients.filter(_same);
    const isRepeat=visits.length>1;
    suggWrap.innerHTML=isRepeat
      ?`<div class="alert al-b" style="margin-bottom:8px">Repeat patient · ${visits.length} visits · Last: ${(p.ts||'').split(',')[0]}</div>`
      :`<div class="alert al-g" style="margin-bottom:8px">New patient · First visit</div>`;
    suggWrap.style.display='block';
  }
}

async function confirmBook(){
  showSpinner();
  if(S._bookingInProgress){hideSpinner();return;}
  S._bookingInProgress=true;
  toast('📅 Booking…');
  const confirmBtn=document.querySelector('#book-mov button[onclick*="confirmBook"]');
  if(confirmBtn){confirmBtn.disabled=true;confirmBtn.textContent='Booking…';}
  const first=(document.getElementById('bk-first')?.value||'').trim();
  const last=(document.getElementById('bk-last')?.value||'').trim();
  const mob=(document.getElementById('bk-mob')?.value||'').trim();
  const loc=(document.getElementById('bk-loc')?.value||'').trim();
  const date=document.getElementById('bk-date')?.value||todayStr(1);
  const reason=(document.getElementById('bk-reason')?.value||'').trim();
  const errEl=document.getElementById('bk-err');
  if(!first){errEl.textContent='Please enter patient name';errEl.style.display='block';S._bookingInProgress=false;if(confirmBtn){confirmBtn.disabled=false;confirmBtn.textContent='Confirm booking';}return;}
  if(!date||!S.bkSlot){errEl.textContent='Please select date and time slot';errEl.style.display='block';S._bookingInProgress=false;if(confirmBtn){confirmBtn.disabled=false;confirmBtn.textContent='Confirm booking';}return;}
  if(mob&&mob.length!==10){errEl.textContent='Mobile must be 10 digits';errEl.style.display='block';S._bookingInProgress=false;if(confirmBtn){confirmBtn.disabled=false;confirmBtn.textContent='Confirm booking';}return;}
  if(date<todayStr()){errEl.textContent='Cannot book in the past';errEl.style.display='block';S._bookingInProgress=false;if(confirmBtn){confirmBtn.disabled=false;confirmBtn.textContent='Confirm booking';}return;}
  if(S.appointments.some(a=>a.date===date&&a.slot===S.bkSlot&&a.status!=='Cancelled'&&!isCourier(a)&&!a.checkedIn)){errEl.textContent='This slot is already booked';errEl.style.display='block';S._bookingInProgress=false;if(confirmBtn){confirmBtn.disabled=false;confirmBtn.textContent='Confirm booking';}return;}
  errEl.style.display='none';
  
  const _bkK=[first,last,mob,date,S.bkSlot].join('|');if(S._bkKey!==_bkK){S._bkKey=_bkK;S._bkAid=uid();S._bkTid=uid();}   // same form = same id, so a retry cannot double-book
  const aid=S._bkAid;const bookedAt=nowTs();
  const row=[aid,bookedAt,first,last,mob,loc,date,S.bkSlot,reason,'Clinic','Booked','','No','',S.bkSrc];
  const _tid=S._bkTid||uid();
  const _taskRow=[_tid,bookedAt,confirmDue(date),'Confirmation call',`${first} ${last}`.trim(),mob,`Confirm appt on ${fmtDateSh(date)} at ${S.bkSlot}`,'Pending','Both',aid,'',0,'','','No',0,''];
  const _r1=await shAppend(CFG.TABS.a,row,{follow:[{tab:CFG.TABS.t,row:_taskRow}]});   // if the booking has to be retried later, its reminder call is recreated with it
  if(!_r1||!_r1.success){errEl.textContent='⚠️ Could not save the booking — check your connection and tap Confirm again';errEl.style.display='block';S._bookingInProgress=false;if(confirmBtn){confirmBtn.disabled=false;confirmBtn.textContent='Confirm booking';}return;}
  S._bkAid=null;S._bkKey=null;S._bkTid=null;
  S.appointments.push({id:aid,rowIdx:_r1.rowIdx||0,bookedAt,first,last,mobile:mob,location:loc,date,slot:S.bkSlot,reason,bookedBy:'Clinic',status:'Booked',history:[],checkedIn:false,_session:true,source:S.bkSrc});
  const task={id:_tid,createdAt:bookedAt,due:confirmDue(date),type:'Confirmation call',name:`${first} ${last}`.trim(),mobile:mob,detail:`Confirm appt on ${fmtDateSh(date)} at ${S.bkSlot}`,status:'Pending',linkedAppt:aid,linkedVisit:'',retryCount:0,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:'',_session:true};
  S.tasks.push(task);
  const _tR=await shAppend(CFG.TABS.t,[task.id,task.createdAt,task.due,task.type,task.name,task.mobile,task.detail,task.status,'Both',task.linkedAppt,'',0,'','','No',0,'']);
  if(_tR?.rowIdx) task.rowIdx=_tR.rowIdx;
  
  const bookedSlot=S.bkSlot;
  haptic();
  closeM('book-mov');
  S.bkSlot='';
  S._bookingInProgress=false;
  S.calDate=date;
  renderAll();updateBadges();
  try{rsTaskDone(mob)}catch(e){}                 // a call that asked for a booking closes only now that it IS booked
  toast(`✅ Slot booked — ${first||'Patient'} · ${fmtDateSh(date)} at ${CFG.SL[bookedSlot]||bookedSlot||'—'}`);
  updateBadges(); if(S.tab==='briefing')renderBriefing();
}

function showApptDetail(aid){
  const a=S.appointments.find(x=>x.id===aid);if(!a)return;
  pushScr('scr-ad');
  document.getElementById('ad-title').textContent=`${a.first} ${a.last}`;
  document.getElementById('ad-bc').innerHTML=`<span onclick="goBack()">Appointments</span> › <span>${escH(a.first)} ${escH(a.last)}</span>`;
  
  const waC=a.mobile?waLink(a.mobile,`Hi ${escH(a.first)}! Confirming your appointment with '+CFG.NAME+' on ${fmtDateSh(a.date)} at ${CFG.SL[a.slot]||a.slot}. See you then! 📅`):'';
  const isCancelled=a.status==='Cancelled'||a.status==='No Show';
  const isToday=a.date===todayStr();
  const statusBadge=`<span class="badge ${a.status==='Confirmed'?'b-green':a.status==='Cancelled'||a.status==='No Show'?'b-grey':'b-amber'}">${a.status}</span>`;

  document.getElementById('ad-cnt').innerHTML=`
    <div style="background:#fff;border-radius:var(--rl);padding:16px;margin-bottom:10px;box-shadow:var(--sh)">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
        <div>
          <div style="font-size:17px;font-weight:700">${escH(a.first)} ${escH(a.last)}</div>
          <div style="font-size:13px;color:var(--texts)">${escH([a.location,a.reason].filter(Boolean).join(' · '))}</div>
        </div>
        ${statusBadge}
      </div>
      <div style="background:var(--bg);border-radius:var(--r);padding:12px;font-size:14px;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px"><span style="color:var(--texts)">Date</span><span style="font-weight:600">${fmtDate(a.date)}</span></div>
        <div style="display:flex;justify-content:space-between;margin-bottom:4px"><span style="color:var(--texts)">Time</span><span style="font-weight:600">${CFG.SL[a.slot]||a.slot}</span></div>
        <div style="display:flex;justify-content:space-between"><span style="color:var(--texts)">Reason</span><span style="font-weight:600">${escH(a.reason||'—')}</span></div>
      </div>

      ${isCancelled?`
        <div style="font-size:13px;color:var(--texts);margin-bottom:12px">
          ${a.status==='Cancelled'?'Appointment cancelled.':'Patient did not show up.'}
        </div>
        <button class="btn bbl bsm" onclick="updApptSt('${a.id}','Booked')">↩ Reactivate appointment</button>
      `:`
        <!-- Primary actions -->
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          ${a.mobile?`<a href="tel:${a.mobile}" class="btn br bsm" style="text-decoration:none">📞 ${fmtMob(a.mobile)}</a>`:''}
          ${a.mobile?`<button class="btn bred bsm" onclick="showCallOutcome('appt','${a.id}')">📋 Confirmation?</button>`:''}
          ${waC?`<a href="${waC}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px">
            <svg width="22" height="22" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg>
          </a>`:''}
        </div>

        ${isCourier(a)?courierDetailBlock(a):''}
        <!-- Call outcome dropdown — rendered by showCallOutcome() -->
        <div class="cc-outcome" id="cc-outcome-${a.id}"></div>
        <div id="nudge-btc-${a.id}"></div>

        <!-- Status actions -->
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          
          
          ${isToday&&!a.checkedIn&&!isCourier(a)?`<button class="btn br bsm" onclick="checkInAppt('${a.id}')">Check in → queue</button>`:''}
        </div>
      `}
    </div>
    ${a.mobile?trailHtml({first:a.first,last:a.last,mobile:a.mobile},3):''}
    ${a.mobile?`<button class="btn bbl bfl" onclick="showP360ByMob('${a.mobile}')">View full patient history</button>`:''}
    ${(isCancelled||a.checkedIn||a.status==='Completed')?'':`<div id="ad-more" style="margin-top:34px;padding-top:12px;border-top:1px dashed #cbd5e1">
      <div style="font-size:12px;color:var(--texts);margin-bottom:8px">More actions</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn bsm" style="background:transparent;border:1px solid #E3E8F3;color:#9A6212;font-weight:500" onclick="askApptAction('${a.id}','noshow')">Mark as no-show</button>
        <button class="btn bsm" style="background:transparent;border:1px solid #E3E8F3;color:#C0192A;font-weight:500" onclick="askApptAction('${a.id}','cancel')">Cancel appointment</button>
      </div>
    </div>`}`;
}

// The medicine ledger keeps one row per courier dispatch. When the dispatch is cancelled that row is marked so it never reads as a real dispatch;
// reactivating restores it. (Rows are never deleted: that would shift every row number the app tracks.)
async function markCourierLedger(a,cancelled){
  try{
    const v=await _readRaw(CFG.TABS.m);
    if(v===null){_netFail('⚠️ Could not reach the sheet to mark the medicine-ledger entry as cancelled — please update it by hand');return}
    let row=0;for(let i=1;i<v.length;i++){if(String(v[i][0])===String(a.id)){row=i+1;break}}
    if(!row)return;
    const cur=String(v[row-1][8]||''),base=cur.replace(/^CANCELLED · /,''),next=cancelled?('CANCELLED · '+base):base;
    if(next!==cur)await shPut(CFG.TABS.m,'I'+row,next,{rowId:a.id,who:((a.first||'')+' '+(a.last||'')).trim()});
  }catch(e){}
}

async function updApptSt(aid,st,opt){      // opt.stay = true: do NOT jump to the appointment screen (used by Briefing outcomes)
  showSpinner();
  const a=S.appointments.find(x=>x.id===aid);if(!a){hideSpinner();return;}
  // Safety rules (found by UAT):
  // 1) a patient who has already been checked in cannot be cancelled or marked as a no-show
  if((st==='Cancelled'||st==='No Show')&&(a.checkedIn||a.status==='Completed')){hideSpinner();toast('Already checked in — this appointment cannot be cancelled or marked as a no-show',4200);return;}
  // 2) reactivating must not double-book a slot someone else has taken in the meantime
  if(st==='Booked'&&(a.status==='Cancelled'||a.status==='No Show')&&!isCourier(a)&&S.appointments.some(x=>x.id!==aid&&x.date===a.date&&x.slot===a.slot&&x.status!=='Cancelled'&&!isCourier(x)&&!x.checkedIn)){hideSpinner();toast('⚠️ That time slot is now taken — use Reschedule instead',4200);return;}
  const prev=a.status;a.status=st;
  const setTask=(t,status)=>{t.status=status;t.resolvedAt=(status==='Pending')?'':nowTs();
    const w=()=>{if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,status);shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt);}};
    if(t.rowIdx)w();else if(t._rowP)t._rowP.then(w);};      // a task saved a moment ago may not know its row yet: wait for it
  if(isCourier(a)&&(st==='Cancelled'||(st==='Booked'&&prev==='Cancelled')))markCourierLedger(a,st==='Cancelled');
  // 3) a call about an appointment that no longer stands is closed, so Briefing stops asking staff to make it
  if(st==='Cancelled'||st==='No Show')S.tasks.filter(t=>t.linkedAppt===aid&&['Confirmation call','Courier payment','Courier payment review'].includes(t.type)&&t.status==='Pending').forEach(t=>setTask(t,'Cancelled'));
  // 4) reactivated (a mistake, or the patient is coming after all): withdraw the no-show follow-up and bring the confirmation call back
  if(st==='Booked'&&(prev==='Cancelled'||prev==='No Show')){
    S.tasks.filter(t=>t.linkedAppt===aid&&t.type==='No show'&&t.status==='Pending').forEach(t=>setTask(t,'Cancelled'));
    S.tasks.filter(t=>t.linkedAppt===aid&&['Confirmation call','Courier payment','Courier payment review'].includes(t.type)&&t.status==='Cancelled').forEach(t=>setTask(t,'Pending'));
  }
  if(st==='Confirmed'){   // confirming an appointment closes its confirmation-call task (in memory AND in the sheet)
    S.tasks.filter(t=>t.linkedAppt===aid&&t.type==='Confirmation call'&&t.status!=='Done').forEach(t=>{t.status='Done';t.resolvedAt=nowTs();if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,'Done');shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt);}});
  }
  if(!a.history)a.history=[];
  a.history.push({from:prev,to:st,at:nowTs()});
  if(a.rowIdx){shPut(CFG.TABS.a,`K${a.rowIdx}`,st);}
  if(st==='No Show'&&!S.tasks.some(t=>t.linkedAppt===a.id&&t.type==='No show'&&t.status==='Pending')){
    const task={id:uid(),createdAt:nowTs(),due:todayStr(0),type:'No show',name:`${a.first} ${a.last}`,mobile:a.mobile,detail:`Missed appt ${fmtDateSh(a.date)} ${a.slot}`,status:'Pending',linkedAppt:a.id,linkedVisit:'',retryCount:0,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
    S.tasks.push(task);
    task._rowP=shAppend(CFG.TABS.t,[task.id,task.createdAt,task.due,task.type,task.name,task.mobile,task.detail,task.status,'Both',task.linkedAppt,'',0,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)task.rowIdx=r.rowIdx;return r});
  }
  haptic();
  const msgs={'Confirmed':'✅ Appointment confirmed','No Show':'⚠️ Marked as no show','Cancelled':'❌ Appointment cancelled','Booked':'↩ Appointment reactivated'};
  hideSpinner();
  toast(msgs[st]||`Status updated to ${st}`);
  renderAll();updateBadges();
  if(!(opt&&opt.stay))showApptDetail(aid);
}

async function checkInAppt(aid){
  showSpinner();
  const a=S.appointments.find(x=>x.id===aid);if(!a)return;
  if(isCourier(a)){toast('This is a courier dispatch, not a clinic visit');return;}
  if(a.checkedIn){toast('Already checked in');return;}
  if(a.status==='Cancelled'){toast('Cannot check in — appointment was cancelled');return;}
  const _prevSt=a.status;a.checkedIn=true;a.status='Completed';
  haptic();
  // Optimistic — update UI immediately
  renderAll();updateBadges();
  hideSpinner();
  toast(`✅ ${a.first} ${a.last} checked in → added to queue`);
  if(a.rowIdx){shPut(CFG.TABS.a,`K${a.rowIdx}`,'Completed');shPut(CFG.TABS.a,`M${a.rowIdx}`,'Yes');}
  calcRepeat();
  if((a.source==='Medicine'&&!isCourier(a))||/^Medicine collection/i.test(a.reason||'')){return checkInMedicine(a,_prevSt);}     // a collection appointment is a MEDICINE visit (like "Add to queue"), not a consultation
  // Don't add to queue if already there (prevents duplicates)
  const alreadyInQueue=S.patients.some(p=>p.mobile===a.mobile&&
    (p.status==='Waiting'||p.status==='Call In'||p.status==='In Room'));
  if(alreadyInQueue){toast(`${a.first} is already in the queue`);return;}
  const isRepeat=a.mobile?S.patients.some(p=>p.mobile===a.mobile):false;
  const vid=a._vid||(a._vid=uid());const ts=nowTs();
  const row=[vid,ts,a.first,a.last,a.mobile,a.location||'',isRepeat?'Repeat Patient':'New Patient',a.reason||'Appointment visit','','Waiting','','','',isRepeat?'⚠️ Repeat Patient':'','Yes',a.slot,a.source||'','',(lastVisitOfPerson(a)||{}).sex||'',(lastVisitOfPerson(a)||{}).age||''];
  const _rc=await shAppend(CFG.TABS.c,row);
  if(!_rc||!_rc.success){a.checkedIn=false;a.status=_prevSt;if(a.rowIdx){shPut(CFG.TABS.a,`K${a.rowIdx}`,_prevSt);shPut(CFG.TABS.a,`M${a.rowIdx}`,'No');}renderAll();updateBadges();toast('⚠️ Check-in could not be saved — please try again');return;}
  S.patients.unshift({id:vid,rowIdx:_rc.rowIdx||0,tab:CFG.TABS.c,ts,first:a.first,last:a.last,mobile:a.mobile,location:a.location||'',ptype:isRepeat?'Repeat Patient':'New Patient',complaint:a.reason||'Appointment visit',notes:'',status:'Waiting',doctorNote:'',amount:'',followup:'',_session:true,isAppt:true,apptTime:a.slot,source:a.source||'',time:timeNow(),type:'Consultation',paymentCollected:false});
  syncPatientRow({mobile:a.mobile,first:a.first,last:a.last,location:a.location||'',complaint:a.reason||'',ts,dob:''});
  closeApptCalls(aid);
  calcRepeat();renderAll();updateBadges();
  if(S.stack.length)goBack();
}

function openBookM(mob='',first='',last='',date='',slot=''){
  // Route through openApptBooking which correctly builds form into book-mov-cnt
  openApptBooking(date||todayStr(1), slot);
  // Pre-fill patient data if provided
  setTimeout(()=>{
    if(mob){const m=document.getElementById('bk-mob');if(m)m.value=mob;}
    if(first){const f=document.getElementById('bk-first');if(f)f.value=first;}
    if(last){const l=document.getElementById('bk-last');if(l)l.value=last;}
    if(date){const d=document.getElementById('bk-date');if(d)d.value=date;}
    if(slot){S.bkSlot=slot;}
  },50);
}

function bkMobCheck(){
  const mob=document.getElementById('bk-mob').value.trim();
  if(mob.length===10){
    const k=S.patients.find(p=>p.mobile===mob);
    const el=document.getElementById('bk-pt-hint');
    if(!el)return;
    if(k){el.textContent=`${k.first} ${k.last} · ${k.isRepeat?'⚠️ Repeat':'New'}`;el.style.display='block';}
    else el.style.display='none';
  }
}

function renderBkSlots(date){
  const sf=slot=>{const taken=S.appointments.some(a=>a.date===date&&a.slot===slot&&a.status!=='Cancelled'&&!isCourier(a)&&!a.checkedIn);const isSel=slot===S.bkSlot;return`<button class="slot${taken?' booked':''}${isSel&&!taken?' on':''}" data-slot="${slot}" onclick="selBkSlot('${slot}')" ${taken?'disabled':''}>${CFG.SL[slot]||slot}</button>`};
  document.getElementById('bk-m').innerHTML=CFG.MS.map(sf).join('');
  document.getElementById('bk-e').innerHTML=CFG.ES.map(sf).join('');
}

function selBkSlot(s){S.bkSlot=s;document.querySelectorAll('#book-mov .slot').forEach(b=>b.classList.toggle('on',b.dataset.slot===s))}


function setBkDate(val){
  // Called when user picks a date directly from the calendar
  S.bkSlot='';
  renderBkSlots(val);
  // Clear day button highlights — custom date selected
  document.querySelectorAll('#book-mov .bk-day-btn').forEach(b=>b.classList.remove('on'));
  // Update date display
  const dp=document.getElementById('bk-date-preview');
  if(dp)dp.textContent=fmtDateSh(val);
}

function setBkD(off){
  // Also update bk-date if it exists in dynamic form
  
  const d=todayStr(off);
  const bkDateEl=document.getElementById('bk-date');
  if(bkDateEl)bkDateEl.value=d;
  S.bkSlot='';
  // Highlight selected day button
  document.querySelectorAll('#book-mov .bk-day-btn').forEach((b,i)=>{
    b.classList.toggle('on',i===off);
  });
  renderBkSlots(d);
}

function openRs(aid){
  S.rsAid=aid;S.rsSlot='';
  const a=S.appointments.find(x=>x.id===aid);if(!a)return;
  document.getElementById('rs-title').textContent=`Reschedule — ${a.first} ${a.last}`;
  document.getElementById('rs-cur').textContent=`Current: ${fmtDateSh(a.date)} at ${CFG.SL[a.slot]||a.slot}`;
  document.getElementById('rs-date').value=todayStr(1);document.getElementById('rs-date').min=todayStr();
  document.getElementById('rs-err').style.display='none';
  renderRsSlots(todayStr(1));
  document.getElementById('rs-mov').classList.add('on');
}

function renderRsSlots(date){
  const sf=s=>{const taken=S.appointments.some(a=>a.date===date&&a.slot===s&&a.status!=='Cancelled'&&!isCourier(a)&&!a.checkedIn&&a.id!==S.rsAid);return`<button class="slot${taken?' booked':''}${s===S.rsSlot?' on':''}" data-slot="${s}" onclick="selRsSlot('${s}')" ${taken?'disabled':''}>${CFG.SL[s]||s}</button>`};
  document.getElementById('rs-m').innerHTML=CFG.MS.map(sf).join('');
  document.getElementById('rs-e').innerHTML=CFG.ES.map(sf).join('');
}

function selRsSlot(s){S.rsSlot=s;document.querySelectorAll('#rs-mov .slot').forEach(b=>b.classList.toggle('on',b.dataset.slot===s))}


function setRsD(off){
  const d=todayStr(off);
  document.getElementById('rs-date').value=d;
  S.rsSlot='';
  renderRsSlots(d);
  document.querySelectorAll('#rs-mov .bk-day-btn').forEach((b,i)=>b.classList.toggle('on',i===off-1));
}

async function confirmRs(){
  showSpinner();
  const date=document.getElementById('rs-date').value;
  const errEl=document.getElementById('rs-err');
  if(!date||!S.rsSlot){errEl.textContent='Please select a date and slot';errEl.style.display='block';return;}
  if(S.appointments.some(a=>a.date===date&&a.slot===S.rsSlot&&a.status!=='Cancelled'&&!isCourier(a)&&!a.checkedIn&&a.id!==S.rsAid)){errEl.textContent='This slot is taken';errEl.style.display='block';return;}
  const a=S.appointments.find(x=>x.id===S.rsAid);if(!a)return;
  const prev=`${fmtDateSh(a.date)} ${a.slot}`;a.date=date;a.slot=S.rsSlot;a.status='Booked';
  a.history.push({from:prev,to:`${fmtDateSh(date)} ${S.rsSlot}`,at:nowTs()});
  if(a.rowIdx)shPutRow(CFG.TABS.a,a.rowIdx,{G:date,H:S.rsSlot,K:'Booked'});
  // the OLD pending confirmation call (for the old date) is superseded: withdraw it, so staff are not told to call twice
  S.tasks.filter(t=>t.linkedAppt===a.id&&t.type==='Confirmation call'&&t.status==='Pending').forEach(t=>{t.status='Cancelled';t.resolvedAt=nowTs();const w=()=>{if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,'Cancelled');shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt)}};if(t.rowIdx)w();else if(t._rowP)t._rowP.then(w)});
  if(isCourier(a)){   // a courier dispatch has no confirmation call: its payment reminder moves with it
    if(typeof courierRescheduled==='function')courierRescheduled(a);
    haptic();hideSpinner();toast(`✅ Dispatch moved to ${fmtDateSh(date)}`);closeM('rs-mov');S.rsSlot='';renderAll();updateBadges();return;
  }
  const task={id:uid(),createdAt:nowTs(),due:confirmDue(date),type:'Confirmation call',name:`${a.first} ${a.last}`,mobile:a.mobile,detail:`Confirm rescheduled appt on ${fmtDateSh(date)} at ${S.rsSlot}`,status:'Pending',linkedAppt:a.id,linkedVisit:'',retryCount:0,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:'',_session:true};
  S.tasks.push(task);
  const _tR=await shAppend(CFG.TABS.t,[task.id,task.createdAt,task.due,task.type,task.name,task.mobile,task.detail,task.status,'Both',task.linkedAppt,'',0,'','','No',0,'']);
  if(_tR?.rowIdx) task.rowIdx=_tR.rowIdx;
  try{rsTaskDone(a.mobile)}catch(e){}           // a call that asked for a reschedule closes only now that it IS rescheduled
  haptic();
  const rsSlot=S.rsSlot;
  hideSpinner();
  toast(`✅ Rescheduled to ${fmtDateSh(date)} at ${CFG.SL[rsSlot]||rsSlot}`);
  closeM('rs-mov');
  S.rsSlot='';
  renderAll();updateBadges();
}

// Ask before cancelling an appointment or marking a no-show. The safe answer ("Keep") is the big default button.
// mode: 'detail' = from the appointment screen, 'stay' = from a Briefing call outcome (stay on Briefing), 'card' = the Briefing card's own button
function askApptAction(aid,kind,mode){
  const a=S.appointments.find(x=>x.id===aid);if(!a||document.getElementById('appt-ask'))return;
  const cancel=kind==='cancel';
  if(a.checkedIn||a.status==='Completed'){toast('Already checked in — this appointment cannot be cancelled or marked as a no-show',4200);return;}
  if(a.status===(cancel?'Cancelled':'No Show'))return;
  const who=((a.first||'')+' '+(a.last||'')).trim()||'this patient';
  const when=fmtDateSh(a.date)+' at '+(CFG.SL[a.slot]||a.slot||'—');
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ov=document.createElement('div');ov.id='appt-ask';
  ov.style.cssText='position:fixed;inset:0;z-index:9600;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Arial,sans-serif';
  ov.innerHTML='<div role="dialog" aria-modal="true" style="background:#fff;border-radius:16px;width:100%;max-width:380px;padding:20px">'
    +'<div style="font-size:18px;font-weight:700;margin-bottom:6px">'+(cancel?'Cancel this appointment?':'Mark as no-show?')+'</div>'
    +'<div style="font-size:15px;margin-bottom:4px"><b>'+esc(who)+'</b></div><div style="font-size:14px;color:#3B4768;margin-bottom:10px">'+esc(when)+'</div>'
    +'<div style="font-size:13px;color:#5F6B88;margin-bottom:16px">'+(cancel?'The slot will be freed. You can reactivate it later.':'The patient is recorded as not having come, and a follow-up task is created.')+'</div>'
    +'<button id="ask-keep" style="width:100%;background:#2F855A;color:#fff;border:0;border-radius:12px;padding:14px;font-size:16px;font-weight:700">'+(cancel?'Keep appointment':'Not a no-show')+'</button>'
    +'<button id="ask-yes" style="width:100%;margin-top:12px;background:#fff;color:'+(cancel?'#C0192A':'#9A6212')+';border:1px solid '+(cancel?'#E8A3AB':'#D69E2E')+';border-radius:12px;padding:11px;font-size:14px;font-weight:600">'+(cancel?'Yes, cancel appointment':'Yes, mark as no-show')+'</button></div>';
  const close=()=>{document.removeEventListener('keydown',onKey);ov.remove()};
  const onKey=e=>{if(e.key==='Escape')close()};
  document.addEventListener('keydown',onKey);
  ov.addEventListener('click',e=>{if(e.target===ov)close()});
  document.body.appendChild(ov);
  ov.querySelector('#ask-keep').onclick=close;
  ov.querySelector('#ask-yes').onclick=async function(){
    this.disabled=true;ov.querySelector('#ask-keep').disabled=true;close();           // one tap = one change, even if it is tapped twice
    if(mode==='card')return cancelAppt(aid);
    await updApptSt(aid,cancel?'Cancelled':'No Show',mode==='stay'?{stay:true}:undefined);
    if(cancel&&typeof askCourierRefund==='function')askCourierRefund(aid);     // a courier payment that was recorded: refunded or kept?
  };
  setTimeout(()=>{try{ov.querySelector('#ask-keep').focus()}catch(e){}},50);
}

// the patient has arrived and been checked in: the call that was set up to confirm the appointment is no longer needed
function closeApptCalls(aid){
  S.tasks.filter(t=>t.linkedAppt===aid&&t.type==='Confirmation call'&&t.status==='Pending').forEach(t=>{
    t.status='Done';t.resolvedAt=nowTs();
    const w=()=>{if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,'Done');shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt)}};
    if(t.rowIdx)w();else if(t._rowP)t._rowP.then(w);
  });
}

async function cancelAppt(aid){
  const a=S.appointments.find(x=>x.id===aid);if(!a)return;
  // Confirm before cancelling
  const name=`${escH(a.first)} ${escH(a.last)}`;
  // Use inline confirm in briefing card rather than dialog
  a.status='Cancelled';
  renderBriefing();renderCalendar();updateBadges();
  haptic([10,80,10]);
  toast(`❌ Appointment cancelled for ${name}`);
  if(a.rowIdx)shPut(CFG.TABS.a,`K${a.rowIdx}`,'Cancelled');
}

function closeApptReminder(aid){
  // Just hides reminder from briefing — appointment stays booked
  if(!S.closedApptReminders)S.closedApptReminders=new Set();
  S.closedApptReminders.add(aid);
  renderBriefing();updateBadges();
  toast('✓ Reminder closed — appointment still booked');
}

function showApptCallOutcomeInDetail(aid){ showCallOutcome('appt',aid); } function _deadShowApptOutcome(aid){
  const el=document.getElementById('ad-call-outcome-'+aid);
  if(el)el.style.display='block';
}