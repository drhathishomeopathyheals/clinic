// 05-STARTUP.JS

async function loadAll(){
  const _started=Date.now();
  window.__failedTabs=new Set();
  // Restore dismissed appointment reminders from localStorage
  try{
    const dismissed=JSON.parse(localStorage.getItem('dismissedAppts')||'[]');
    dismissed.forEach(id=>S.closedApptReminders.add(id));
  }catch(e){}
  if(S.demoMode)return;
  try{
    // the medicine tab is read TOGETHER with the others, so the screen is never shown half-loaded (medicine-only patients missing for a moment)
    const[cr,ar,tr,ir,mr0,sr0,dr0]=await Promise.all([shRead(CFG.TABS.c),shRead(CFG.TABS.a),shRead(CFG.TABS.t),shRead(CFG.TABS.i),shRead(CFG.TABS.m),shRead(CFG.TABS.med),shRead(CFG.TABS.disp)]);
    // a save started/finished while we were reading -> this snapshot may be stale: discard it and retry shortly
    if(window.__pendingWrites>0||window.__lastWriteAt>_started){setTimeout(()=>window.loadAll(),3000);return false;}
    // the medicine tab is handled on its own: if it could not be read, what is on screen stays (below) - it never blocks the other tabs
    const medFailed=window.__failedTabs.has(CFG.TABS.m);window.__failedTabs.delete(CFG.TABS.m);
    const stockFailed=window.__failedTabs.has(CFG.TABS.med)||window.__failedTabs.has(CFG.TABS.disp);window.__failedTabs.delete(CFG.TABS.med);window.__failedTabs.delete(CFG.TABS.disp);   // the stock tabs never block the rest
    // some tab could not be read at all: keep what is on screen, never wipe it because of a network hiccup
    if(window.__failedTabs.size)return false;
    if(window.stockLoad)stockLoad(sr0,dr0,stockFailed);          // the medicine list, stock and dispensing history
    
    {   // cr: a successful read that returned nothing means the sheet is EMPTY, so the screen is cleared
      // Remember any patients added this session not yet in sheet
      const sessionPts=S.patients.filter(p=>p._session);
      var prevMed=(S.patients||[]).filter(p=>p.tab===CFG.TABS.m&&!p._session);                 // kept if the medicine tab cannot be read this time
      S.patients=cr.map((r,j)=>({r,j})).filter(({r})=>r[0]&&!_isHdr(r[0])).map(({r,j})=>({
        id:r[0],rowIdx:j+1,tab:CFG.TABS.c,ts:_T(r[1]),
        first:_T(r[2]),last:_T(r[3]),mobile:String(r[4]||''),location:_T(r[5]),
        ptype:r[6]||'New Patient',complaint:_T(r[7]),notes:_T(r[8]),
        status:(r[9]||'Waiting').trim(),doctorNote:_T(r[10]),amount:r[11]||'',
        followup:fuNorm(r[12]),isAppt:r[14]==='Yes',apptTime:(()=>{const v=normTime(r[15]);const m=v.match(/(\d{1,2}:\d{2})/);if(!m)return '';const[h,mi]=m[1].split(':');const hh=parseInt(h);return(hh<6||hh>22)?'':m[1];})(),dob:normDate(r[17]),sex:_T(r[18]),age:(r[19]==null?'':String(r[19]).trim()),
        source:_T(r[16]),time:fmtTime(r[1]),type:'Consultation',
        paymentCollected:(r[9]||'').trim()==='Checked Out'||(r[9]||'').trim()==='Done'&&!!(r[11]&&r[11]!='')
      }));
      // Re-add session patients whose row hasn't appeared in sheet yet
      const sheetIds=new Set(S.patients.map(p=>p.id));
      const _cv=new Set(S.patients.filter(x=>x.ptype==='Inquiry Patient'||x.ptype==='Medicine Collection').map(x=>String(x.mobile)+'|'+x.ts));
      // never resurrect a cached inquiry/medicine record whose visit has already been converted into a Consultations row
      // (unsaved-record preservation removed: the sheet is the single source of truth)
    }
    // visits already converted into a Consultations row (inquiry / medicine checked out) must not also appear as their original record
    const _conv=new Set(S.patients.filter(p=>p.tab===CFG.TABS.c&&(p.ptype==='Inquiry Patient'||p.ptype==='Medicine Collection'||p.type==='Medicine'||p.type==='Inquiry')).map(p=>String(p.mobile)+'|'+p.ts));   // includes a visit just converted in this session, so it never shows twice while the sheet catches up
    {   // ar: a successful read that returned nothing means the sheet is EMPTY, so the screen is cleared
      const sessionAppts=S.appointments.filter(a=>a._session);
      S.appointments=ar.map((r,j)=>({r,j})).filter(({r})=>r[0]&&!_isHdr(r[0])).map(({r,j})=>({
        id:r[0],rowIdx:j+1,bookedAt:_T(r[1]),first:_T(r[2]),last:_T(r[3]),
        mobile:String(r[4]||''),location:_T(r[5]),date:normDate(r[6]),slot:normTime(r[7]),
        reason:_T(r[8]),bookedBy:_T(r[9]),status:r[10]||'Booked',
        history:[],checkedIn:r[12]==='Yes',linkedVisit:_T(r[13]),source:_T(r[14])
      }));
      const sheetApptIds=new Set(S.appointments.map(a=>a.id));
      // (unsaved-record preservation removed: the sheet is the single source of truth)
    }
    {   // ir: a successful read that returned nothing means the sheet is EMPTY, so the screen is cleared
      const sessionInqs=(S.inquiries||[]).filter(i=>i._session);
      S.inquiries=ir.map((r,j)=>({r,j})).filter(({r})=>r[0]&&!_isHdr(r[0])).map(({r,j})=>({
        rowIdx:j+1,id:_T(r[0]),ts:_T(r[1]),first:_T(r[2]),last:_T(r[3]),
        mobile:String(r[4]||''),location:_T(r[5]),query:_T(r[6]),
        notes:_T(r[9]),status:r[8]||'No',detail:_T(r[6])
      }));
      const sheetInqIds=new Set(S.inquiries.map(i=>i.id));
      // (unsaved-record preservation removed: the sheet is the single source of truth)
      // Merge today's inquiries into S.patients so they show in queue
      const today=todayStr();
      const inqPatIds=new Set(S.patients.map(p=>p.id));
      S.inquiries.forEach(i=>{
        // Include inquiry patients from today OR those still active (not converted)
        const _d=i.ts?parseTs(i.ts):null;
        const iDate=_d?(_d.getFullYear()+'-'+String(_d.getMonth()+1).padStart(2,'0')+'-'+String(_d.getDate()).padStart(2,'0')):'';
        const isToday=iDate===today;
        const isActive=i.status!=='Checked Out'&&i.status!=='Done'&&String(i.status).toLowerCase()!=='yes'&&!_conv.has(String(i.mobile)+'|'+i.ts);
        const _isConv=String(i.status).toLowerCase()==='yes'||i.status==='Checked Out'||i.status==='Done'||_conv.has(String(i.mobile)+'|'+i.ts);
        if(!inqPatIds.has(i.id)&&!_isConv&&(isToday||isActive)){
          S.patients.unshift({
            id:i.id,rowIdx:i.rowIdx||0,tab:CFG.TABS.i,ts:i.ts,
            first:i.first,last:i.last||'',mobile:i.mobile,
            location:i.location||'',ptype:'Inquiry',complaint:i.query||'',
            notes:i.notes||'',status:'Waiting',doctorNote:'',amount:'',
            followup:'',isAppt:false,apptTime:'',source:'',
            time:'',type:'Inquiry',paymentCollected:false,dob:''
          });
        }
      });
    }
    {   // tr: a successful read that returned nothing means the sheet is EMPTY, so the screen is cleared
      const sessionTasks=S.tasks.filter(t=>t._session);
      S.tasks=tr.map((r,j)=>({r,j})).filter(({r})=>r[0]&&!_isHdr(r[0])).map(({r,j})=>({
        id:r[0],rowIdx:j+1,createdAt:_T(r[1]),due:normDate(r[2]),type:_T(r[3]),
        name:_T(r[4]),mobile:String(r[5]||''),detail:_T(r[6]),status:r[7]||'Pending',
        linkedAppt:_T(r[9]),linkedVisit:_T(r[10]),retryCount:parseInt(r[11])||0,
        actionHistory:_T(r[12]),resolvedAt:_T(r[13]),
        carriedOver:r[14]==='Yes',daysOverdue:parseInt(r[15])||0,calledAt:_T(r[16])
      }));
      const today=todayStr();
      S.tasks.forEach(t=>{if(t.status==='Pending'&&t.due&&t.due<today&&t.type!=='Appointment confirmation'){t.daysOverdue=Math.floor((new Date(today)-new Date(t.due))/86400000);t.carriedOver=true;}});
    }
    // Load medicine collection
    try{
      const mr=mr0;
      if(medFailed){                                                  // could not read it: keep the medicine entries and courier payments already on screen, and try again shortly (a few times)
        S.patients.push(...(prevMed||[]).filter(m=>!_conv.has(String(m.mobile)+'|'+m.ts)));
        window.__medRetry=(window.__medRetry||0)+1;
        if(window.__medRetry<=3&&((prevMed||[]).length||(S.courierPay||[]).length))setTimeout(()=>window.loadAll(),5000);
      } else if(mr.length>1){
        window.__medRetry=0;
        // Courier dispatches are not clinic visits, but the payment the patient made for the couriered medicine IS clinic revenue
        S.courierPay=mr.map((r,j)=>({r,j})).filter(({r})=>r[0]&&!_isHdr(r[0])&&r[6]==='Courier').map(({r,j})=>{
          const amount=parseInt(r[7])||0,note=_T(r[8]),k=_T(r[10]);
          const st=['To collect','Received','Not made','Refunded'].includes(k)?k:(/^CANCELLED/.test(note)?'Refunded':(amount>0?'Received':'To collect'));
          return{id:_T(r[0]),rowIdx:j+1,first:_T(r[2]),last:_T(r[3]),mobile:String(r[4]||''),med:_T(r[5]),amount,notes:note,paidOn:_T(r[9])||_T(r[1]),ts:_T(r[9])||_T(r[1]),status:st};
        });
        // Add to S.patients as medicine type entries for history tracking
        const medRows=mr.map((r,j)=>({r,j})).filter(({r})=>r[0]&&!_isHdr(r[0])&&r[6]!=='Courier').map(({r,j})=>({
          id:_T(r[0]),ts:_T(r[1]),first:_T(r[2]),last:_T(r[3]),
          mobile:String(r[4]||''),complaint:_T(r[5]),location:_T(r[6]),
          amount:r[7]||'',type:'Medicine',ptype:'Medicine Collection',
          tab:CFG.TABS.m,status:(r[7]===''||r[7]==null)?'Waiting':'Done',rowIdx:j+1
        }));
        S.patients.push(...medRows.filter(m=>!_conv.has(String(m.mobile)+'|'+m.ts)));
      } else { S.courierPay=[]; window.__medRetry=0; }
    }catch(e){}
    // Load patients master tab if available
    try{
      const pr=await shRead(CFG.TABS.p);
      if(window.masterLoad&&(pr.length>1||!window.__failedTabs.has(CFG.TABS.p)))masterLoad(pr);      // keep the Patients tab rows in memory so every update can MERGE with them
      if(pr.length>1){
        // Merge location data from Patients tab into S.patients
        const mobMap={};
        pr.filter(r=>r[0]&&r[0]!=='Mobile').forEach(r=>{
          mobMap[r[0]]={location:_T(r[3])};
        });
        S.patients.forEach(p=>{
          if(mobMap[p.mobile]){
            if(!p.location&&mobMap[p.mobile].location) p.location=mobMap[p.mobile].location;
          }
        });
      }
    }catch(e){}
    // Load fitness certs
    try{
      const fr=await shRead(CFG.TABS.fc);
      if(fr.length){
        const sessionFit=(S.fitnessCerts||[]).filter(f=>f._session);
      S.fitnessCerts=fr.filter(r=>r[0]&&!_isHdr(r[0])).map(r=>({
          id:r[0],ts:_T(r[1]),first:_T(r[2]),last:_T(r[3]),age:r[4]||'',sex:_T(r[5]),
          mobile:String(r[6]||''),aadhar:_T(r[7]),cert:_T(r[8]),amount:r[9]||'',
          payStatus:_T(r[10]),status:r[11]||'Done'
        }));
        const sheetFitIds=new Set(S.fitnessCerts.map(f=>f.id));
        // (unsaved-record preservation removed: the sheet is the single source of truth)
      }
    }catch(e){}
    if(window.__fmtRaw&&!window.__fmtWarned){window.__fmtWarned=true;console.warn('[format] The server returned dates/times as raw timestamps ('+window.__fmtRaw+' values); the app converted them. The Apps Script read action is not formatting Date cells.');}
    calcRepeat();renderAll();updateBadges();saveCache();
    return true;
  }catch(e){console.error('Load:',e);return false;}
}

