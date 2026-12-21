// 12-SEARCH.JS

function showSearch(){pushScr('scr-search');document.getElementById('srch-inp').value='';document.getElementById('search-cnt').innerHTML='<div class="sl">Recent patients</div>'+recentHtml();setTimeout(()=>document.getElementById('srch-inp')?.focus(),100)}


function renderSearchRecent(){
  const el=document.getElementById('search-cnt');if(!el)return;
  el.innerHTML='<div class="sl">Recent patients</div>'+recentHtml();
}

function recentHtml(){
  return S.patients.slice(0,6).map(p=>{
    const[bg,tc]=avColor(p.first);
    const upcoming=S.appointments.find(a=>a.mobile===p.mobile&&a.date>=todayStr()&&!a.checkedIn&&a.status!=='Cancelled');
    return`<div class="qc" onclick="showP360ByMob('${jsq(p.mobile)}','${jsq(p.first+' '+p.last)}')"><div style="display:flex;align-items:center;gap:10px"><div class="av" style="background:${bg};color:${tc};width:36px;height:36px;font-size:12px">${initials(p.first,p.last)}</div><div style="flex:1"><div style="font-size:14px;font-weight:600">${escH(p.first)} ${escH(p.last)}</div><div style="font-size:12px;color:var(--texts)">${p.mobile||'No mobile'}${upcoming?' · '+fmtDateSh(upcoming.date):''}</div></div>${p.isRepeat?'<span class="badge b-red">⚠️</span>':'<span class="badge b-blue">New</span>'}</div></div>`;
  }).join('')||'<p style="font-size:13px;color:var(--texts)">No patients yet</p>';
}

function doSearch(){
  const q=document.getElementById('srch-inp').value.trim().toLowerCase();
  const cnt=document.getElementById('search-cnt');
  if(!q){cnt.innerHTML='<div class="sl">Recent patients</div>'+recentHtml();return;}
  const isNum=/^\d+$/.test(q);
  calcRepeat();
  const results=S.patients.filter(p=>{
    const mob=String(p.mobile||'').replace(/\s/g,'');
    const name=(p.first+' '+p.last).toLowerCase();
    const complaint=(p.complaint||'').toLowerCase();
    return mob.includes(q)||name.includes(q)||complaint.includes(q);
  });
  let h=`<div class="sl">Results for "${q}"</div>`;
  if(!results.length){
    h+=`<div class="empty"><div class="empty-ic">🔍</div><p>No patients found</p>`;
    if(isNum&&q.length===10){
      const appt=S.appointments.find(a=>a.mobile===q&&!a.checkedIn&&a.status!=='Cancelled');
      if(appt)h+=`<div style="margin-top:14px"><div class="alert al-b">Appointment: ${fmtDateSh(appt.date)} at ${CFG.SL[appt.slot]||appt.slot}</div><button class="btn br bfl" onclick="checkInAppt('${appt.id}')">Check in → queue</button></div>`;
      else h+=`<div style="margin-top:14px"><button class="btn br bfl" onclick="showNewPtOptions('${q}')">New patient — ${q}</button></div>`;
    }
    h+=`</div>`;
  } else {
    results.forEach(p=>{
      const[bg,tc]=avColor(p.first);
      const upcoming=S.appointments.find(a=>a.mobile===p.mobile&&a.date>=todayStr()&&!a.checkedIn&&a.status!=='Cancelled');
      h+=`<div class="qc" onclick="showP360ByMob('${jsq(p.mobile)}','${jsq(p.first+' '+p.last)}')"><div style="display:flex;align-items:center;gap:10px"><div class="av" style="background:${bg};color:${tc};width:36px;height:36px;font-size:12px">${initials(p.first,p.last)}</div><div style="flex:1"><div style="font-size:14px;font-weight:600">${escH(p.first)} ${escH(p.last)}</div><div style="font-size:12px;color:var(--texts)">${p.mobile||''}${p.location?' · '+p.location:''}${upcoming?' · '+fmtDateSh(upcoming.date):''}</div></div>${p.isRepeat?'<span class="badge b-red">⚠️</span>':'<span class="badge b-blue">New</span>'}</div></div>`;
    });
    if(isNum&&q.length===10){
      const appt=S.appointments.find(a=>a.mobile===q&&!a.checkedIn&&a.date===todayStr()&&a.status!=='Cancelled');
      if(appt)h+=`<div class="alert al-b" style="margin-top:8px">Today's appointment: ${CFG.SL[appt.slot]||appt.slot} · <button onclick="checkInAppt('${appt.id}')" style="background:none;border:none;color:var(--blue);font-weight:700;cursor:pointer;font-size:14px">Check in →</button></div>`;
    }
  }
  cnt.innerHTML=h;
}

const doSearchDebounced=debounce(doSearch,250);

const searchAddPatientDebounced=debounce(searchAddPatient,250);

const searchBookPatientDebounced=debounce(searchBookPatient,250);