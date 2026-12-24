// 09-BRIEFING.JS


// ONE definition of "what is in Calls to make today", used by the Briefing tab AND by the red badge, so the number on the tab always matches the cards inside.
window.briefingCallsCount=function(){
  if(!S.closedApptReminders)S.closedApptReminders=new Set();
  const today=todayStr();
  const todayAppts=S.appointments.filter(a=>a.date===today&&a.status!=='Cancelled'&&a.status!=='Completed'&&a.status!=='Confirmed'&&!S.closedApptReminders.has(a.id)&&!a.checkedIn);
  const apptMobiles=new Set(todayAppts.map(a=>String(a.mobile))),apptIds=new Set(todayAppts.map(a=>a.id));
  const tasks=S.tasks.filter(t=>(t.status==='Pending'||t.status==='No Answer')&&t.due<=today&&t.type!=='Google Review'&&t.type!=='Doctor Review'&&t.type!=='No show'&&!(window.COURIER_TASK_TYPES||[]).includes(t.type))
    .filter(t=>{if(t.type==='Confirmation call'&&t.linkedAppt&&apptIds.has(t.linkedAppt))return false;if(t.type==='Confirmation call'&&apptMobiles.has(String(t.mobile)))return false;
      if(t.detail?.toLowerCase().includes('no show'))return false;if(t.detail?.toLowerCase().includes('not visiting'))return false;return true});
  return tasks.length+todayAppts.length;
};
const lapsedYmd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function renderBriefing(){
  if(showCallOutcome._retrying)showCallOutcome._retrying=false;
  const el=document.getElementById('briefing-cnt');if(!el)return;
  try{
  if(!S.closedApptReminders)S.closedApptReminders=new Set();
  const today=todayStr(),tomorrow=todayStr(1);
  const tp=todayPatients();

  // ── DATA ──────────────────────────────────────────────────────
  // URGENT: unclosed patients + pending payments
  // Truly unclosed — still with doctor or never called in
  const unclosed=S.patients.filter(p=>
    p.status==='In Room'||p.status==='Call In'
  );
  // Payment pending — Done but payment not recorded (Checked Out = already paid)
  const pendingPay=tp.filter(p=>
    p.status==='Done'&&p.amount&&!p.paymentCollected
  );

  // CALLS: all calls merged — appt confirmations + follow-ups + inquiries
  const allCallTasks=S.tasks.filter(t=>
    (t.status==='Pending'||t.status==='No Answer')&&t.due<=today&&
    t.type!=='Google Review'&&t.type!=='Doctor Review'&&t.type!=='No show'&&!(window.COURIER_TASK_TYPES||[]).includes(t.type)
  );
  const doctorReviewTasks=S.tasks.filter(t=>
    t.status==='Pending'&&t.type==='Doctor Review'
  );
  const todayAppts=S.appointments.filter(a=>
    a.date===today&&a.status!=='Cancelled'&&a.status!=='Completed'&&a.status!=='Confirmed'&&
    !S.closedApptReminders.has(a.id)&&!a.checkedIn
  );

  // BEFORE CLOSING: set follow-up + win-back
  const noFu=S.patients.filter(p=>
    (p.status==='Done'||p.status==='Checked Out')&&p.type!=='Medicine'&&p.ptype!=='Medicine Collection'&&
    (!p.followup||p.followup==='')&&p.followup!=='none'&&
    tp.some(t=>t.id===p.id)  // only today's patients
  );
  if(!S.lapsedDismissed){S.lapsedDismissed=new Set();try{JSON.parse(localStorage.getItem('lapsedDismissed')||'[]').forEach(k=>S.lapsedDismissed.add(k))}catch(e){}}
  const todayDate=new Date(today);
  const lastVisit=lastVisitMap(S.patients);
  const lapsed=Object.values(lastVisit).filter(({date,patient})=>{
    const days=daysSince(date);
    // Must be at least 45 days since last visit
    if(days<CFG.LAPSED_DAYS)return false;
    // Skip if already dismissed
    if(S.lapsedDismissed.has(patient.mobile)||S.lapsedDismissed.has(patient.mobile+'|'+lapsedYmd(date)))return false;
    // Skip if they have an upcoming or today appointment
    if(S.appointments.some(a=>
      a.mobile===patient.mobile&&a.date>=today&&a.status!=='Cancelled'
    ))return false;
    // Skip if they visited today or yesterday (edge case with bad timestamps)
    if(days<=1)return false;
    return true;
  }).sort((a,b)=>b.date-a.date).slice(0,8);

  // TOMORROW
  const tomorrowAppts=S.appointments.filter(a=>a.date===tomorrow&&a.status!=='Cancelled'&&!S.closedApptReminders?.has(a.id));

  // EOD
  const eodRev=tp.reduce((s,p)=>s+(parseInt(p.amount)||0),0);
  const eodDone=tp.filter(p=>p.status==='Done'||p.status==='Checked Out').length;
  const eodMsg=`*'+CFG.NAME+' — Day Summary ${new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}*\n\n👥 Patients: ${tp.length}\n✅ Done: ${eodDone}\n💰 Revenue: ₹${eodRev.toLocaleString('en-IN')}\n📅 Tomorrow: ${tomorrowAppts.length}\n\n_Sent from '+CFG.NAME+' App_`;

  const urgentCount=unclosed.length+pendingPay.length;
  // Only count tasks not yet actioned (exclude Done/resolved)
  const activeCallTasks=allCallTasks.filter(t=>t.status!=='Done'&&t.status!=='Resolved');
  // Only count appt reminders not closed by user this session
  const activeApptReminders=todayAppts.filter(a=>!S.closedApptReminders?.has(a.id));
  const apptMobilesSet=new Set(todayAppts.map(a=>String(a.mobile)));
  const apptIdsSet=new Set(todayAppts.map(a=>a.id));
  const dedupedCallTasks=activeCallTasks.filter(t=>{
    if(t.type==='Confirmation call'&&t.linkedAppt&&apptIdsSet.has(t.linkedAppt)) return false;
    if(t.type==='Confirmation call'&&apptMobilesSet.has(String(t.mobile))) return false;
    if(t.detail?.toLowerCase().includes('no show')) return false;
    if(t.detail?.toLowerCase().includes('not visiting')) return false;
    return true;
  });
  const callsCount=dedupedCallTasks.length+activeApptReminders.length;
  const sub=document.getElementById('br-sub');
  if(sub)sub.textContent=`${urgentCount} urgent · ${callsCount} calls`;

  let h='';

  // ══ SECTION 1: URGENT ═══════════════════════════════════════
  if(unclosed.length||pendingPay.length){
    h+=`<div class="bsec-hdr fire">🔴 Urgent — action needed now (${urgentCount})</div>`;
    unclosed.forEach(p=>{
      const isOld=(()=>{try{const d=parseTs(p.ts||'');const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),dd=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${dd}`!==today;}catch(e){return false;}})();
      const statusLabel=p.status==='In Room'?'Still with doctor':'Called in — not seen yet';
      const actionBtn=p.status==='In Room'
        ?`<button class="btn bgrs bxs" onclick="gotoTab('queue')">Go to queue →</button>`
        :`<button class="btn bam bxs" onclick="gotoTab('queue')">Go to queue →</button>`;
      h+=`<div class="tc">
        <div class="tc-top">
          <div>
            <div class="tc-name" onclick="showP360('${p.id}')">${escH(p.first)} ${escH(p.last)}</div>
            <div class="tc-det">${statusLabel}${isOld?` · from ${escH((p.ts||'').split(',')[0])}`:''}</div>
          </div>
          <span class="badge b-red">${p.status}</span>
        </div>
        <div class="tc-acts">
          ${actionBtn}
          <button class="btn bo bxs" onclick="showP360('${p.id}')">View patient</button>
        </div>
      </div>`;
    });
    pendingPay.forEach(p=>{
      h+=`<div class="tc">
        <div class="tc-top">
          <div>
            <div class="tc-name" onclick="showP360('${p.id}')">${escH(p.first)} ${escH(p.last)}</div>
            <div class="tc-det">${escH(p.complaint||'')} · Dr. note: ${escH(p.doctorNote||'—')}</div>
          </div>
          <span class="badge b-amber">₹${parseInt(p.amount).toLocaleString('en-IN')} to collect</span>
        </div>
        <div class="tc-acts">
          <button class="btn bgrs bxs" onclick="openUpdateM('${p.id}')">Collect payment →</button>
          ${p.mobile?`<a href="${waLink(p.mobile,'Hi '+p.first+'! Your prescription from '+CFG.DR_NAME+' is ready. Thank you! 🏥')}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg></a>`:''}
        </div>
      </div>`;
    });
  }

  // ══ SECTION 2: CALLS TODAY ════════════════════════════════════
  if(callsCount>0){                              // the heading counts the cards that are really shown (it used to count calls the cards then skipped)
    h+=`<div class="bsec-hdr calls">📞 Calls to make today (${callsCount})</div>`;
    // Appointment confirmations first
    todayAppts.forEach(a=>{
      h+=briefingApptCard(a);
    });
    // All other call tasks — skip duplicates already shown as appointment cards
    // and skip tasks for no-show/not-visiting outcomes (appointment already handled)
    const apptMobiles=new Set(todayAppts.map(a=>String(a.mobile)));
    const apptIds=new Set(todayAppts.map(a=>a.id));
    allCallTasks.forEach(t=>{
      // Skip if this is a confirmation call for a TODAY appointment already shown above
      if(t.type==='Confirmation call'&&t.linkedAppt&&apptIds.has(t.linkedAppt)) return;
      // Skip if same mobile already shown as appointment card today
      if(t.type==='Confirmation call'&&apptMobiles.has(String(t.mobile))) return;
      // Skip no-show tasks — these are informational, not actionable calls
      if(t.detail?.toLowerCase().includes('no show')) return;
      // Skip not visiting tasks — doctor review handled elsewhere
      if(t.detail?.toLowerCase().includes('not visiting')) return;
      h+=briefingTaskCard(t);
    });
  }

  h+=window.courierPendingHtml?courierPendingHtml():'';
  // ══ SECTION 2a: COURIER PAYMENTS (due the day before dispatch; stays until resolved) ═══════════
  const courierTasks=S.tasks.filter(t=>(window.COURIER_TASK_TYPES||[]).includes(t.type)&&t.status==='Pending'&&t.due<=today);
  if(courierTasks.length){
    h+=`<div class="bsec-hdr action">📦 Courier payments (${courierTasks.length})</div>`;
    courierTasks.forEach(t=>{h+=courierPayCard(t)});
  }

  // ══ SECTION 2b: DOCTOR REVIEW ══════════════════════════════════
  if(doctorReviewTasks.length){
    h+=`<div class="bsec-hdr action">🩺 Doctor review (${doctorReviewTasks.length})</div>`;
    doctorReviewTasks.forEach(t=>{
      h+=`<div class="tc" style="margin-bottom:10px;border-left:4px solid #9A6212" id="btc-${t.id}">
        <div class="tc-top">
          <div>
            <div class="tc-name">${escH(t.name)}</div>
            <div class="tc-det">${escH(t.detail||'')}</div>
          </div>
          <button class="btn bo bsm" onclick="dismissTask('${t.id}')">✓ Done</button>
        </div>
        <div style="margin-top:10px;padding-top:10px;border-top:0.5px solid var(--border)">
          <div style="font-size:11px;color:var(--texts);margin-bottom:6px">Want this patient back? Pick a follow-up date: a reminder call is set for the day before.</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input type="date" class="reopen-date" min="${todayStr(1)}" style="padding:6px 8px;border-radius:var(--r);border:1px solid var(--border);font-size:13px;font-family:inherit;color-scheme:light"><button class="btn bp bsm" onclick="closeTaskAction('${t.id}',true)">↩ Reopen for follow-up</button></div>
        </div>
      </div>`;
    });
  }

  // ══ SECTION 3: BEFORE CLOSING ════════════════════════════════
  if(noFu.length||lapsed.length){
    h+=`<div class="bsec-hdr action">🟡 Before closing (${noFu.length+lapsed.length})</div>`;
    if(noFu.length){
      h+=`<div class="tc">
        <div class="tc-top">
          <div>
            <div class="tc-name">Set follow-up — ${noFu.length} patient${noFu.length>1?'s':''}</div>
            <div class="tc-det">Consultation done but no follow-up set</div>
          </div>
        </div>
        <div style="padding:8px 0 4px">${noFu.map(p=>`
          <div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:0.5px solid var(--border)">
            <div style="flex:1;font-size:13px;font-weight:600;cursor:pointer" onclick="showP360('${p.id}')">${escH(p.first)} ${escH(p.last)} <span style="font-weight:400;color:var(--texts)">· ${escH(p.complaint||'')}</span></div>
            <button class="btn bp bxs" style="padding:6px 12px;min-height:36px;white-space:nowrap" onclick="openFuPicker('${p.id}',{after:()=>renderBriefing()})">📅 Pick date</button>
            <button class="btn bsl bxs" style="padding:6px 10px;min-height:36px" onclick="fuNotNeeded('${p.id}');renderBriefing()">✕</button>
          </div>`).join('')}
        </div>
      </div>`;
    }
    if(lapsed.length){
      h+=`<div class="tc">
        <div class="tc-top">
          <div>
            <div class="tc-name">Win-back — ${lapsed.length} lapsed patient${lapsed.length>1?'s':''}</div>
            <div class="tc-det">Not seen in ${CFG.LAPSED_DAYS}+ days — worth a quick message</div>
          </div>
          <button class="btn bo bxs" onclick="this.closest('.tc').nextElementSibling?.classList.toggle('hidden');this.textContent=this.textContent==='Show'?'Hide':'Show'">Show</button>
        </div>
      </div>
      <div class="hidden">${lapsed.map(({date,patient:p})=>{
        const days=daysSince(date);
        return`<div class="tc" style="margin-left:8px">
          <div class="tc-top">
            <div>
              <div class="tc-name" onclick="showP360('${p.id}')">${escH(p.first)} ${escH(p.last)}</div>
              <div class="tc-det">${escH(p.complaint||'')} · ${Math.round(days/7)} weeks ago</div>
            </div>
          </div>
          <div class="tc-acts">
            ${p.mobile?`<a href="${waLink(p.mobile,'Hi '+p.first+'! 🌿 Hope you are doing well. Time for your next appointment at '+CFG.DR_NAME+'\'s clinic? Reply to book! 🏥')}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg></a>`:''}
            <button class="btn bsl bxs" onclick="dismissLapsed('${p.mobile}');renderBriefing()">Dismiss</button>
          </div>
        </div>`;}).join('')}
      </div>`;
    }
  }

  h+=window.stockRemindersHtml?stockRemindersHtml():'';
  h+=window.reviewSectionHtml?reviewSectionHtml():'';
// ══ SECTION 4: TOMORROW ══════════════════════════════════════
  if(tomorrowAppts.length){
    // each tomorrow appointment also has a confirmation-call card in "Calls to make today" (the day-before rule), so the list starts collapsed as ONE line
    const tomToConfirm=tomorrowAppts.filter(a=>dedupedCallTasks.some(t=>t.type==='Confirmation call'&&((t.linkedAppt&&t.linkedAppt===a.id)||String(t.mobile)===String(a.mobile)))).length;
    const tomOpen=!!S._tomOpen;
    h+=`<div class="bsec-hdr tomorrow tom-toggle" id="tom-hdr" role="button" tabindex="0" aria-expanded="${tomOpen}" onclick="tomToggle()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();tomToggle()}"><span class="tom-txt">🗓 Tomorrow · ${tomorrowAppts.length} appointment${tomorrowAppts.length!==1?'s':''}${tomToConfirm?` · ${tomToConfirm} still to confirm (in your calls above)`:''}</span><span class="tom-arrow" id="tom-arrow">${tomOpen?'Hide ▴':'Show ▾'}</span></div>`;
    tomorrowAppts.forEach(a=>{
      const sc=a.status==='Confirmed'?'b-green':'b-amber';
      h+=`<div class="tc tom-card" id="btmr-${a.id}" style="${tomOpen?'':'display:none'}">
        <div class="tc-top">
          <div>
            <div class="tc-name" onclick="showApptDetail('${a.id}')" style="cursor:pointer">${CFG.SL[a.slot]||a.slot} · ${escH(a.first)} ${escH(a.last)}</div>
            <div class="tc-det">${escH(a.reason||'—')}</div>
            <div class="cc-mob">📱 <a href="tel:${a.mobile}" style="color:var(--blue);font-weight:600">${fmtMob(a.mobile)}</a></div>
          </div>
          <span class="badge ${sc}">${a.status}</span>
        </div>
        <div style="display:flex;gap:8px;margin-top:8px">
          <a href="tel:${a.mobile}" class="btn bred bsm" style="text-decoration:none" onclick="showCallOutcome('appt','${a.id}')">📞 Call</a>
          <button class="btn bsl bsm" style="color:var(--texts)" onclick="S.closedApptReminders.add('${a.id}');try{const d=JSON.parse(localStorage.getItem('dismissedAppts')||'[]');d.push('${a.id}');localStorage.setItem('dismissedAppts',JSON.stringify(d));}catch(e){}renderBriefing();updateBadges();toast('✓ Dismissed')">✕ Dismiss</button>
          ${a.mobile?`<a href="${waLink(a.mobile,'Hi '+a.first+'! Confirming your appointment tomorrow at '+(CFG.SL[a.slot]||a.slot)+' with '+CFG.DR_NAME+'. See you! 📅')}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg></a>`:''}
        </div>
        <div class="cc-outcome" id="cc-outcome-${a.id}"></div>
        <div id="nudge-btc-${a.id}"></div>
      </div>`;
    });
  }

  // ══ SECTION 5: EOD ═══════════════════════════════════════════
  h+=`<div class="bsec-hdr eod">📊 End of day</div>
  <div class="tc" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
    <div style="font-size:13px;color:var(--textm)">
      <strong>${tp.length}</strong> patients &nbsp;·&nbsp;
      <strong style="color:var(--greend)">₹${eodRev.toLocaleString('en-IN')}</strong> revenue &nbsp;·&nbsp;
      <strong>${tomorrowAppts.length}</strong> tomorrow
    </div>
    <a href="${waLink(CFG.PHONE,eodMsg)}" class="btn bgrs bxs" style="text-decoration:none">Send EOD report</a>
  </div>`;

  if(!tp.length&&!unclosed.length&&!allCallTasks.length&&!todayAppts.length){
    h=`<div class="empty" style="padding:40px 20px;text-align:center">
      <div style="font-size:40px;margin-bottom:12px">✅</div>
      <div style="font-size:16px;font-weight:700;margin-bottom:6px">All clear!</div>
      <div style="font-size:13px;color:var(--texts)">No urgent tasks or calls needed today.</div>
    </div>`+h;
  }

  el.innerHTML=h;
  }catch(err){
    console.error('renderBriefing error:',err);
    el.innerHTML=`<div style="padding:20px;color:var(--red);font-weight:700">Briefing error: ${err.message}</div>`;
  }
}

function briefingApptCard(a){
  const sc=a.status==='Confirmed'?'b-green':'b-amber';
  const waMsg=a.mobile?waLink(a.mobile,`Hi ${escH(a.first)}! Confirming your appointment with '+CFG.NAME+' today at ${CFG.SL[a.slot]||a.slot}. See you! 📅`):''
  return`<div class="tc" id="btc-${a.id}">
    <div class="tc-top">
      <div>
        <div class="tc-name" onclick="showApptDetail('${a.id}')">${CFG.SL[a.slot]||a.slot} · ${escH(a.first)} ${escH(a.last)}</div>
        <div class="cc-mob">📱 <a href="tel:${a.mobile}">${fmtMob(a.mobile)}</a></div>
        <div class="tc-det">${escH(a.reason||'')}${escH(a.location)?' · '+escH(a.location):''}</div>
      </div>
      <span class="badge ${sc}">${a.status}</span>
    </div>
    <div class="tc-acts" id="btc-acts-${a.id}">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
        <a href="tel:${a.mobile}" class="btn bred bsm" onclick="showCallOutcome('appt','${a.id}')">📞 Call</a>
        ${waMsg?`<a href="${waMsg}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg></a>`:''}
      </div>
    </div>
    <div class="cc-outcome" id="cc-outcome-${a.id}"></div>
    <div id="nudge-btc-${a.id}"></div>
  </div>`;
}

function briefingApptConfirm(aid){ outcomeConfirm('appt',aid); }


function briefingCallBackLater(type,id){
  if(type==='task'){
    const t=S.tasks.find(x=>x.id===id);if(!t)return;
    t.due=todayStr(1);t.retryCount=(t.retryCount||0)+1;
    if(t.rowIdx)shPut(CFG.TABS.t,'C'+t.rowIdx,t.due); // async fire-and-forget
    haptic();
    toast(`⏰ ${t.name} — moved to tomorrow's calls (retry #${t.retryCount})`);
  } else {
    // Appointment — just close reminder for today, appt still active
    const a=S.appointments.find(x=>x.id===id);
    if(a){
      if(!S.closedApptReminders)S.closedApptReminders=new Set();
      S.closedApptReminders.add(id);
      haptic();
      toast(`⏰ Reminder snoozed for today — ${a.first}'s appointment is still on at ${CFG.SL[a.slot]||a.slot}`);
    }
  }
  const card=document.getElementById('btc-'+id);
  if(card)card.remove();
  renderBriefing();
}

function briefingTaskDone(id,outcome){
  const t=S.tasks.find(x=>x.id===id);if(!t)return;
  if(outcome==='noanswer'){
    t.status='No Answer';t.retryCount=(t.retryCount||0)+1;
    if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,'No Answer');shPut(CFG.TABS.t,'L'+t.rowIdx,String(t.retryCount));}
    haptic();toast(`📵 No answer logged (tried ${t.retryCount}x) — task stays in tomorrow's calls`);
  } else if(outcome==='notinterested'){
    closeTask(id);
  } else {
    t.status='Done';t.resolvedAt=nowTs();
    if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,'Done');shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt);}
    haptic();toast('✓ Task done');
    // Show review nudge for follow-up calls
    if(outcome==='confirmed' && (t.type==='Follow-up call'||t.type==='Fitness Certificate')){
      const p=S.patients.find(x=>x.mobile===t.mobile);
      showReviewNudge('btc-'+id, t.mobile, t.name,
        p?.complaint||t.detail||'', p?.amount||'');
      return; // don't remove card yet — nudge still showing
    }
  }
  const card=document.getElementById('btc-'+id);
  if(card)card.remove();
  updateBadges();
}

function briefingTaskBookAppt(id){
  const t=S.tasks.find(x=>x.id===id);if(!t)return;
  const bookDate = S.appointments.some(a=>a.date===todayStr()&&a.status!=='Cancelled') ? todayStr(1) : todayStr();
  openApptBooking(bookDate,'');
  if(t.mobile)setTimeout(()=>fillBookPatient(t.mobile,bookDate,fuPidOf(t.mobile,t.name)),80);
  toast('📅 Opening booking form for '+t.name+'…');
  closeTask(id);
}

function fuBookBtn(t){
  // Check if patient already has upcoming appointment
  const today=todayStr();
  const upcoming=t.mobile?S.appointments.find(a=>
    a.mobile===t.mobile&&a.date>=today&&a.status!=='Cancelled'&&!a.checkedIn
  ):null;
  if(upcoming){
    return `<span class="badge b-green" style="font-size:11px">Booked ${fmtDateSh(upcoming.date)}</span>`;
  }
  return `<button class="btn bbl bxs" onclick="actionTask('${t.id}','Booked');openBookM('${t.mobile}','${escH(t.name.split(' ')[0])}','${escH(t.name.split(' ').slice(1).join(' '))}')">Book slot</button>`;
}

function taskCard(t){
  const tColors={'Follow-up call':'b-amber','Confirmation call':'b-blue','No show':'b-red','Rebook slot':'b-red','Google Review':'b-green'};
  const tc=tColors[t.type]||'b-grey';
  const waMsg=t.mobile?buildWaMsg(t):'';
  const cls=t.carriedOver?'car':t.status==='No Answer'?'car':'';
  const isDone=t.status==='Done'||t.status==='Booked';
  return`<div class="tc ${cls}${isDone?' don':''}" id="tc-${t.id}">
    <div class="tc-top">
      <div><div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:4px"><span class="badge ${tc}">${t.type}</span>${t.retryCount>0?`<span style="font-size:11px;color:var(--texts)">· Tried ${t.retryCount}x</span>`:''} ${t.daysOverdue>0?`<span style="font-size:11px;color:var(--red)">· ${t.daysOverdue}d overdue</span>`:''} ${t.calledAt?`<span class="badge b-green">Called ✓</span>`:''}</div>
      <div class="tc-name" onclick="showP360ByMob('${t.mobile}','${escH(t.name)}')">${escH(t.name)}</div>
      <div class="tc-det">${escH(t.detail)}</div></div>
      ${t.mobile?`<a href="tel:${t.mobile}" class="btn br" style="width:36px;height:36px;padding:0;border-radius:8px;text-decoration:none;flex-shrink:0;font-size:17px" style="display:inline-flex;align-items:center;justify-content:center"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.18 6.18l1.79-1.79a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg></a>`:''}
    </div>
    <div class="tc-acts">
      ${!isDone?(!t.calledAt?`<button class="btn br bxs" id="tc-call-${t.id}" onclick="actionTask('${t.id}','call')" style="display:inline-flex;align-items:center;gap:4px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.18 6.18l1.79-1.79a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Call</button>`:`<button class="btn bsl bxs" style="opacity:.6;text-decoration:line-through" style="display:inline-flex;align-items:center;gap:4px;opacity:.6;text-decoration:line-through"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.18 6.18l1.79-1.79a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Called</button>`):''}
      ${waMsg&&!isDone?`<a href="${waMsg}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg></a>`:''}

      ${(t.type==='Follow-up call'||t.type==='No show'||t.type==='Rebook slot')&&!isDone?fuBookBtn(t):''}
      ${t.type==='Follow-up call'&&!isDone?`<button class="btn bsl bxs" onclick="fuNotNeeded('${t.id}')">No follow-up needed</button>`:''}
    </div>
  </div>`;
}

function inquiryCallbackCard(t){
  const waMsg=t.mobile?waLink(t.mobile,`Hi ${escH(t.name.split(' ')[0])}! 🌿 You recently inquired at '+CFG.NAME+'. We'd love to help — would you like to book an appointment?`):'';
  return`<div class="tc" id="tc-${t.id}">
    <div class="tc-top">
      <div>
        <div class="tc-name">${escH(t.name)}</div>
        <div class="tc-det">${escH(t.detail||'General inquiry')}${t.mobile?' · '+t.mobile:''}</div>
      </div>
      <span class="badge b-amber">${t.retryCount>0?'Retry '+t.retryCount:'Pending'}</span>
    </div>
    <div class="tc-acts" id="tc-acts-${t.id}">
      ${t.mobile?`<a href="tel:${t.mobile}" class="btn br bxs" style="text-decoration:none;display:inline-flex;align-items:center;gap:4px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.18 6.18l1.79-1.79a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Call</a>`:''}
      ${waMsg?`<a href="${waMsg}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg></a>`:''}
      <button class="btn bgr bxs" onclick="inquiryBookAppt('${t.id}')">Book appointment</button>
    </div>
    <div style="display:flex;gap:6px;padding-top:8px;border-top:0.5px solid var(--border);margin-top:6px">
      <button class="btn bsl bxs" style="color:var(--texts);flex:1;justify-content:center" onclick="inquiryFollowUp('${t.id}',1)">Try again tomorrow</button>
      <button class="btn bsl bxs" style="color:var(--texts);flex:1;justify-content:center" onclick="inquiryFollowUp('${t.id}',3)">Follow up in 3 days</button>
      <button class="btn bsl bxs" style="color:var(--red);border-color:var(--redm);flex:1;justify-content:center" onclick="closeTask('${t.id}')">Not interested</button>
    </div>
  </div>`;
}

function inquiryBookAppt(tid){
  const t=S.tasks.find(x=>x.id===tid);if(!t)return;
  closeTask(tid);
  toast('Opening booking form…');
  openApptBooking(todayStr(1),'');
  if(t.mobile)setTimeout(()=>fillBookPatient(t.mobile,todayStr(1),fuPidOf(t.mobile,t.name)),80);
}

async function inquiryFollowUp(tid,days){
  const t=S.tasks.find(x=>x.id===tid);if(!t)return;
  t.due=todayStr(days);
  t.retryCount=(t.retryCount||0)+1;
  t.carriedOver=false;
  renderBriefing();updateBadges();
  toast(`↩ Follow-up set for ${fmtDateSh(t.due)}`);
  if(t.rowIdx){shPut(CFG.TABS.t,'C'+t.rowIdx,t.due);shPut(CFG.TABS.t,'L'+t.rowIdx,String(t.retryCount));}
}

function showApptCallOutcome(aid){
  // Show outcome options after calling patient from appointment card
  const card=document.querySelector(`[onclick*="showApptDetail('${aid}')"]`)?.closest('.tc');
  if(!card)return;
  let oc=card.querySelector('.call-outcome');
  if(oc)return;
  oc=document.createElement('div');
  oc.className='call-outcome';
  oc.innerHTML=`
    <div class="call-outcome-title">Call outcome</div>
    <button class="co-btn" onclick="updApptSt('${aid}','Confirmed',{stay:true});this.closest('.call-outcome').remove()">✓ Confirmed — will come</button>
    <button class="co-btn" onclick="openRs('${aid}');this.closest('.call-outcome').remove()">↩ Wants to reschedule</button>
    <button class="co-btn" onclick="this.closest('.call-outcome').remove()">⏰ Call back later</button>
    <button class="co-btn" onclick="askApptAction('${aid}','noshow','stay')">📵 No answer / No show</button>
    <button class="co-btn" onclick="askApptAction('${aid}','cancel','stay')">✕ Cancel appointment</button>`;
  card.appendChild(oc);
}

function apptTaskCard(a,when){
  const waMsg=a.mobile?waLink(a.mobile,`Hi ${escH(a.first)}! Confirming your appointment with '+CFG.NAME+' ${when==='today'?'today':'tomorrow'} at ${CFG.SL[a.slot]||a.slot}. 📅`):'';
  const sc=a.status==='Confirmed'?'b-green':a.status==='Cancelled'?'b-grey':'b-amber';
  const ph=`<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round'><path d='M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.56 2.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.18 6.18l1.79-1.79a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z'/></svg>`;
  const ch=`<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round'><path d='M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'/></svg>`;
  return`<div class="tc">
  <div class="tc-top">
    <div>
      <div class="tc-name" onclick="showApptDetail('${a.id}')">${a.slot} — ${escH(a.first)} ${escH(a.last)}</div>
      <div class="tc-det">${escH(a.reason||'')}${a.mobile?' · '+a.mobile:''}</div>
    </div>
    <span class="badge ${sc}">${a.status}</span>
  </div>
  <div class="tc-acts">
    ${a.mobile?`<a href="tel:${a.mobile}" class="btn br bxs" style="text-decoration:none;display:inline-flex;align-items:center;gap:4px" onclick="showCallOutcome('appt','${a.id}')">${ph} Call</a>`:''}
    ${waMsg?`<a href="${waMsg}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg></a>`:''}
    ${a.status!=='Confirmed'?`<button class="btn bgr bxs" onclick="updApptSt('${a.id}','Confirmed',{stay:true})">✓ Confirmed</button>`:''}
    <button class="btn bam bxs" onclick="openRs('${a.id}')">↩ Reschedule</button>
    ${when==='today'&&!a.checkedIn?`<button class="btn br bxs" onclick="checkInAppt('${a.id}')">Check in →</button>`:''}
  </div>
  <div style="display:flex;gap:6px;padding-top:8px;border-top:0.5px solid var(--border);margin-top:6px">
    <button class="btn bsl bxs" style="color:var(--red);border-color:var(--redm);flex:1;justify-content:center" onclick="askApptAction('${a.id}','cancel','card')">✕ Cancel appointment</button>
    <button class="btn bsl bxs" style="color:var(--texts);flex:1;justify-content:center" onclick="closeApptReminder('${a.id}')">✓ Close reminder</button>
  </div>
  </div>`;
}

function buildWaMsg(t){
  // For follow-up calls: check if patient already has upcoming appointment
  if(t.type==='Follow-up call'&&t.mobile){
    const today=todayStr();
    const upcoming=S.appointments.find(a=>
      a.mobile===t.mobile &&
      a.date>=today &&
      a.status!=='Cancelled' &&
      !a.checkedIn
    );
    if(upcoming){
      // Already booked — confirmation message instead of refill nudge
      return waLink(t.mobile,
        `Hi ${escH(t.name.split(' ')[0])}! 🌿 Confirming your appointment with '+CFG.NAME+' on ${fmtDateSh(upcoming.date)} at ${CFG.SL[upcoming.slot]||upcoming.slot}. See you then! 📅`
      );
    }
    // Not booked — medicine refill nudge
    return waLink(t.mobile,
      `Hi ${escH(t.name.split(' ')[0])}! 🌿 Your homeopathy course from '+CFG.NAME+' should be finishing soon. Time to book your next appointment to continue your treatment. Call us or reply to book a slot! 🏥`
    );
  }
  // original logic below:

  if(!t.mobile)return'';const n=t.name.split(' ')[0];
  const is2ndReview=t.type==='Google Review'&&t.detail&&t.detail.startsWith('30-day');
  const msgs={'Follow-up call':`Hi ${n}! Reminder for your follow-up with '+CFG.NAME+'. Please call us to book a slot. 🏥`,'Confirmation call':`Hi ${n}! Confirming your upcoming appointment. Please let us know if you need to reschedule. 📅`,'No show':`Hi ${n}! We missed you at your appointment. Please call us to reschedule. 🏥`,'Rebook slot':`Hi ${n}! Please call us to book a new appointment slot. 📅`,'Google Review':is2ndReview
    ?`Hi ${n}! 🙏 Just a gentle reminder — a quick Google review for '+CFG.NAME+' would mean so much to us and helps others find the right care. It only takes 30 seconds! \n${CFG.REVIEW}`
    :`Hi ${n}! 😊 Hope you're feeling better after your visit to '+CFG.NAME+'! We'd love to hear about your experience — a quick Google review goes a long way. 🙏\n${CFG.REVIEW}`};
  return waLink(t.mobile,msgs[t.type]||`Hi ${n}! A message from '+CFG.NAME+'. 🏥`);
}

async function fuNotNeeded(tid){
  const t=S.tasks.find(x=>x.id===tid);if(!t)return;
  t.status='Done';t.resolvedAt=nowTs();
  if(t.rowIdx)await shPut(CFG.TABS.t,`H${t.rowIdx}`,'Done');
  if(t.linkedVisit){
    const p=S.patients.find(x=>x.id===t.linkedVisit);
    if(p){p.followup='none';if(p.rowIdx)await shPut(p.tab,`M${p.rowIdx}`,'none');}
  }
  toast(`✓ ${t.name} — follow-up not needed`);
  renderAll();updateBadges();
}

function fuCallBack(tid){
  _cbTid=tid;
  document.getElementById('cb-mov').classList.add('on');
}

async function confirmCallBack(days){
  closeM('cb-mov');
  const t=S.tasks.find(x=>x.id===_cbTid);if(!t)return;
  t.status='Done';t.resolvedAt=nowTs();
  if(t.rowIdx)await shPut(CFG.TABS.t,`H${t.rowIdx}`,'Done');
  const retry={id:uid(),createdAt:nowTs(),due:todayStr(days),type:'Follow-up call',
    name:t.name,mobile:t.mobile,
    detail:`Rescheduled follow-up (${days}d): ${escH(t.detail)}`,
    status:'Pending',linkedAppt:'',linkedVisit:t.linkedVisit,
    retryCount:0,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
  S.tasks.push(retry);
  await shAppend(CFG.TABS.t,[retry.id,retry.createdAt,retry.due,retry.type,retry.name,retry.mobile,retry.detail,retry.status,'Both','',retry.linkedVisit,0,'','','No',0,'']);
  toast(`${t.name} — follow-up in ${days} days`);
  renderAll();updateBadges();
}

async function actionTask(tid,action){
  const t=S.tasks.find(x=>x.id===tid);if(!t)return;
  if(action==='call'){
    if(t.mobile)window.open('tel:'+t.mobile);
    t.calledAt=nowTs();
    haptic();
    toast(`📞 Calling ${t.name}…`);
    const card=document.getElementById('tc-'+tid);
    if(card){
      // Hide the action buttons — outcome picker replaces them
      const actsEl=card.querySelector('.tc-acts');
      if(actsEl)actsEl.style.display='none';
      const existing=card.querySelector('.call-outcome');
      if(!existing){
        const oc=document.createElement('div');
        oc.className='call-outcome';
        oc.id='co-'+tid;
        oc.innerHTML=`
          <div class="call-outcome-title">Call outcome</div>
          <button class="co-btn" id="co-conf-${tid}" onclick="setCallOutcome('${tid}','confirmed')">✓ Confirmed — will come</button>
          <button class="co-btn" id="co-rs-${tid}" onclick="setCallOutcome('${tid}','reschedule')">↩ Wants to reschedule</button>
          <button class="co-btn" id="co-cb-${tid}" onclick="setCallOutcome('${tid}','callback')">⏰ Call back later</button>
          <button class="co-btn" id="co-na-${tid}" onclick="setCallOutcome('${tid}','noanswer')">📵 No answer</button>
          <button class="co-btn" id="co-ni-${tid}" onclick="setCallOutcome('${tid}','notinterested')">✕ Not interested / Cancel</button>
          <button class="co-close" id="co-close-${tid}" disabled onclick="closeTask('${tid}')">Close reminder</button>`;
        card.appendChild(oc);
      }
    }
    return;
  }
  if(action==='close'){closeTask(tid);return;}
}

function setCallOutcome(tid,outcome){
  const t=S.tasks.find(x=>x.id===tid);if(!t)return;
  // Reset all buttons
  ['conf','rs','cb','na','ni'].forEach(k=>{
    const b=document.getElementById('co-'+k+'-'+tid);
    if(b)b.className='co-btn';
  });
  const closeBtn=document.getElementById('co-close-'+tid);

  if(outcome==='confirmed'){
    t.status='Confirmed';t.actionHistory=(t.actionHistory||'')+' | Confirmed '+nowTs();
    document.getElementById('co-conf-'+tid)?.classList.add('selected-confirmed');
    if(closeBtn)closeBtn.disabled=false;
    // Update linked appointment to Confirmed
    const linkedAppt=S.appointments.find(a=>a.id===t.linkedAppt||(a.mobile===t.mobile&&a.date>=todayStr()&&a.status!=='Cancelled'));
    if(linkedAppt){linkedAppt.status='Confirmed';if(linkedAppt.rowIdx)shPut(CFG.TABS.a,'K'+linkedAppt.rowIdx,'Confirmed');}
    renderAll();
    toast('✓ Appointment confirmed for '+t.name);

  } else if(outcome==='reschedule'){
    t.status='Reschedule';t.actionHistory=(t.actionHistory||'')+' | Reschedule '+nowTs();
    document.getElementById('co-rs-'+tid)?.classList.add('selected-reschedule');
    if(closeBtn)closeBtn.disabled=true;
    // Open reschedule form pre-filled
    const patient=S.patients.find(p=>p.mobile===t.mobile);
    openApptBooking(todayStr(1),'');
    if(t.mobile)setTimeout(()=>fillBookPatient(t.mobile,todayStr(1),fuPidOf(t.mobile,t.name)),80);
    toast('Opening booking form…');

  } else if(outcome==='callback'){
    t.status='Callback';t.actionHistory=(t.actionHistory||'')+' | Call back later '+nowTs();
    document.getElementById('co-cb-'+tid)?.classList.add('selected-noanswer');
    if(closeBtn)closeBtn.disabled=true;
    // Keep open, bump due by 1 day
    t.due=todayStr(1);t.carriedOver=false;
    if(t.rowIdx)shPut(CFG.TABS.t,'C'+t.rowIdx,t.due);
    toast('Reminder moved to tomorrow');

  } else if(outcome==='noanswer'){
    t.status='No Answer';t.actionHistory=(t.actionHistory||'')+' | No answer '+nowTs();
    t.retryCount=(t.retryCount||0)+1;
    document.getElementById('co-na-'+tid)?.classList.add('selected-noanswer');
    if(closeBtn)closeBtn.disabled=true;
    if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,'No Answer');shPut(CFG.TABS.t,'L'+t.rowIdx,String(t.retryCount));}
    toast('No answer — will retry (attempt '+(t.retryCount)+')');

  } else if(outcome==='notinterested'){
    t.status='Cancelled';t.actionHistory=(t.actionHistory||'')+' | Not interested '+nowTs();
    document.getElementById('co-ni-'+tid)?.classList.add('selected-noanswer');
    if(closeBtn){closeBtn.disabled=false;closeBtn.textContent='Close & cancel';}
    // Also cancel linked appointment
    const linkedAppt=S.appointments.find(a=>a.id===t.linkedAppt||(a.mobile===t.mobile&&a.date>=todayStr()&&a.status!=='Cancelled'));
    if(linkedAppt){linkedAppt.status='Cancelled';if(linkedAppt.rowIdx)shPut(CFG.TABS.a,'K'+linkedAppt.rowIdx,'Cancelled');}
    renderAll();
    toast('Marked as not interested');
  }

  if(t.rowIdx)shPut(CFG.TABS.t,'H'+t.rowIdx,t.status);
}

async function closeTask(tid){
  const t=S.tasks.find(x=>x.id===tid);if(!t)return;
  t.status='Done';t.resolvedAt=nowTs();
  haptic();
  toast('✓ Reminder closed');
  renderBriefing();updateBadges();
  if(t.rowIdx){
    shPut(CFG.TABS.t,'H'+t.rowIdx,'Done');
    shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt);
  }
  // Chain 30-day review nudge when 15-day is marked Done
  if(false){          // (the old 30-day review chain is retired: a person is asked for a review once)
    const alreadyHas=S.tasks.some(x=>x.type==='Google Review'&&x.detail?.startsWith('30-day')&&x.mobile===t.mobile&&x.status==='Pending');
    if(!alreadyHas){
      const rt2={id:uid(),createdAt:nowTs(),due:todayStr(CFG.FOLLOWUP_DEFAULT_DAYS*2),type:'Google Review',
        name:t.name,mobile:t.mobile,detail:'30-day reminder — '+t.name,
        status:'Pending',linkedAppt:'',linkedVisit:t.linkedVisit,
        retryCount:0,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
      S.tasks.push(rt2);
      shAppend(CFG.TABS.t,[rt2.id,rt2.createdAt,rt2.due,rt2.type,rt2.name,rt2.mobile,rt2.detail,rt2.status,'Both',rt2.linkedAppt||'',rt2.linkedVisit||'',0,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)rt2.rowIdx=r.rowIdx});
    }
  }
}

async function markCalled(tid){const t=S.tasks.find(x=>x.id===tid);if(!t)return;t.calledAt=nowTs();if(t.rowIdx)await shPut(CFG.TABS.t,`Q${t.rowIdx}`,t.calledAt);renderAll()}


function briefingTaskCard(t){
  const tColors={'Follow-up call':'b-amber','Confirmation call':'b-blue','No show':'b-red',
    'Rebook slot':'b-red','Inquiry callback':'b-amber','Fitness Certificate':'b-grey',
    'Doctor Review':'b-red'};
  const tc=tColors[t.type]||'b-grey';
  const waMsg=t.mobile?buildWaMsg(t):'';
  const retries=t.retryCount>0?`<span class="retry-badge">tried ${t.retryCount}x</span>`:'';
  const isDrReview=t.type==='Doctor Review';
  const extraActions=isDrReview?`
    <div style="margin-top:10px;padding-top:10px;border-top:0.5px solid var(--border)">
      <div style="font-size:11px;color:var(--texts);margin-bottom:8px">Doctor has reviewed this patient</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <input type="date" class="reopen-date" min="${todayStr(1)}" style="padding:6px 8px;border-radius:var(--r);border:1px solid var(--border);font-size:13px;font-family:inherit;color-scheme:light">
        <button class="btn bp bsm" onclick="closeTaskAction('${t.id}',true)">↩ Reopen for follow-up</button>
      </div>
      <button class="btn bo bsm bfl" style="margin-top:8px" onclick="closeTaskAction('${t.id}',false)">✓ Review done — close action</button>
    </div>`:'';
  return`<div class="tc" id="btc-${t.id}">
    <div class="tc-top">
      <div>
        <div class="tc-name" onclick="showP360ByMob('${t.mobile}','${escH(t.name)}')">${escH(t.name)}</div>
        <div class="cc-mob">📱 <a href="tel:${t.mobile}">${fmtMob(t.mobile)}</a></div>
        <div class="tc-det"><span class="badge ${tc}" style="margin-right:4px">${t.type}</span>${escH(t.detail||'')}${retries}</div>
      </div>
    </div>
    ${isDrReview?extraActions:`
    <div class="tc-acts" id="btc-acts-${t.id}">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
        <a href="tel:${t.mobile}" class="btn bred bsm" onclick="showCallOutcome('task','${t.id}')">📞 Call</a>
        ${waMsg?`<a href="${waMsg}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px"><svg width="20" height="20" viewBox="0 0 24 24"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.306A9.943 9.943 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2z"/></svg></a>`:''}
        <button class="btn bsl bsm" style="color:var(--texts)" onclick="dismissTask('${t.id}')">✕ Dismiss</button>
      </div>
    </div>
    <div class="cc-outcome" id="cc-outcome-${t.id}"></div>
    <div id="nudge-btc-${t.id}"></div>`}
  </div>`;
}

function showCallOutcome(type, id){
  // type = 'appt' | 'task'
  let outcomeEl = document.getElementById('cc-outcome-'+id);
  if(!outcomeEl){
    // Card not in DOM yet — render briefing first then retry ONCE only
    if(showCallOutcome._retrying) { showCallOutcome._retrying=false; return; }
    showCallOutcome._retrying=true;
    renderBriefing();
    setTimeout(()=>showCallOutcome(type,id),300);
    return;
  }
  showCallOutcome._retrying=false;
  outcomeEl.style.display = 'block';
  // on a short screen the choices can open below the visible area (e.g. under the courier payment buttons): bring them into view
  setTimeout(()=>{try{outcomeEl.scrollIntoView({block:'center',behavior:'smooth'})}catch(e){}},150);
  outcomeEl.innerHTML = `
    <div class="cc-outcome-lbl" style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--texts);margin-bottom:8px">Call outcome</div>
    <div class="outcome-pills">
      <button class="outcome-pill op-confirmed" onclick="setOutcomePill(this,'${type}','${id}','confirmed')">✓ Confirmed</button>
      <button class="outcome-pill op-reschedule" onclick="setOutcomePill(this,'${type}','${id}','reschedule')">📅 Reschedule</button>
      <button class="outcome-pill op-noanswer" onclick="setOutcomePill(this,'${type}','${id}','noanswer')">📵 No answer</button>
      <button class="outcome-pill op-notvisiting" onclick="setOutcomePill(this,'${type}','${id}','notvisiting')">✕ Not visiting</button>
      <button class="outcome-pill op-notreachable" onclick="setOutcomePill(this,'${type}','${id}','notreachable')">🚫 Not reachable</button>
    </div>
    <div id="cc-action-${id}" style="margin-top:6px"></div>
  `
}

function setOutcomePill(btn, type, id, value){
  // Update pill visual state
  btn.closest('.outcome-pills').querySelectorAll('.outcome-pill').forEach(b=>b.classList.remove('on'));
  btn.classList.add('on');
  // Store selection and trigger action
  btn.dataset.value = value;
  handleCallOutcomeChange(type, id, value);
}

function handleCallOutcomeChange(type, id, directValue){
  const val = directValue || document.getElementById('cc-sel-'+id)?.value;
  if(!val) return;
  const actionEl = document.getElementById('cc-action-'+id);
  if(!actionEl) return;

  if(val === 'confirmed'){
    actionEl.innerHTML = `<button class="btn bgrs bsm bfl" style="margin-top:6px" onclick="outcomeConfirm('${type}','${id}')">✓ Confirm appointment</button>`;
  } else if(val === 'reschedule'){
    actionEl.innerHTML = `<button class="btn bp bsm bfl" style="margin-top:6px" onclick="outcomeReschedule('${type}','${id}')">↩ Open reschedule form</button>`;
  } else if(val === 'notvisiting'){
    actionEl.innerHTML = `<button class="btn bred bsm bfl" style="margin-top:6px" onclick="outcomeNotVisiting('${type}','${id}')">✗ Log — not visiting anymore</button>`;
  } else if(val === 'noanswer'){
    actionEl.innerHTML = `<button class="btn bam bsm bfl" style="margin-top:6px" onclick="outcomeNoAnswer('${type}','${id}')">📵 Log no answer — keep in calls</button>`;
  } else if(val === 'notreachable'){
    actionEl.innerHTML = `<button class="btn bo bsm bfl" style="margin-top:6px" onclick="outcomeNoAnswer('${type}','${id}',true)">🚫 Log not reachable — keep in calls</button>`;
  }
}

function outcomeConfirm(type, id){
  if(type === 'appt'){
    updApptSt(id, 'Confirmed', {stay:true});
    haptic(); toast('✅ Appointment confirmed — card removed from calls');
    const a = S.appointments.find(x=>x.id===id);
    if(a){
      const p=S.patients.find(x=>x.mobile===a.mobile);
      showReviewNudge('btc-'+id,a.mobile,a.first+' '+a.last,a.reason||p?.complaint||'',p?.amount||'');
    }
    // Remove card from briefing calls after short delay (review nudge shows first)
    setTimeout(()=>{const c=document.getElementById('btc-'+id);if(c)c.remove();updateBadges();},600);
  } else {
    const t = S.tasks.find(x=>x.id===id);
    if(!t) return;
    // If task has a linkedAppt, confirm it
    if(t.linkedAppt) updApptSt(t.linkedAppt, 'Confirmed', {stay:true});
    t.status='Done'; t.resolvedAt=nowTs();
    if(t.rowIdx){ shPut(CFG.TABS.t,'H'+t.rowIdx,'Done'); shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt); }
    haptic(); toast('✅ '+t.name+' — confirmed');
      const card=document.getElementById('btc-'+id); if(card)card.remove();
  }
  updateBadges(); if(S.tab==='appts')renderCalendar();
  if(type!=='appt'){try{renderBriefing()}catch(e){}}        // the heading counts must follow the card that just left
}

function outcomeReschedule(type, id){
  // Capture ALL data BEFORE removing card or modifying state
  let aid='', mob='', name='', complaint='';
  if(type==='task'){
    const t=S.tasks.find(x=>x.id===id);
    if(t){
      aid=t.linkedAppt||'';
      mob=t.mobile||'';
      name=t.name||'';
      complaint=t.detail||'';
  S._rsTask={id:t.id,mobile:t.mobile};          // the call stays on the Briefing until the booking is actually made
    }
    
  } else {
    // appt type — get from appointments
    const a=S.appointments.find(x=>x.id===id);
    if(a){ aid=id; mob=a.mobile||''; name=a.first+' '+a.last; complaint=a.reason||''; }
  }

  if(aid){
    // Has a linked appointment — open reschedule form for it
    openRs(aid);
  } else {
    // No linked appointment (missed call, follow-up call) — open booking form pre-filled
    gotoTab('appts');
    toast('↩ Opening booking form for '+name+'…');
    setTimeout(()=>{
      openApptBooking(todayStr(1),'');
      setTimeout(()=>{
        // Pre-fill from patient DB first
        if(mob) fillBookPatient(mob, todayStr(1), fuPidOf(mob,name));
        // Then also fill manually in case patient not in DB
        setTimeout(()=>{
          const bf=document.getElementById('bk-first');
          const bl=document.getElementById('bk-last');
          const bm=document.getElementById('bk-mob');
          const br=document.getElementById('bk-reason');
          const parts=name.trim().split(' ');
          if(bf&&!bf.value) bf.value=parts[0]||'';
          if(bl&&!bl.value) bl.value=parts.slice(1).join(' ')||'';
          if(bm&&!bm.value) bm.value=mob;
          if(br&&!br.value&&complaint) br.value=complaint;
        },150);
      },100);
    },300);
  }
  haptic();
  updateBadges();
  if(type==='task'){try{renderBriefing()}catch(e){}}      // the heading counts must follow the card that just left
}

function outcomeNotVisiting(type, id){
  let name='', mobile='', detail='';
  if(type==='appt'){
    const a=S.appointments.find(x=>x.id===id);
    if(a){ name=a.first+' '+a.last; mobile=a.mobile; detail=a.reason||''; updApptSt(id,'Cancelled',{stay:true}); }
  } else {
    const t=S.tasks.find(x=>x.id===id);
    if(t){ name=t.name; mobile=t.mobile; detail=t.detail||'';
      t.status='Done'; t.resolvedAt=nowTs();
      if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,'Done');}
    }
  }
  // Create a Doctor Review task
  const reviewTask={
    id:uid(), rowIdx:0, createdAt:nowTs(), due:todayStr(0),
    type:'Doctor Review', name, mobile,
    detail:'Patient said not visiting anymore · '+detail,
    status:'Pending', retryCount:0, carriedOver:false, daysOverdue:0
  };
  reviewTask._session=true;S.tasks.push(reviewTask);
  const row=[reviewTask.id,reviewTask.createdAt,reviewTask.due,'Doctor Review',
    name,mobile,reviewTask.detail,'Pending','','','',0,'','','No',0,''];
  shAppend(CFG.TABS.t, row).then(r=>{if(r&&r.rowIdx)reviewTask.rowIdx=r.rowIdx;});
  haptic(); toast('⚠️ Logged — Doctor review task created for '+name);
  const card=document.getElementById('btc-'+id); if(card)card.remove();
  updateBadges(); renderBriefing();
}

function outcomeNoAnswer(type, id, notReachable=false){
  const label = notReachable ? 'Not reachable' : 'No answer';
  if(type==='appt'){
    // Convert appt reminder to a task so retry count works
    const a=S.appointments.find(x=>x.id===id);
    if(a){
      // Add to closedApptReminders so it doesn't show today again
      S.closedApptReminders.add(id);
      try{const d=JSON.parse(localStorage.getItem('dismissedAppts')||'[]');if(d.indexOf(id)<0){d.push(id);localStorage.setItem('dismissedAppts',JSON.stringify(d))}}catch(e){}      // stays closed for today even after the app is reopened (the retry call is queued for tomorrow)
      // Create a no-answer task for tomorrow
      const task={
        id:uid(), rowIdx:0, createdAt:nowTs(), due:todayStr(1),
        type:'Confirmation call', name:a.first+' '+a.last, mobile:a.mobile,
        detail:(notReachable?'Not reachable':'No answer')+' · '+fmtDateSh(a.date)+' '+a.slot,
        status:'No Answer', linkedAppt:id,
        retryCount:1, carriedOver:false, daysOverdue:0
      };
      S.tasks.push(task);
      shAppend(CFG.TABS.t,[task.id,task.createdAt,task.due,task.type,task.name,task.mobile,task.detail,'No Answer','',task.linkedAppt,'',1,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)task.rowIdx=r.rowIdx;});
    }
  } else {
    const t=S.tasks.find(x=>x.id===id);
    if(!t) return;
    t.status='No Answer'; t.retryCount=(t.retryCount||0)+1;
    t.due=todayStr(1); // push to tomorrow
    if(t.rowIdx){
      shPut(CFG.TABS.t,'H'+t.rowIdx,'No Answer');
      shPut(CFG.TABS.t,'L'+t.rowIdx,String(t.retryCount));
      shPut(CFG.TABS.t,'C'+t.rowIdx,t.due);
    }
  }
  haptic(); toast(`📵 ${label} logged — appears in tomorrow's calls`);
  // Update the card in place to show retry count — don't remove
  const card=document.getElementById('btc-'+id);
  if(card){
    const detEl=card.querySelector('.tc-det');
    if(detEl){
      const retryBadge=card.querySelector('.cc-attempts');
      if(retryBadge)retryBadge.remove();
      const span=document.createElement('span');
      span.className='cc-attempts';
      span.textContent=` · tried ${type==='task'?(S.tasks.find(x=>x.id===id)?.retryCount||1):1}x`;
      detEl.appendChild(span);
    }
    // Hide outcome dropdown, show it was logged
    const outcomeEl=document.getElementById('cc-outcome-'+id);
    if(outcomeEl)outcomeEl.innerHTML=`<div style="font-size:11px;color:var(--texts);padding-top:6px">📵 ${label} logged · showing in tomorrow's calls</div>`;
  }
  updateBadges();
  // Re-render briefing after short delay so card updates reliably
  setTimeout(()=>renderBriefing(),600);
}

function closeTaskAction(id, reopen=false){
  const t=S.tasks.find(x=>x.id===id);
  if(!t) return;
  if(reopen){
    // The doctor picks the follow-up DATE; the reminder call is the day before
    const card=document.getElementById('btc-'+id);
    if(card){
      const dEl=card.querySelector('.reopen-date');const d=dEl?dEl.value:'';
      if(!d||d<=todayStr(0)){toast('⚠️ Pick a follow-up date (tomorrow or later)');return;}
      t.due=fuDue(d); t.status='Pending'; t.type='Follow-up call'; t.detail='Follow-up on '+fmtDateSh(d)+' · '+(t.detail||'');
      if(t.rowIdx){shPut(CFG.TABS.t,'C'+t.rowIdx,t.due);shPut(CFG.TABS.t,'D'+t.rowIdx,'Follow-up call');shPut(CFG.TABS.t,'H'+t.rowIdx,'Pending');shPut(CFG.TABS.t,'G'+t.rowIdx,t.detail);}
      haptic(); toast('↩ Reopened — follow-up on '+fmtDateSh(d)+', reminder call '+fmtDateSh(t.due));
      card.remove();
    }
  } else {
    t.status='Done'; t.resolvedAt=nowTs();
    if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,'Done');shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt);}
    haptic(); toast('✓ Reviewed and closed');
    const card=document.getElementById('btc-'+id); if(card)card.remove();
  }
  updateBadges(); renderBriefing();
}

function dismissTask(id){
  const t=S.tasks.find(x=>x.id===id);
  if(!t) return;
  t.status='Done'; t.resolvedAt=nowTs();
  if(t.rowIdx) shPut(CFG.TABS.t,'H'+t.rowIdx,'Done');
  const card=document.getElementById('btc-'+id); if(card)card.remove();
  updateBadges(); renderBriefing();
  toast('✓ Action dismissed');
}

// the Tomorrow summary line opens and closes the list (it stays as you left it until you leave and reopen the Briefing)
window.tomToggle=function(){
  S._tomOpen=!S._tomOpen;
  document.querySelectorAll('#briefing-cnt .tom-card').forEach(c=>{c.style.display=S._tomOpen?'':'none'});
  const h=document.getElementById('tom-hdr');if(h)h.setAttribute('aria-expanded',String(S._tomOpen));
  const a=document.getElementById('tom-arrow');if(a)a.textContent=S._tomOpen?'Hide ▴':'Show ▾';
};