function renderAll(){buildNavs();renderTab();}


function renderTab(){
  if(S.tab==='home')renderHome();
  if(S.tab==='queue')renderQueue();
  if(S.tab==='appts')renderCalendar();
  if(S.tab==='briefing')renderBriefing();
  if(S.tab==='analytics')renderAnalyticsGate();
  if(S.tab==='search')renderSearchRecent();
}

function updateBadges(){
  // Queue badge: patients actively in queue (Waiting + Call In + In Room)
  const today=todayStr();
  const qCount=S.patients.filter(p=>{
    if(!(p.status==='Waiting'||p.status==='Call In'||p.status==='In Room'))return false;
    try{const d=parseTs(p.ts||'');const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),dd=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${dd}`===today;}catch(e){return false;}
  }).length;
  document.querySelectorAll('[id^="nb-q"]').forEach(qEl=>{qEl.style.display=qCount>0?'flex':'none';qEl.textContent=qCount;});   // every nav copy, not just the first with this id

  // Briefing badge: overdue tasks + unclosed visits + payments pending
  const tasks=window.briefingCallsCount?briefingCallsCount():0;       // the SAME rules as the Briefing's Calls section (appointment confirmations + call tasks, nothing hidden is counted)
  const unclosed=S.patients.filter(p=>p.status==='In Room'||p.status==='Call In').length;
  const payments=S.patients.filter(p=>{
    if(!(p.status==='Done'&&p.amount&&!p.paymentCollected))return false;         // same rule as the Briefing (Checked Out = already paid)
    try{const d=parseTs(p.ts||'');const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),dd=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${dd}`===today;}catch(e){return false;}
  }).length;
  const brCount=tasks+unclosed+payments+(window.stockBadgeCount?stockBadgeCount():0);
  document.querySelectorAll('[id^="nb-br"]').forEach(brEl=>{brEl.style.display=brCount>0?'flex':'none';brEl.textContent=brCount;});
}

