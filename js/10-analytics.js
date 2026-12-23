// 10-ANALYTICS.JS

function renderAnalyticsGate(){
  const el=document.getElementById('analytics-cnt');
  if(!el)return;
  const toggleHTML=`<div style="display:flex;gap:8px;padding:12px 12px 4px">
    <button class="btn${S.anaView==='stats'?' bp':' bo'} bsm" onclick="S.anaView='stats';renderAnalyticsGate()">📊 Stats</button>
    <button class="btn${S.anaView==='directory'?' bp':' bo'} bsm" onclick="S.anaView='directory';renderAnalyticsGate()">👥 Patients</button>
  </div>`;
  if(S.anaView==='directory'){
    el.innerHTML=toggleHTML+`<div style="padding:0 12px 12px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin:12px 0 10px">
        <div>
          <div style="font-size:var(--fs-lg);font-weight:700">Patient Directory</div>
          <div style="font-size:var(--fs-sm);color:var(--texts)" id="pt-dir-count">—</div>
        </div>
      </div>
      <input class="fi" id="pt-dir-search" placeholder="Search name, mobile, complaint…" oninput="renderPatientDirectory()" style="margin-bottom:12px" autocomplete="off">
      <div id="pt-dir-cnt"></div>
    </div>`;
    renderPatientDirectory();
    return;
  }
  renderAnalytics(toggleHTML);
}

