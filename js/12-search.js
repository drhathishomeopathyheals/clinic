// 12-SEARCH.JS

function showSearch(){pushScr('scr-search');document.getElementById('srch-inp').value='';document.getElementById('search-cnt').innerHTML='<div class="sl">Recent patients</div>'+recentHtml();setTimeout(()=>document.getElementById('srch-inp')?.focus(),100)}


function renderSearchRecent(){
  const el=document.getElementById('search-cnt');if(!el)return;
  el.innerHTML='<div class="sl">Recent patients</div>'+recentHtml();
}

// ---- search works on PEOPLE, not on visit records: one row per person (mobile + name together, so family members on one number stay separate) ----
function searchPeople(){
  const by={};
  S.patients.forEach(p=>{
    const k=String(p.mobile||'').replace(/\D/g,'')+'|'+pNameKey(p);
    const e=by[k]||(by[k]={key:k,first:p.first,last:p.last,mobile:p.mobile||'',location:p.location||'',visits:0,inq:0,lastTs:-1,lastComplaint:'',complaints:[]});
    if(p.type==='Inquiry')e.inq++;else e.visits++;
    let t=-1;try{t=parseTs(p.ts||'').getTime();if(isNaN(t))t=-1}catch(x){}
    if(t>=e.lastTs){e.lastTs=t;e.lastComplaint=p.complaint||'';e.first=p.first;e.last=p.last;if(p.location)e.location=p.location}
    if(p.complaint)e.complaints.push(String(p.complaint).toLowerCase());
  });
  return Object.values(by);
}
function searchRow(e){
  const[bg,tc]=avColor(e.first);
  const dg=String(e.mobile||'').replace(/\D/g,''),nk=pNameKey(e);
  const upcoming=S.appointments.find(a=>String(a.mobile||'').replace(/\D/g,'')===dg&&(!dg||pNameKey(a)===nk)&&a.date>=todayStr()&&!a.checkedIn&&a.status!=='Cancelled');
  const lastD=e.lastTs>0?new Date(e.lastTs).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'';
  const meta=[(e.visits?e.visits+' visit'+(e.visits!==1?'s':''):'')+(e.inq?(e.visits?' · ':'')+e.inq+' inquir'+(e.inq!==1?'ies':'y'):''),lastD?'last '+lastD:'',e.lastComplaint].filter(Boolean).join(' · ');
  return `<div class="qc" onclick="showP360ByMob('${jsq(e.mobile)}','${jsq(e.first+' '+e.last)}')"><div style="display:flex;align-items:center;gap:10px"><div class="av" style="background:${bg};color:${tc};width:36px;height:36px;font-size:12px">${escH(initials(e.first,e.last))}</div><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600">${escH(e.first)} ${escH(e.last)}</div><div style="font-size:12px;color:var(--texts)">${escH(e.mobile||'no mobile')}${e.location?' · '+escH(e.location):''}${upcoming?' · 📅 '+fmtDateSh(upcoming.date):''}</div><div style="font-size:12px;color:var(--texts);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escH(meta)}</div></div>${e.visits>1?`<span class="badge b-red">${e.visits} visits</span>`:'<span class="badge b-blue">New</span>'}</div></div>`;
}
function recentHtml(){
  const ppl=searchPeople().filter(e=>e.visits>0).sort((a,b)=>b.lastTs-a.lastTs).slice(0,8);
  return ppl.map(searchRow).join('')||'<p style="font-size:13px;color:var(--texts)">No patients yet</p>';
}
function doSearch(){
  const q=document.getElementById('srch-inp').value.trim().toLowerCase();
  const cnt=document.getElementById('search-cnt');
  if(!q){cnt.innerHTML='<div class="sl">Recent patients</div>'+recentHtml();return;}
  const isNum=/^\d+$/.test(q);
  calcRepeat();
  const qd=q.replace(/\s/g,'');
  const toks=q.split(/\s+/).filter(Boolean);
  const scored=[];
  searchPeople().forEach(e=>{
    const mob=String(e.mobile||'').replace(/\s/g,''),name=(e.first+' '+e.last).toLowerCase();
    let tier=-1;
    if(name.startsWith(q)||(e.last||'').toLowerCase().startsWith(q)||(qd&&mob.startsWith(qd)))tier=0;
    else if(name.includes(q)||(qd&&mob.includes(qd))||(toks.length>1&&toks.every(t=>name.includes(t))))tier=1;       // several words match in ANY order ("sharma rahul")
    else if(e.complaints.some(c=>c.includes(q)))tier=2;
    if(tier>=0)scored.push({e,tier});
  });
  scored.sort((a,b)=>a.tier-b.tier||b.e.lastTs-a.e.lastTs);
  const results=scored.map(x=>x.e);
  let h=`<div class="sl">Results for "${escH(q)}"${results.length?' ('+results.length+(results.length===1?' person':' people')+')':''}</div>`;
  if(!results.length){
    h+=`<div class="empty"><div class="empty-ic">🔍</div><p>No patients found</p>`;
    if(isNum&&q.length===10){
      const appt=S.appointments.find(a=>a.mobile===q&&!a.checkedIn&&a.status!=='Cancelled');
      if(appt)h+=`<div style="margin-top:14px"><div class="alert al-b">Appointment: ${fmtDateSh(appt.date)} at ${CFG.SL[appt.slot]||appt.slot}</div><button class="btn br bfl" onclick="checkInAppt('${appt.id}')">Check in → queue</button></div>`;
      else h+=`<div style="margin-top:14px"><button class="btn br bfl" onclick="showNewPtOptions('${q}')">New patient — ${q}</button></div>`;
    }
    h+=`</div>`;
  } else {
    results.slice(0,40).forEach(e=>{h+=searchRow(e)});
    if(results.length>40)h+=`<div style="text-align:center;font-size:12px;color:var(--texts);padding:8px">Showing the 40 most relevant of ${results.length} — type more of the name or number to narrow it down.</div>`;
    if(isNum&&q.length===10){
      const appt=S.appointments.find(a=>a.mobile===q&&!a.checkedIn&&a.date===todayStr()&&a.status!=='Cancelled');
      if(appt)h+=`<div class="alert al-b" style="margin-top:8px">Today's appointment: ${CFG.SL[appt.slot]||appt.slot} · <button onclick="checkInAppt('${appt.id}')" style="background:none;border:none;color:var(--blue);font-weight:700;cursor:pointer">Check in</button></div>`;
    }
  }
  cnt.innerHTML=h;
}

const doSearchDebounced=debounce(doSearch,250);

const searchAddPatientDebounced=debounce(searchAddPatient,250);

const searchBookPatientDebounced=debounce(searchBookPatient,250);