function pauseRefresh(){} // no-op — using smart merge instead


function manualRefresh(){
  const btn=document.getElementById('refresh-btn');
  if(btn){btn.style.opacity='0.5';btn.style.pointerEvents='none';}
  toast('🔄 Refreshing…');
  (async()=>{
    let ok=false;
    for(let i=0;i<5&&!ok;i++){                       // a refresh can be deferred while a save is in flight: try again instead of pretending
      try{ok=await loadAll()===true}catch(e){ok=false}
      if(!ok)await new Promise(r=>setTimeout(r,1500+i*600));
    }
    toast(ok?'✅ Data refreshed':'⚠️ Could not refresh — check your connection and try again');
    if(btn){btn.style.opacity='1';btn.style.pointerEvents='';}
  })();
}

function setupPAC(inputId, opts){
  // opts: { onSelect(patient), onNew(query), dropId }
  const inp = document.getElementById(inputId);
  if(!inp) return;
  // Wrap in relative div if not already
  if(!inp.parentElement.classList.contains('pac-wrap')){
    const wrap = document.createElement('div');
    wrap.className = 'pac-wrap';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
  }
  // Create drop
  let drop = document.getElementById(opts.dropId);
  if(!drop){
    drop = document.createElement('div');
    drop.id = opts.dropId;
    drop.className = 'pac-drop';
    drop.style.display = 'none';
    inp.parentElement.appendChild(drop);
  }
  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase();
    if(!q || q.length < 2){ drop.style.display='none'; return; }
    const isNum = /^\d+$/.test(q);
    // Deduplicate by mobile — keep most recent visit
    const seen = {};
    S.patients.forEach(p => {
      const name = (p.first+' '+p.last).toLowerCase();
      const mob = String(p.mobile||'').replace(/\s/g,'');
      if(name.includes(q) || mob.includes(q)){
        if(!seen[mob] || parseTs(p.ts) > parseTs(seen[mob].ts)) seen[mob] = p;
      }
    });
    const results = Object.values(seen).slice(0,8);
    if(!results.length && (!isNum || q.length < 10)){
      drop.style.display='none'; return;
    }
    let h = '';
    results.forEach(p => {
      const [bg,tc] = avColor(p.first);
      h += `<div class="pac-item" onclick="pacSelect('${opts.dropId}','${p.id}')">
        <div class="pac-av" style="background:${bg};color:${tc}">${escH(initials(p.first,p.last))}</div>
        <div><div class="pac-nm">${escH(p.first)} ${escH(p.last)}</div>
        <div class="pac-det">${p.mobile||''}${escH(p.location)?' · '+escH(p.location):''}${p.complaint?' · '+escH(p.complaint.substring(0,30)):''}</div></div>
      </div>`;
    });
    if(isNum && q.length === 10 && !results.length){
      h += `<div class="pac-new" onclick="pacNew('${escH(jsq(opts.dropId))}','${escH(jsq(q))}')">➕ New patient — ${escH(q)}</div>`;
    } else if(results.length === 0){
      h += `<div class="pac-new" onclick="pacNew('${escH(jsq(opts.dropId))}','${escH(jsq(q))}')">➕ Add as new patient</div>`;
    }
    drop.innerHTML = h;
    drop.style.display = 'block';
    // Store callbacks
    drop._onSelect = opts.onSelect;
    drop._onNew = opts.onNew;
  });
  // Close on outside click
  document.addEventListener('click', e => {
    if(!inp.parentElement.contains(e.target)) drop.style.display='none';
  }, true);
}

function pacSelect(dropId, patientId){
  const drop = document.getElementById(dropId);
  if(!drop) return;
  const p = S.patients.find(x=>x.id===patientId);
  if(p && drop._onSelect) drop._onSelect(p);
  drop.style.display = 'none';
}

function pacNew(dropId, query){
  const drop = document.getElementById(dropId);
  if(!drop) return;
  if(drop._onNew) drop._onNew(query);
  drop.style.display = 'none';
}

async function shClear(tab){
  // Apps Script does not support clear via shAppend
  // syncPatientsTab therefore APPENDS rows — sheet accumulates over time
  // Acceptable for Patients tab — deduplicate by Mobile in sheet using
  // Data → Remove duplicates on column A
  return;
}