function renderAnalytics(toggleHTML=''){
  const el=document.getElementById('analytics-cnt');if(!el){setTimeout(()=>renderAnalyticsGate(),100);return;}
  try{
  const pts=filterPeriod(S.patients,S.period);
  const total=pts.length,newPts=pts.filter(p=>!p.isRepeat).length,repeat=pts.filter(p=>p.isRepeat).length;
  const visitRev=pts.reduce((s,p)=>s+(parseInt(p.amount)||0),0);
  const courierRev=filterPeriod((S.courierPay||[]).filter(c=>c.status==='Received'&&c.amount>0).map(c=>({ts:c.paidOn||c.ts,amount:c.amount})),S.period).reduce((s,c)=>s+c.amount,0);   // courier-medicine payments, counted on the date they were confirmed
  const rev=visitRev+courierRev;
  const ms=window.medStats?medStats(pts):{visits:0,units:0,courierVisits:0,courierRev:0,pending:0,done:0,top:[]};
  const courierAll=courierRev+ms.courierRev;                                  // old courier payments + visits ticked for courier (dismissed ones excluded)
  const avg=total>0?Math.round(visitRev/total):0;
  const repeatRate=total>0?Math.round(repeat/total*100):0;
  const complaints={};pts.forEach(p=>{if(p.complaint){const k=p.complaint.toLowerCase().trim();complaints[k]=(complaints[k]||0)+1}});
  const topC=Object.entries(complaints).sort((a,b)=>b[1]-a[1]).slice(0,6);const maxC=topC[0]?.[1]||1;
  const locations={};pts.forEach(p=>{if(p.location)locations[p.location.trim()]=(locations[p.location.trim()]||0)+1});
  const topL=Object.entries(locations).sort((a,b)=>b[1]-a[1]).slice(0,5);const maxL=topL[0]?.[1]||1;
  const sources={};pts.forEach(p=>{if(p.source)sources[p.source]=(sources[p.source]||0)+1});
  const topS=Object.entries(sources).sort((a,b)=>b[1]-a[1]);const maxS=topS[0]?.[1]||1;
  let h=toggleHTML+`<div class="psel">${['yesterday','today','week','month','3m','year','all'].map(p=>`<button class="pb${S.period===p?' on':''}" onclick="setPeriod('${p}')">${{yesterday:'Yest.',today:'Today',week:'Week',month:'Month','3m':'3M',year:'Year',all:'All'}[p]}</button>`).join('')}</div>
  <div class="stats3">
    <div class="sbox" onclick="showDrill('all','All patients')"><div class="sbox-n" style="color:#111827">${total}</div><div class="sbox-l">Total patients</div></div>
    <div class="sbox"><div class="sbox-n" style="color:var(--greend)">${fmtRev(rev)}</div><div class="sbox-l">Revenue${courierAll>0?`<div style="font-size:10px;font-weight:500;margin-top:2px">of which courier ${fmtRev(courierAll)}</div>`:''}</div></div>
    <div class="sbox" onclick="showDrill('repeat','Repeat patients')"><div class="sbox-n" style="color:var(--greend)">${repeat}</div><div class="sbox-l">Repeat patients</div></div>
    <div class="sbox"><div class="sbox-n" style="color:#111827">${fmtRev(avg)}</div><div class="sbox-l">Avg per patient</div></div>
  </div>
  ${ms.visits?`<div class="stats3" style="margin-bottom:14px">
    <div class="sbox" onclick="showDrill('meds','Visits with medicines')"><div class="sbox-n" style="color:#111827">${ms.visits}</div><div class="sbox-l">Visits with medicines</div></div>
    <div class="sbox"><div class="sbox-n" style="color:#111827">${ms.units}</div><div class="sbox-l">Medicines given (units)</div></div>
    <div class="sbox" onclick="showDrill('courier','Couriered visits')"><div class="sbox-n" style="color:#1d4ed8">${ms.courierVisits}</div><div class="sbox-l">Couriers${ms.courierVisits?`<div style="font-size:10px;font-weight:500;margin-top:2px">${ms.pending} pending · ${ms.done} done</div>`:''}</div></div>
  </div>
  ${ms.top.length?`<div style="background:#fff;border-radius:var(--r);padding:12px;margin-bottom:14px;box-shadow:var(--sh)"><div style="font-size:13px;color:var(--texts);font-weight:600;margin-bottom:6px">Most given medicines</div>${ms.top.map(([n,q])=>`<div style="display:flex;justify-content:space-between;font-size:13px;padding:3px 0"><span>${escH(n)}</span><b>${q}</b></div>`).join('')}</div>`:''}`:''}
  <div style="background:#fff;border-radius:var(--r);padding:12px;margin-bottom:14px;box-shadow:var(--sh)">
    <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px"><span style="color:var(--texts);font-weight:600;cursor:pointer" onclick="showDrill('new','New patients')">New (${newPts})</span><span style="color:var(--greend);font-weight:600;cursor:pointer" onclick="showDrill('repeat','Repeat patients')">Repeat (${repeat}) · ${repeatRate}%</span></div>
    <div class="rep-bar"><div style="width:${total?Math.round(newPts/total*100):50}%;background:var(--greym);border-radius:5px 0 0 5px;min-width:${newPts?4:0}px"></div><div style="width:${total?Math.round(repeat/total*100):50}%;background:var(--greend);border-radius:0 5px 5px 0;min-width:${repeat?4:0}px"></div></div>
  </div>`;
  h+=`<div class="ana-cols-wrap">`;
  // ── Visit type breakdown ──
  const typeCount={Consultation:0,Inquiry:0,Medicine:0,'Fitness Cert':0};
  pts.forEach(p=>{
    const t=p.ptype||p.type||'';
    if(t.toLowerCase().includes('inquiry')||t==='Inquiry callback')typeCount['Inquiry']++;
    else if(t.toLowerCase().includes('medicine')||t==='Medicine')typeCount['Medicine']++;
    else typeCount['Consultation']++;
  });
  // Also count from S.inquiries directly (uses createdAt as ts)
  const inqForPeriod = filterPeriod(
    (S.inquiries||[]).map(i=>({...i, ts:i.ts||i.createdAt||''})),
    S.period
  );
  typeCount['Inquiry'] += inqForPeriod.length;
  // Add fitness certs for the period
  const _fitForBreakdown=filterPeriod(S.fitnessCerts||[],S.period);
  typeCount['Fitness Cert']=_fitForBreakdown.length;
  const typeMax=Math.max(...Object.values(typeCount),1);
  const typeColors={'Consultation':'var(--red)','Inquiry':'var(--amber)','Medicine':'var(--greend)','Fitness Cert':'var(--blue)'};
  h+=`<div style="background:#fff;border-radius:var(--r);padding:12px;margin-bottom:14px;box-shadow:var(--sh)">
    <div style="font-size:var(--fs-xs);font-weight:700;color:var(--texts);text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px">Visit breakdown</div>
    ${Object.entries(typeCount).map(([type,n])=>`
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:7px">
        <div style="font-size:var(--fs-sm);min-width:90px;color:var(--text)">${type}</div>
        <div style="flex:1;background:var(--bg);border-radius:4px;height:8px"><div style="width:${Math.round(n/typeMax*100)}%;background:${typeColors[type]};height:8px;border-radius:4px;transition:width .3s"></div></div>
        <div style="font-size:var(--fs-sm);font-weight:700;min-width:24px;text-align:right">${n}</div>
      </div>`).join('')}
  </div>`;
  if(topC.length){h+=`<div><div class="sl">Top complaints</div>`;topC.forEach(([c,n])=>{h+=`<div class="ana-row" onclick="showDrill('complaint','${escH(jsq(c))}')"><div class="ana-info"><div class="ana-name" style="text-transform:capitalize">${escH(c)}</div><div class="ana-bar"><div class="ana-fill" style="width:${Math.round(n/maxC*100)}%;background:var(--blue)"></div></div></div><div class="ana-count">${n}</div><div style="color:var(--texts);font-size:18px">›</div></div>`});h+=`</div>`;}
  // ── Fitness Certificate Analytics ──
  const _fitAll=S.fitnessCerts||[];
  const _fitP=filterPeriod(_fitAll,S.period);
  if(_fitAll.length>0){
    const _fitRev=_fitP.reduce((s,f)=>s+(parseInt(f.amount)||0),0);
    const _byType={};_fitP.forEach(f=>{_byType[f.cert]=(_byType[f.cert]||0)+1;});
    const _maxF=Math.max(...Object.values(_byType),1);
    h+=`<div class="sl" style="margin:16px 0 8px">Fitness Certificates</div>`;
    h+=`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
      <div class="sbox"><div class="sbox-n" style="color:var(--blue)">${_fitP.length}</div><div class="sbox-l">Certificates issued</div></div>
      <div class="sbox"><div class="sbox-n" style="color:var(--greend)">₹${_fitRev.toLocaleString('en-IN')}</div><div class="sbox-l">Revenue</div></div>
    </div>`;
    Object.entries(_byType).sort((a,b)=>b[1]-a[1]).forEach(([type,count])=>{
      h+=`<div class="ana-row"><div class="ana-info"><div class="ana-name">${escH(type)}</div><div class="ana-bar"><div class="ana-fill" style="width:${Math.round(count/_maxF*100)}%;background:var(--blue)"></div></div></div><div class="ana-count" style="color:var(--blue)">${count}</div></div>`;
    });
    // Individual cert cards
    h+=`<div class="sl" style="margin:12px 0 6px">Issued certificates</div>`;
    h+=`<div style="background:#fff;border-radius:var(--rl);overflow:hidden;border:0.5px solid var(--border)">`;
    _fitP.forEach((f,i)=>{
      h+=`<div style="padding:12px 14px${i>0?';border-top:1px solid var(--border)':''}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <div style="font-size:14px;font-weight:600">${escH(f.first)} ${escH(f.last)}</div>
            <div style="font-size:12px;color:var(--texts);margin-top:2px">${escH(f.cert)} · ${escH(f.age)}y ${escH(f.sex||'')}</div>
            <div style="font-size:12px;color:var(--texts)">${f.mobile||''} ${f.aadhar?'· Aadhar: '+f.aadhar:''}</div>
          </div>
          <div style="text-align:right;flex-shrink:0;margin-left:8px">
            ${f.amount?`<div style="font-size:13px;font-weight:700;color:var(--greend)">₹${parseInt(f.amount).toLocaleString('en-IN')}</div>`:''}
            <div style="font-size:11px;color:var(--texts)">${f.payStatus||''}</div>
            <div style="font-size:11px;color:var(--texts)">${f.ts?f.ts.split(',')[0]:''}</div>
          </div>
        </div>
      </div>`;
    });
    h+=`</div>`;
  }
  if(topL.length){h+=`<div><div class="sl">Top locations</div>`;topL.forEach(([l,n])=>{h+=`<div class="ana-row" onclick="showDrill('location','${escH(jsq(l))}')"><div class="ana-info"><div class="ana-name">${escH(l)}</div><div class="ana-bar"><div class="ana-fill" style="width:${Math.round(n/maxL*100)}%;background:var(--blue)"></div></div></div><div class="ana-count">${n}</div><div style="color:var(--texts);font-size:18px">›</div></div>`});h+=`</div>`;}
  h+=`</div>`;
  if(topS.length){h+=`<div class="sl">Footfall source</div>`;topS.forEach(([src,n])=>{h+=`<div class="ana-row"><div class="ana-info"><div class="ana-name">${escH(src)}</div><div class="ana-bar"><div class="ana-fill" style="width:${Math.round(n/maxS*100)}%;background:var(--green)"></div></div></div><div class="ana-count">${n}</div></div>`})}
  // ── REVIEW CONVERSION TRACKING ──
  const revTasks=S.tasks.filter(t=>t.type==='Google Review');
  const revSent=revTasks.filter(t=>t.calledAt||t.status==='Done').length;
  const revPending=revTasks.filter(t=>t.status==='Pending'||t.status==='No Answer').length;
  const lapsedCount=Object.values(lastVisitMap(S.patients)).filter(({date,patient})=>{
    const days=Math.floor((new Date(todayStr())-date)/86400000);
    if(days<CFG.LAPSED_DAYS)return false;
    return !S.appointments.some(a=>a.mobile===patient.mobile&&a.date>=todayStr()&&a.status!=='Cancelled');
  }).length;
  h+=`<div class="sl">Revenue signals</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:12px">
    <div class="sbox" style="cursor:default">
      <div class="sbox-n" style="font-size:24px;color:var(--greend)">${revSent}</div>
      <div class="sbox-l">Reviews requested</div>
    </div>
    <div class="sbox" style="cursor:default">
      <div class="sbox-n" style="font-size:24px;color:var(--amber)">${revPending}</div>
      <div class="sbox-l">Review tasks pending</div>
    </div>
    <div class="sbox" style="cursor:default">
      <div class="sbox-n" style="font-size:24px;color:var(--red)">${lapsedCount}</div>
      <div class="sbox-l">Lapsed patients</div>
    </div>
    <div class="sbox" onclick="gotoTab('briefing')" style="cursor:pointer;background:var(--redl)">
      <div class="sbox-n" style="font-size:24px;color:var(--red)">→</div>
      <div class="sbox-l" style="color:var(--red)">Go to Briefing</div>
    </div>
  </div>`;
  
  // Google Review Sent List
  const grAll=(S.tasks||[]).filter(t=>t.type==='Google Review'&&t.status==='Sent');
  const grSent=filterPeriod(grAll.map(t=>({...t,ts:t.sentAt||t.calledAt||t.createdAt})),S.period).sort((a,b)=>parseTs(b.sentAt||b.calledAt||b.createdAt)-parseTs(a.sentAt||a.calledAt||a.createdAt));
  if(grSent.length>0){
    const grHtml=grSent.map((t,i)=>{
      const daysAgo=Math.floor((Date.now()-parseTs(t.sentAt||t.calledAt||t.createdAt))/86400000);
      const daysLabel=daysAgo===0?'Today':daysAgo===1?'1d ago':daysAgo+'d ago';
      const amtLabel=t.amount?'\u20B9'+parseInt(t.amount).toLocaleString('en-IN'):'\u2014';
      const complaint=(t.complaint||t.detail||'').replace('Review link sent \u00B7 ','').split(' \u00B7 ')[0]||'\u2014';
      const resendMsg=encodeURIComponent('Hi '+t.name+'! Just a gentle reminder \u2014 we\'d love your review at '+CFG.DR_NAME+'\'s Clinic!\n\n'+CFG.REVIEW+'\n\nThank you!');
      const bt=i>0?'border-top:0.5px solid var(--border)':'';
      return `<div style="display:grid;grid-template-columns:1fr 68px 52px 60px;gap:6px;padding:9px 12px;align-items:center;${bt}">
        <div><div style="font-size:13px;font-weight:700;color:var(--text)">${escH(t.name)}</div><div style="font-size:11px;color:var(--texts)">${escH(complaint)}</div></div>
        <div style="font-size:13px;font-weight:600;color:var(--greend)">${amtLabel}</div>
        <div style="font-size:11px;font-weight:${daysAgo>7?700:400};color:${daysAgo>7?'var(--amber)':'var(--texts)'}">${daysLabel}</div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px">
          ${t.mobile?`<a href="https://wa.me/${CFG.COUNTRY_CODE}${t.mobile}?text=${resendMsg}" style="text-decoration:none"><button class="btn bsl bxs" style="font-size:10px;padding:3px 7px">↩ Send again</button></a>`:''}
          <div style="font-size:9px;color:var(--texts);line-height:1.3;text-align:right;max-width:70px">Check Google first</div>
        </div>
      </div>`;
    }).join('');
    h+=`<div class="sl" style="margin:16px 0 8px">\u2B50 Google reviews \u2014 link sent (${grSent.length})</div>
    <div style="background:#fff;border-radius:var(--r);overflow:hidden;border:0.5px solid var(--border);margin-bottom:14px">
      <div style="display:grid;grid-template-columns:1fr 68px 52px 60px;gap:6px;padding:7px 12px;background:var(--greyl);font-size:10px;font-weight:700;color:var(--texts);text-transform:uppercase;letter-spacing:.04em">
        <div>Patient</div><div>Amount</div><div>Sent</div><div></div>
      </div>
      ${grHtml}
    </div>`;
  }

  el.innerHTML=h;
  }catch(err){
    console.error('renderAnalytics error:',err);
    el.innerHTML=`<div class="empty" style="padding:24px"><p style="color:var(--red);font-weight:700">Analytics error</p><p style="font-size:var(--fs-sm);color:var(--texts);margin-top:8px">${err.message}</p></div>`;
  }
}

