// 18-PATIENTS.JS — the Patients tab is ONE unique list of everyone the clinic has dealt with.
// A person is found by MOBILE; a person with no mobile is found by NAME (+ location, when both sides have one).
// Registered when they are added to the queue, checked in, checked out, or couriered (payment recorded / dispatched).
// NOT registered when they only booked, cancelled, were a no-show, or only inquired.
// Columns: A Mobile, B First, C Last, D Location, E LastComplaint, F LastVisit, G TotalVisits, H DOB, I Source, J Gender, K FirstVisit, L TotalRevenue, M Tags, N Couriers, O Key
(function(){
  const digits=s=>String(s==null?'':s).replace(/\D/g,'');
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097f ]/g,' ').replace(/\s+/g,' ').trim();
  const PH=/^(walk-?in|n\/?a|none|-+|\?+)$/i;                        // placeholders are never a real location
  const realLoc=s=>{s=String(s==null?'':s).trim();return s&&!PH.test(s)?s:''};
  const nameOf=p=>norm((p.first||'')+' '+(p.last||''));
  const sameNoMob=(a,b)=>{const na=nameOf(a);if(!na||na!==nameOf(b))return false;const la=norm(realLoc(a.location)),lb=norm(realLoc(b.location));return !la||!lb||la===lb};
  const noKey=p=>'nm:'+nameOf(p)+'|'+norm(realLoc(p.location));
  const two=n=>String(n).padStart(2,'0');
  const dstr=d=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
  const tsd=ts=>{try{const d=parseTs(ts);return d&&!isNaN(d)?d:null}catch(e){return null}};
  const isInq=x=>String(x.type||'')==='Inquiry';
  const cLoc=c=>{const m=String(c.notes||'').match(/Courier to: (.*?) · dispatch/);return m?m[1].trim():''};
  const apptOf=c=>(S.appointments||[]).find(a=>a.id===c.id)||{};
  const cDone=c=>c.status==='Received'||(c.status!=='Refunded'&&apptOf(c).status==='Completed');
  window.COURIER_DONE=cDone;
  // ---- the rows of the Patients tab, kept in memory so every write can MERGE with what is already there ----
  window.masterLoad=function(rows){
    const out=[];
    (rows||[]).forEach((r,i)=>{
      if(i===0||String(r[0])==='Mobile')return; if(!(r[0]||r[1]||r[2]||r[14]))return;
      out.push({rowIdx:i+1,mobile:digits(r[0]),first:_T(r[1]),last:_T(r[2]),location:_T(r[3]),lastComplaint:_T(r[4]),lastVisit:normDate(r[5]),visits:parseInt(r[6])||0,dob:normDate(r[7]),source:_T(r[8]),gender:_T(r[9]),age:_T(r[15]),firstVisit:normDate(r[10]),revenue:parseInt(r[11])||0,tags:_T(r[12]),couriers:parseInt(r[13])||0,key:_T(r[14])});
    });
    S.master=out;
  };
  // ---- everything the app knows about one person ----
  const mine=(x,P,adopt)=>P.mobile?((digits(x.mobile)===P.mobile&&(!P.byName||nameOf(x)===nameOf(P)))||(adopt&&!digits(x.mobile)&&sameNoMob(x,P))):(!digits(x.mobile)&&sameNoMob(x,P));
  window.personStats=function(P,adopt){
    const vis=(S.patients||[]).filter(x=>!isInq(x)&&mine(x,P,adopt));
    const cps=(S.courierPay||[]).filter(c=>mine({mobile:c.mobile,first:c.first,last:c.last,location:cLoc(c)},P,adopt)&&cDone(c));
    const visRev=vis.reduce((s,x)=>s+(parseInt(x.amount)||0),0),cRev=cps.reduce((s,c)=>s+(c.status==='Received'?(parseInt(c.amount)||0):0),0);
    const ev=[];vis.forEach(x=>{const d=tsd(x.ts);if(d)ev.push({d,txt:x.complaint||'',v:x})});cps.forEach(c=>{const d=tsd(c.paidOn||c.ts);if(d)ev.push({d,txt:'Courier: '+(c.med||''),c})});
    ev.sort((a,b)=>a.d-b.d);
    const last=ev.length?ev[ev.length-1]:null,first=ev.length?ev[0]:null;
    const latestVisit=vis.slice().sort((a,b)=>(tsd(b.ts)||0)-(tsd(a.ts)||0))[0];
    return{visits:vis.length,couriers:cps.length+(window.courierVisitCount?courierVisitCount(vis):0),revenue:visRev+cRev,last:last&&last.d,first:first&&first.d,lastTxt:last?last.txt:'',vis,cps,latestVisit};
  };
  const chain={};
  async function register(p){
    const P={mobile:digits(p.mobile),first:String(p.first||'').trim(),last:String(p.last||'').trim(),location:p.location||''};
    if(!P.mobile&&!nameOf(P))return;
    if(!Array.isArray(S.master))S.master=[];
    const byMob=P.mobile?S.master.find(m=>m.mobile===P.mobile):S.master.find(m=>!m.mobile&&sameNoMob(m,P));
    const adopt=(P.mobile&&!byMob)?S.master.find(m=>!m.mobile&&sameNoMob(m,P)):null;     // a person who earlier had no mobile and has now given one: SAME row
    const E=byMob||adopt||null;
    const st=personStats(P,!!adopt);
    if(!E&&st.visits===0&&st.couriers===0)return;                                          // nothing to register (booked-only etc.)
    const lv=st.latestVisit||{};
    let loc=(E&&E.location)||realLoc(P.location)||realLoc(lv.location)||(st.cps[0]?realLoc(cLoc(st.cps[0])):'');
    const last=st.last?dstr(st.last):((E&&E.lastVisit)||''),first=st.first?dstr(st.first):((E&&E.firstVisit)||'');
    const days=st.last?(Date.now()-st.last.getTime())/86400000:0;
    const tags=[];if(st.visits>=3)tags.push('Repeat');if(st.revenue>=5000)tags.push('High Value');if(days>180)tags.push('Lapsed');if(!P.mobile)tags.push('No mobile');
    // a mobile number used by more than one name (a family): the one row for that number is tagged, so it is clear it covers several people
    if(P.mobile){const _nm=new Set();(S.patients||[]).forEach(x=>{if(!isInq(x)&&digits(x.mobile)===P.mobile&&nameOf(x))_nm.add(nameOf(x))});(S.courierPay||[]).forEach(c=>{if(digits(c.mobile)===P.mobile&&cDone(c)&&nameOf(c))_nm.add(nameOf(c))});if(_nm.size>1)tags.push('Shared number')}
    const key=P.mobile?P.mobile:((E&&E.key)||noKey({first:P.first,last:P.last,location:loc}));
    const row=[P.mobile||'',(E&&E.first)||P.first||lv.first||'',(E&&E.last)||P.last||lv.last||'',loc,st.lastTxt||(E&&E.lastComplaint)||'',last,0,(E&&E.dob)||'',(E&&E.source)||lv.source||p.source||'',(E&&E.gender)||lv.gender||'',first,st.revenue,tags.join(', '),st.couriers,key];
    {const _vs=(S.patients||[]).filter(x=>!isInq(x)&&digits(x.mobile)===P.mobile&&nameOf(x)===nameOf(P)).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts));const _sx=(_vs.find(x=>x.sex)||{}).sex,_ag=(_vs.find(x=>x.age)||{}).age;row[9]=_sx||(E&&E.gender)||row[9]||'';row[15]=(_ag!==undefined&&_ag!=='')?_ag:((E&&E.age)||'');}
  row[6]=Math.max(st.visits,(E&&E.visits)||0);                                          // history older than what is loaded is never lost
    const k=P.mobile||key;
    chain[k]=(chain[k]||Promise.resolve()).then(async()=>{
      let r;
      if(P.mobile){
        if(byMob)r=await shUpsert(CFG.TABS.p,'A',P.mobile,row);
        else if(adopt&&adopt.key)r=await shUpsert(CFG.TABS.p,'O',adopt.key,row);
        else if(adopt&&adopt.rowIdx){await shPutRow(CFG.TABS.p,adopt.rowIdx,Object.fromEntries(row.map((v,i)=>[String.fromCharCode(65+i),v])));r={success:true}}
        else r=await shUpsert(CFG.TABS.p,'A',P.mobile,row);
      }else{
        if(E&&!E.key&&E.rowIdx){await shPutRow(CFG.TABS.p,E.rowIdx,Object.fromEntries(row.map((v,i)=>[String.fromCharCode(65+i),v])));r={success:true}}
        else r=await shUpsert(CFG.TABS.p,'O',key,row);
      }
      const rec={rowIdx:(r&&r.rowIdx)||(E&&E.rowIdx)||0,mobile:P.mobile,first:row[1],last:row[2],location:row[3],lastComplaint:row[4],lastVisit:row[5],visits:row[6],dob:row[7],source:row[8],gender:row[9],age:row[15],firstVisit:row[10],revenue:row[11],tags:row[12],couriers:row[13],key};
      if(r&&r.success){const i=S.master.findIndex(m=>m===E);if(i>=0)S.master[i]=rec;else S.master.push(rec)}
      return r;
    }).catch(()=>null);
    return chain[k];
  }
  window.registerPerson=register;
  window.syncPatientRow=async function(patient){if(S.demoMode)return;try{return await register(patient||{})}catch(e){}};
  // ---- a patient with no mobile number: allowed, but asked about once so it is never skipped by accident ----
  window.askNoMobile=function(onYes){
    if(document.getElementById('nm-ask'))return;
    const ov=document.createElement('div');ov.id='nm-ask';
    ov.style.cssText='position:fixed;inset:0;z-index:9650;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Arial,sans-serif';
    ov.innerHTML='<div role="dialog" aria-modal="true" style="background:#fff;border-radius:16px;width:100%;max-width:380px;padding:20px"><div style="font-size:18px;font-weight:700;margin-bottom:8px">No mobile number?</div>'
      +'<div style="font-size:14px;color:#3B4768;margin-bottom:16px;line-height:1.4">Without a number there can be <b>no follow-up call, reminder or WhatsApp</b> for this patient. Add them anyway only if they prefer not to share it.</div>'
      +'<button id="nm-no" style="width:100%;background:#2F855A;color:#fff;border:0;border-radius:12px;padding:13px;font-size:15px;font-weight:700">Go back and add the number</button>'
      +'<button id="nm-yes" style="width:100%;margin-top:10px;background:#fff;color:#4259A8;border:1px solid #D3DAEA;border-radius:12px;padding:11px;font-size:14px;font-weight:600">Add without a mobile number</button></div>';
    const close=()=>ov.remove();document.body.appendChild(ov);
    ov.querySelector('#nm-no').onclick=()=>{close();try{document.getElementById('a-mob').focus()}catch(e){}};
    ov.querySelector('#nm-yes').onclick=function(){this.disabled=true;close();if(onYes)onYes()};
    ov.addEventListener('click',e=>{if(e.target===ov)close()});
  };
  // ---- the patient directory in the app: every person, including courier-only people and people with no mobile ----
  window.renderPatientDirectory=function(){
    const el=document.getElementById('pt-dir-cnt');if(!el)return;
    const q=(document.getElementById('pt-dir-search')?.value||'').toLowerCase().trim();
    const people=[],byKey={};
    const add=(P,seed)=>{const k=P.mobile?P.mobile+'|'+nameOf(P):'nm:'+nameOf(P)+'|'+norm(realLoc(P.location));if(!byKey[k]){byKey[k]=Object.assign({k,mobile:P.mobile||'',first:P.first||'',last:P.last||'',location:realLoc(P.location)},seed);people.push(byKey[k])}return byKey[k]};
    (S.patients||[]).filter(x=>!isInq(x)).forEach(x=>{const P=add({mobile:digits(x.mobile),first:x.first,last:x.last,location:x.location},{});const d=tsd(x.ts);if(!P.ts||(d&&d>tsd(P.ts))){P.ts=x.ts;P.complaint=x.complaint||P.complaint;P.first=x.first||P.first;P.last=x.last;if(!P.location)P.location=realLoc(x.location)}});   // the card shows the most recent visitor on that number, as before
    (S.courierPay||[]).filter(cDone).forEach(c=>{const P=add({mobile:digits(c.mobile),first:c.first,last:c.last,location:cLoc(c)},{});const d=tsd(c.paidOn||c.ts);if(!P.ts||(d&&d>tsd(P.ts))){P.ts=c.paidOn||c.ts;P.complaint='Courier: '+(c.med||'');P.first=c.first||P.first;P.last=c.last}});
    people.forEach(P=>{const s=personStats({mobile:P.mobile,first:P.first,last:P.last,location:P.location,byName:true});P.visits=s.visits;P.couriers=s.couriers;P.revenue=s.revenue;if(!P.ts)P.ts=''});
    let list=people.slice();
    if(q)list=list.filter(p=>(p.first+' '+p.last).toLowerCase().includes(q)||(p.mobile||'').includes(q)||(p.complaint||'').toLowerCase().includes(q)||(p.location||'').toLowerCase().includes(q));
    list.sort((a,b)=>(tsd(b.ts)||0)-(tsd(a.ts)||0));
    const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    el.innerHTML=list.length===0?`<div class="empty" style="padding:24px">No patients match "${esc(q)}"</div>`:list.map(p=>{
      const d=tsd(p.ts),days=d?Math.floor((Date.now()-d.getTime())/86400000):null,dl=days===null?'':days<=0?'Today':days===1?'Yesterday':days+'d ago';
      const click=`onclick="showP360ByMob('${jsq(p.mobile||'')}','${jsq(p.first+' '+p.last)}')"`;
      return `<div class="tc" style="margin-bottom:8px;cursor:pointer" ${click}><div class="tc-top"><div><div class="tc-name">${esc(p.first)} ${esc(p.last)}</div>
        <div class="tc-det">${p.mobile?esc(p.mobile):'<i>no mobile</i>'} · ${esc(p.location||'—')}</div><div class="tc-det" style="margin-top:2px;color:var(--texts)">${esc(p.complaint||'—')}</div></div>
        <div style="text-align:right;flex-shrink:0"><div style="font-size:11px;color:var(--texts)">${dl}</div><div style="font-size:11px;color:var(--blue);margin-top:2px">${p.visits} visit${p.visits!==1?'s':''}${p.couriers?` · ${p.couriers} courier${p.couriers!==1?'s':''}`:''}</div>
        ${p.revenue>0?`<div style="font-size:11px;color:var(--greend);font-weight:600;margin-top:1px">₹${p.revenue.toLocaleString('en-IN')} total</div>`:''}</div></div></div>`}).join('');
    const c=document.getElementById('pt-dir-count');if(c)c.textContent=q?`${list.length} of ${people.length}`:`${people.length} patients`;
  };
})();