function setPeriod(p){S.period=p;renderAnalyticsGate()}


function renderPatientDirectory(){
  const el = document.getElementById('pt-dir-cnt');
  if(!el) return;

  const q = (document.getElementById('pt-dir-search')?.value||'').toLowerCase().trim();

  // Build deduplicated map
  const map = {};
  const visits = {};
  S.patients.forEach(p => {
    const mob = (p.mobile||'').trim();
    if(!mob) return;
    if(!map[mob] || parseTs(p.ts) > parseTs(map[mob].ts)) map[mob] = p;
    visits[mob] = (visits[mob]||0) + 1;
  });

  let patients = Object.values(map);

  // Filter
  if(q){
    patients = patients.filter(p =>
      (p.first+' '+p.last).toLowerCase().includes(q) ||
      (p.mobile||'').includes(q) ||
      (p.complaint||'').toLowerCase().includes(q) ||
      (p.location||'').toLowerCase().includes(q)
    );
  }

  // Sort by last visit desc
  patients.sort((a,b) => parseTs(b.ts) - parseTs(a.ts));

  const total = Object.keys(map).length;
  el.innerHTML = patients.length === 0
    ? `<div class="empty" style="padding:24px">No patients match "${escH(q)}"</div>`
    : patients.map(p => {
        const v = visits[p.mobile]||1;
        const lastDate = (p.ts||'').substring(0,10);
        const daysAgo = Math.floor((Date.now()-new Date(lastDate))/86400000);
        const daysLabel = daysAgo===0?'Today':daysAgo===1?'Yesterday':daysAgo+'d ago';
        const totalRev = S.patients.filter(x=>x.mobile===p.mobile).reduce((s,x)=>s+(parseInt(x.amount)||0),0);
        return `<div class="tc" style="margin-bottom:8px;cursor:pointer" onclick="showP360ByMob('${p.mobile}','${escH(p.first)} ${escH(p.last)}')">
          <div class="tc-top">
            <div>
              <div class="tc-name">${escH(p.first)} ${escH(p.last)}</div>
              <div class="tc-det">${p.mobile} · ${escH(p.location||'—')}</div>
              <div class="tc-det" style="margin-top:2px;color:var(--texts)">${escH(p.complaint||'—')}</div>
            </div>
            <div style="text-align:right;flex-shrink:0">
              <div style="font-size:11px;color:var(--texts)">${daysLabel}</div>
              <div style="font-size:11px;color:var(--blue);margin-top:2px">${v} visit${v!==1?'s':''}</div>
              ${totalRev>0?`<div style="font-size:11px;color:var(--greend);font-weight:600;margin-top:1px">₹${totalRev.toLocaleString('en-IN')} total</div>`:''}
            </div>
          </div>
        </div>`;
      }).join('');

  // Update count
  const countEl = document.getElementById('pt-dir-count');
  if(countEl) countEl.textContent = q ? `${patients.length} of ${total}` : `${total} patients`;
}

function showP360(pid){
  const p=S.patients.find(x=>x.id===pid);if(!p)return;
  showP360ByMob(p.mobile,p.first+' '+p.last);
}

function showP360ByMob(mobile, nameHint=''){
  if(!mobile&&!nameHint)return;                       // a patient with NO mobile is opened by NAME
  let visits=S.patients.filter(x=>mobile?(x.mobile&&x.mobile===mobile):!x.mobile)
    .sort((a,b)=>parseTs(b.ts)-parseTs(a.ts));
  // the card is for ONE person: people (a family) can share a mobile number
  const _nk=nameHint?pNameKey({first:String(nameHint).split(' ')[0],last:String(nameHint).split(' ').slice(1).join(' ')}):'';
  const _mine=_nk?visits.filter(x=>pNameKey(x)===_nk):[];
  const _byName=_mine.length>0;if(_byName)visits=_mine;
  if(!mobile&&!_byName){toast('No history found for '+nameHint);return}
  const _ok=x=>!_byName||pNameKey(x)===_nk;
  const appt=S.appointments.find(a=>a.mobile===mobile&&a.status!=='Cancelled'&&_ok(a));
  const p=visits[0]||{
    first:(appt?.first||nameHint.split(' ')[0]||''),
    last:(appt?.last||nameHint.split(' ').slice(1).join(' ')||''),
    mobile, location:appt?.location||'', isRepeat:false
  };
  pushScr('scr-p360');
  document.getElementById('p360-name').textContent=`${p.first} ${p.last}`;
  document.getElementById('p360-bc').innerHTML=`<span onclick="goBack()">Home</span> › <span>${escH(p.first)} ${escH(p.last)}</span>`;
  const[bg,tc]=avColor(p.first);
  const upcoming=S.appointments.filter(a=>a.mobile===mobile&&a.date>=todayStr()&&!a.checkedIn&&a.status!=='Cancelled'&&_ok(a));
  const inquiries=(S.inquiries||[]).filter(i=>i.mobile===mobile&&_ok(i)).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts));
  const fitCerts=(S.fitnessCerts||[]).filter(f=>f.mobile===mobile&&_ok(f)).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts));

  // Visit type breakdown
  const breakdown={Consultation:0,Followup:0,Medicine:0,Inquiry:inquiries.length,'Fitness Cert':fitCerts.length};
  visits.forEach(v=>{
    const t=v.type||v.ptype||'';
    if(t==='Medicine'||t.toLowerCase().includes('medicine')) breakdown['Medicine']++;
    else if(t==='Followup'||t==='Follow-up'||t==='Followup') breakdown['Followup']++;
    else breakdown['Consultation']++;
  });
  const totalVisits=visits.length+inquiries.length+fitCerts.length;
  const consultRev=visits.reduce((s,v)=>s+(parseInt(v.amount)||0),0);
  const fitRev=fitCerts.reduce((s,f)=>s+(parseInt(f.amount)||0),0);
  const totalRev=consultRev+fitRev;
  const waFu=mobile?waLink(mobile,`Hi ${escH(p.first)}! Reminder for your follow-up with '+CFG.NAME+'. Please call us. 🏥`):'';
  const waRev=mobile?waLink(mobile,`Hi ${escH(p.first)}! Hope you're feeling better. We'd love a review — it helps others find us. 🙏
${CFG.REVIEW}`):'';

  let h=`<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">
    <div class="av" style="background:${bg};color:${tc};width:48px;height:48px;font-size:16px">${escH(initials(p.first,p.last))}</div>
    <div style="flex:1"><div style="font-size:17px;font-weight:700">${escH(p.first)} ${escH(p.last)}</div>
    <div style="font-size:13px;color:var(--texts)">${escH([mobile,p.location].filter(Boolean).join(' · '))}</div></div>
    ${p.isRepeat?'<span class="badge b-red">↩ Repeat</span>':'<span class="badge b-blue">New</span>'}
  </div>
  <div class="stats3" style="grid-template-columns:1fr 1fr 1fr;margin-bottom:12px">
    <div class="sbox" style="padding:12px"><div class="sbox-n" style="font-size:24px">${totalVisits}</div><div class="sbox-l">Total visits</div></div>
    <div class="sbox" style="padding:12px"><div class="sbox-n" style="font-size:20px;color:var(--greend)">${fmtRev(totalRev)}</div><div class="sbox-l">Total paid</div></div>
    <div class="sbox" style="padding:12px"><div class="sbox-n" style="font-size:24px">${upcoming.length}</div><div class="sbox-l">Upcoming</div></div>
  </div>`;

  h+=mobile?fuOthersHtml(mobile,p):'';      // who else uses this number (not for people with no number)
  h+=fuCardHtml(visits);          // follow-up: see it, set it, change it

  // Visit breakdown bars
  const breakdownItems=Object.entries(breakdown).filter(([,n])=>n>0);
  if(breakdownItems.length>1){
    const typeColors={Consultation:'var(--red)',Followup:'var(--blue)','Follow-up':'var(--blue)',Medicine:'var(--greend)',Inquiry:'var(--amber)','Fitness Cert':'var(--blue)'};
    const maxN=Math.max(...breakdownItems.map(([,n])=>n),1);
    h+=`<div style="background:#fff;border-radius:var(--r);padding:12px;margin-bottom:12px;border:0.5px solid var(--border)">
      <div style="font-size:10px;font-weight:700;color:var(--texts);text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px">Visit breakdown</div>`;
    breakdownItems.forEach(([type,n])=>{
      const color=typeColors[type]||'var(--texts)';
      h+=`<div style="display:flex;align-items:center;gap:8px;margin-bottom:7px">
        <div style="font-size:12px;min-width:90px;color:var(--text)">${type}</div>
        <div style="flex:1;background:var(--greyl);border-radius:4px;height:7px">
          <div style="width:${Math.round(n/maxN*100)}%;background:${color};height:7px;border-radius:4px"></div>
        </div>
        <div style="font-size:12px;font-weight:700;min-width:20px;text-align:right;color:${color}">${n}</div>
      </div>`;
    });
    h+=`</div>`;
  }

  // Upcoming appointments
  if(upcoming.length) upcoming.forEach(a=>{
    h+=`<div style="background:var(--bluel);border:1px solid var(--bluem);border-radius:var(--rl);padding:14px;margin-bottom:10px">
      <div style="font-size:11px;font-weight:700;color:var(--blue);margin-bottom:3px">Upcoming appointment</div>
      <div style="font-size:16px;font-weight:700;color:var(--blue)">${fmtDateSh(a.date)} · ${CFG.SL[a.slot]||a.slot}</div>
      <div style="font-size:13px;color:var(--blue);margin-bottom:10px">${escH(a.reason)} · ${a.status}</div>
      <div style="display:flex;gap:7px;flex-wrap:wrap">
        <button class="btn bgr bsm" onclick="updApptSt('${a.id}','Confirmed')">✓ Confirmed</button>
        <button class="btn bam bsm" onclick="openRs('${a.id}')">Reschedule</button>
        ${a.date===todayStr()?`<button class="btn br bsm" onclick="checkInAppt('${a.id}')">Check in →</button>`:''}
      </div>
    </div>`;
  });

  // ── Primary actions ─────────────────────────────────
  // Walk-in queue or book appointment — the two main things you do from P360
  const isHereNow = visits.some(v=>['Waiting','Call In','In Room'].includes(v.status));
  const hasApptToday = upcoming.some(a=>a.date===todayStr());

  h+=`<div style="display:flex;flex-direction:column;gap:9px;margin-bottom:16px">`;

  if(isHereNow){
    // Patient is already in queue today — show go to queue
    h+=`<button class="btn br bfl" style="min-height:50px;font-size:15px" onclick="gotoTab('queue')">👤 ${escH(p.first)} is already in queue →</button>`;
  } else if(hasApptToday){
    // Has appointment today — show check-in button
    const todayAppt = upcoming.find(a=>a.date===todayStr());
    h+=`<button class="btn bgrs bfl" style="min-height:50px;font-size:15px" onclick="checkInAppt('${todayAppt.id}');goBack()">✅ Check in — ${CFG.SL[todayAppt.slot]||todayAppt.slot} appointment</button>`;
  } else {
    // Add to queue (walk-in now) — big red primary CTA
    h+=`<button class="btn br bfl" style="min-height:52px;font-size:15px;font-weight:700" onclick="showAddFormPrefill('consultation','${jsq(mobile)}','${jsq(p.first)}','${jsq(p.last||'')}',${visits.length>0})">➕ Add to queue — walk in now</button>`;
  }

  // Book appointment slot — secondary CTA
  h+=`<div style="display:flex;gap:8px">
    <button class="btn bbl" style="flex:1;min-height:46px;font-size:14px" onclick="openApptBooking(todayStr(),'');setTimeout(()=>{fillBookPatient('${mobile}',todayStr(),'${visits[0]?visits[0].id:''}');},60)">📅 Book appointment</button>
  </div>`;

  // Contact row
  h+=`<div style="display:flex;gap:8px">
    ${mobile?`<a href="tel:${mobile}" class="btn bo" style="flex:1;min-height:44px;text-decoration:none;font-size:14px">📞 Call</a>`:''}
    ${mobile?`<a href="${waLink(mobile,'Hi '+p.first+'!')}" class="btn bgr" style="flex:1;min-height:44px;text-decoration:none;font-size:14px">💬 WA</a>`:''}
    ${visits[0]?`<button class="btn bo" style="min-height:44px;padding:0 14px;font-size:14px" onclick="openEditM('${visits[0].id}')">✏️ Edit</button>`:''}
  </div>`;

  h+=`</div>`;
  try{const _lv=lastVisitOfPerson(visits[0]||{});if(_lv)h+=`<div style="background:#fff;border-radius:var(--rl);padding:12px 14px;margin-bottom:12px;border:0.5px solid var(--border)">${lastVisitPanelHtml(_lv,true)}</div>`}catch(e){}
  if(visits[0]&&visits[0].status==='In Room') h+=`<button class="btn bgrs bfl" style="margin-bottom:12px" onclick="openUpdateM('${visits[0].id}')">✓ Done — check out →</button>`;

  // Complete history timeline
  const typeBadge={Consultation:'b-red',Followup:'b-blue','Follow-up':'b-blue',Medicine:'b-green',Inquiry:'b-amber','Fitness Cert':'b-blue'};
  const allTouchpoints=[
    ...visits.map(v=>({ts:v.ts,type:v.type||'Consultation',visit:v,detail:v.complaint||'—',sub:[(v.notes&&v.type!=='Inquiry')?('💊 '+v.notes):'',v.doctorNote||''].filter(Boolean).join(' · '),amount:v.amount,status:v.status})),
    ...inquiries.map(i=>({ts:i.ts,type:'Inquiry',detail:i.query||i.detail||'—',sub:i.notes||'',amount:'',status:i.status||''})),
    ...fitCerts.map(f=>({ts:f.ts,type:'Fitness Cert',detail:f.cert,sub:f.payStatus||'',amount:f.amount,status:f.status})),
  ].sort((a,b)=>parseTs(b.ts)-parseTs(a.ts));

  if(allTouchpoints.length){
    h+=`<div class="sl">Complete history (${allTouchpoints.length} touchpoints)</div>`;
    h+=`<div style="background:#fff;border-radius:var(--rl);overflow:hidden;border:0.5px solid var(--border)">`;
    allTouchpoints.forEach((v,i)=>{
      const tb=typeBadge[v.type]||'b-grey';
      h+=`<div class="vrow"${i>0?' style="border-top:1px solid var(--border)"':''}>
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:center;gap:5px;margin-bottom:2px">
              <span class="badge ${tb}" style="font-size:10px">${v.type}</span>
              <span style="font-size:11px;color:var(--texts)">${v.ts?v.ts.split(',')[0]:''}</span>
            </div>
            <div style="font-size:14px;font-weight:500">${escH(v.detail)}</div>
            ${v.visit?visitBodyHtml(v.visit):(v.sub?`<div style="font-size:12px;color:var(--texts);margin-top:2px">${escH(v.sub)}</div>`:'')}
          </div>
          <div style="text-align:right;flex-shrink:0;margin-left:8px">
            ${v.amount?`<div style="font-size:13px;font-weight:600;color:var(--greend)">${fmtRev(v.amount)}</div>`:''}
            ${v.status?`<div style="font-size:11px;color:var(--texts)">${v.status}</div>`:''}
          </div>
        </div>
      </div>`;
    });
    h+=`</div>`;
  } else {
    h+=`<div class="empty" style="padding:24px">No visit history yet</div>`;
  }

  // WA templates
  h+=`<div style="margin-top:14px;padding:12px;background:var(--greyl);border-radius:var(--r)">
    <div style="font-size:11px;font-weight:700;color:var(--texts);margin-bottom:8px">WhatsApp templates</div>
    <div style="display:flex;flex-direction:column;gap:7px">
      ${mobile?`<a href="${waFu}" class="btn bo bsm" style="text-decoration:none">💬 Follow-up reminder</a>`:''}
      ${mobile?`<a href="${waRev}" class="btn bgr bsm" style="text-decoration:none">⭐ Request Google review</a>`:''}
    </div>
  </div>`;

  document.getElementById('p360-cnt').innerHTML=h;
}

async function syncPatientRow(patient){
  if(S.demoMode) return;
  if(!patient?.mobile) return;
  try {
    const mob = String(patient.mobile);
    // All visits for this mobile across consultations
    const allVisits = S.patients.filter(p=>String(p.mobile)===mob);
    const totalVisits = allVisits.length;
    const totalRevenue = allVisits.reduce((s,p)=>s+(parseInt(p.amount)||0),0);
    // First visit date
    const sortedVisits = allVisits.filter(p=>p.ts).sort((a,b)=>parseTs(a.ts)-parseTs(b.ts));
    const fmtDate = ts => { if(!ts)return''; const d=parseTs(ts); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
    const firstVisit = sortedVisits.length?fmtDate(sortedVisits[0].ts):'';
    const lastVisit = fmtDate(patient.ts);
    // Tags
    const tags = [];
    if(totalVisits>=3) tags.push('Repeat');
    if(totalRevenue>=5000) tags.push('High Value');
    const daysSince = patient.ts?(Date.now()-parseTs(patient.ts).getTime())/86400000:999;
    if(daysSince>180) tags.push('Lapsed');
    // Row matches existing Patients tab column order:
    // A=Mobile, B=First, C=Last, D=Location, E=LastComplaint, F=LastVisit,
    // G=TotalVisits, H=DOB, I=Source, J=Gender, K=FirstVisit, L=TotalRevenue, M=Tags
    const row = [
      mob,
      patient.first||'',
      patient.last||'',
      patient.location||'',
      patient.complaint||'',
      lastVisit,
      totalVisits,
      '',
      patient.source||'',
      patient.gender||'',
      firstVisit,
      totalRevenue,
      tags.join(', ')
    ];
    // Upsert — update existing row for this mobile, or insert new
    await shUpsert(CFG.TABS.p, 'A', mob, row);
  } catch(e){ /* silent fail */ }
}

async function syncPatientsTab(){
  if(S.demoMode) return; // never write demo data to sheet
  // Build deduplicated patient map — one record per mobile, most recent visit
  const map = {};
  S.patients.forEach(p => {
    const mob = (p.mobile||'').trim();
    if(!mob) return;
    if(!map[mob] || parseTs(p.ts) > parseTs(map[mob].ts)){
      map[mob] = p;
    }
  });
  // Count visits per mobile
  const visits = {};
  S.patients.forEach(p => {
    const mob = (p.mobile||'').trim();
    if(mob) visits[mob] = (visits[mob]||0) + 1;
  });
  // Build rows — clear and rewrite entire tab
  const rows = Object.values(map).sort((a,b) => {
    // Sort by last visit descending
    return parseTs(b.ts) - parseTs(a.ts);
  }).map(p => [
    p.mobile,
    p.first||'',
    p.last||'',
    p.location||'',
    p.complaint||'',
    p.ts ? (()=>{const d=parseTs(p.ts);const y=d.getFullYear();const m=String(d.getMonth()+1).padStart(2,'0');const dd=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${dd}`;})() : '',
    visits[p.mobile]||1,
    ''
  ]);
  // Write header + rows
  try {
    await shClear(CFG.TABS.p);
    await shAppend(CFG.TABS.p, ['Mobile','FirstName','Surname','Location','LastComplaint','LastVisit','TotalVisits','DOB']);
    for(const row of rows){
      await shAppend(CFG.TABS.p, row);
    }
    toast(`✅ Patients tab synced — ${rows.length} unique patients`);
  } catch(e){
    toast('⚠️ Could not sync patients tab — check sheet permissions');
  }
}

function showDrill(type,label){
  pushScr('scr-drill');
  document.getElementById('drill-title').textContent=label;
  document.getElementById('drill-bc').innerHTML=`<span onclick="goBack()">Analytics</span> › <span>${escH(label)}</span>`;
  const pts=filterPeriod(S.patients,S.period);
  let filtered=pts;
  if(type==='repeat')filtered=pts.filter(p=>p.isRepeat);
  if(type==='new')filtered=pts.filter(p=>!p.isRepeat);
  if(type==='complaint')filtered=pts.filter(p=>p.complaint.toLowerCase().trim()===label.toLowerCase());
  if(type==='location')filtered=pts.filter(p=>p.location.trim()===label);
  if(type==='meds')filtered=pts.filter(p=>S.disp.some(d=>d.visitId===p.id));
  if(type==='courier')filtered=pts.filter(p=>S.disp.some(d=>d.visitId===p.id&&d.courier&&d.cstatus!=='Dismissed'));
  document.getElementById('drill-cnt').innerHTML=filtered.length?filtered.map(p=>{
      const live=S.patients.find(x=>x.id===p.id)||p;
      const st=live.status;
      const sc={Waiting:'b-amber','Call In':'b-blue','In Room':'b-green','Checked Out':'b-grey',Done:'b-grey'}[st]||'b-grey';
      const amtHtml=live.amount?`<span style="font-size:var(--fs-sm);color:var(--texts)"> · ${fmtRev(live.amount)}</span>`:'';
      const noteHtml=live.doctorNote?`<div class="qc-note">${escH(live.doctorNote)}${live.amount?' · '+fmtRev(live.amount):''}</div>`:'';
      return `<div class="qc" onclick="showP360('${live.id}')">
        <div class="qc-top">
          <div>
            <div class="qc-name">${escH(live.first)} ${escH(live.last)}</div>
            <div class="qc-meta">${escH([live.location,live.time].filter(Boolean).join(' · '))}</div>
          </div>
          <span class="badge ${sc}">${st}</span>
        </div>
        <div class="qc-cc">${escH(live.complaint||'')}</div>
        ${noteHtml}${(type==='meds'||type==='courier')&&window.dispLine?dispLine(live.id,type==='courier'):''}
      </div>`;
    }).join(''):`<div class="empty"><div class="empty-ic">🔍</div><p>No patients found</p></div>`;
}