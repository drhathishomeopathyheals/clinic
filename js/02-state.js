// 02-STATE.JS

function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}





function nowTs(){
  const d=new Date();
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const dd=String(d.getDate()).padStart(2,'0');
  const mon=months[d.getMonth()];
  const yyyy=d.getFullYear();
  const hh=d.getHours();
  const mm=String(d.getMinutes()).padStart(2,'0');
  const ampm=hh>=12?'pm':'am';
  const h12=hh%12||12;
  // Format: "08-Dec-2026 07:37pm" — Sheets treats this as text, never auto-converts
  return `${dd}-${mon}-${yyyy} ${String(h12).padStart(2,'0')}:${mm}${ampm}`;
}

function todayStr(off=0){const d=new Date();d.setDate(d.getDate()+off);const y=d.getFullYear();const m=String(d.getMonth()+1).padStart(2,'0');const dd=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${dd}`;}
function yesterdayStr(){return todayStr(-1)}

function timeNow(){return new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}


function fmtDate(s){if(!s)return'';try{return new Date(s+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}catch(e){return s}}


function fmtDateSh(s){if(!s)return'';try{return new Date(s+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'})}catch(e){return s}}


function initials(a,b){return((a||'')[0]||'').toUpperCase()+((b||'')[0]||'').toUpperCase()}


function avColor(n){const c=[['#F4F6FB','#3B4768'],['#F4F6FB','#3B4768'],['#F4F6FB','#3B4768'],['#F4F6FB','#3B4768'],['#F6F8FC','#5F6B88']];return c[(n||'').charCodeAt(0)%5]||c[0]}







function todayPatients(){
  const today=todayStr(); // local date YYYY-MM-DD
  return S.patients.filter(p=>{
    if(!p.ts)return false;
    try{
      const d=parseTs(p.ts);
      // Compare LOCAL date — never use toISOString() which gives UTC date
      const y=d.getFullYear();
      const m=String(d.getMonth()+1).padStart(2,'0');
      const dd=String(d.getDate()).padStart(2,'0');
      return `${y}-${m}-${dd}`===today;
    }catch(e){return false;}
  });
}

// a visit is a REPEAT only if the SAME PERSON (mobile + name) had an EARLIER visit. A first visit is never a repeat, and a family on one number are separate people.
function calcRepeat(){
  const g={};
  S.patients.forEach((p,i)=>{const dg=String(p.mobile||'').replace(/\D/g,''),nk=(typeof pNameKey==='function')?pNameKey(p):String((p.first||'')+' '+(p.last||'')).toLowerCase().trim();
    let t=0;try{const d=parseTs(p.ts||'');t=isNaN(d.getTime())?0:d.getTime()}catch(e){}
    (g[dg+'|'+nk]=g[dg+'|'+nk]||[]).push({p,i,t})});
  Object.values(g).forEach(list=>{
    const vis=list.filter(x=>x.p.type!=='Inquiry').sort((a,b)=>a.t-b.t||b.i-a.i);
    vis.forEach((x,k)=>{x.p.isRepeat=k>0});
    list.filter(x=>x.p.type==='Inquiry').forEach(x=>{x.p.isRepeat=vis.some(v=>v.t<=x.t)});
  });
}
function chkRpt(){
  const mob=(document.getElementById('a-mob')?.value||'').trim();
  const rpt=document.getElementById('a-rpt');
  if(!rpt)return;
  if(mob.length===10&&S.patients.some(p=>p.mobile===mob)){
    rpt.style.display='block';
    // Auto-fill patient data - only when ONE person uses this number; a family number must not load whoever came last
    const matches=S.patients.filter(p=>p.mobile===mob);
    const who=new Set(matches.map(p=>pNameKey(p)));
    if(who.size<=1){rpt.textContent='⚠️ This mobile has visited before — repeat patient';if(matches.length)fillAddPatient(mob,matches[0].id);}
    else rpt.textContent='⚠️ This number is used by '+who.size+' people — type the name, or pick one in the search above';
  } else {
    rpt.style.display='none';
  }
}

function loadCache(){
  try{
    const prevV=localStorage.getItem('zalak_ver');localStorage.setItem('zalak_ver',CACHE_VER);
    if(prevV&&prevV!==CACHE_VER)S._newVersion=true;                      // first load after a release
    const c=JSON.parse(localStorage.getItem('zalak_cache')||'null');
    if(!c)return false;
    if(c.v!==CACHE_VER){localStorage.removeItem('zalak_cache');S._newVersion=true;return false;}   // also covers the first upgrade from a build that never wrote zalak_ver   // different release: never reuse old cached data
    const ageMin=Math.round((Date.now()-c.ts)/60000);
    S.patients=c.patients||[];S.appointments=c.appointments||[];S.tasks=c.tasks||[];
    calcRepeat();renderAll();updateBadges();
    if(ageMin>5)toast(`⚠️ Showing data from ${ageMin} min ago`);
    return true;
  }catch(e){return false;}
}

function saveCache(){
  // the cache holds ONLY what the sheet has confirmed: records still flagged _session (not yet in the sheet) are never cached, so an unsaved booking can never come back as a ghost
  try{const keep=arr=>(arr||[]).filter(x=>!x._session);
    localStorage.setItem('zalak_cache',JSON.stringify({v:CACHE_VER,patients:keep(S.patients),appointments:keep(S.appointments),tasks:keep(S.tasks),ts:Date.now()}));}catch(e){}
}

function parseTs(ts){
  if(!ts)return new Date(0);
  // "08-Dec-2026 07:37pm" — our safe text format that Sheets won't auto-convert
  const safeTs=ts.match(/^(\d{2})-(\w{3})-(\d{4})\s+(\d{2}):(\d{2})(am|pm)$/i);
  if(safeTs){
    const months={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
    let h=parseInt(safeTs[4]);
    if(safeTs[6].toLowerCase()==='pm'&&h!==12)h+=12;
    if(safeTs[6].toLowerCase()==='am'&&h===12)h=0;
    return new Date(parseInt(safeTs[3]),months[safeTs[2]],parseInt(safeTs[1]),h,parseInt(safeTs[5]));
  }
  // Handle M/DD/YYYY HH:MM:SS — Google Apps Script raw Date.toString() format
  // e.g. "12/01/2026 20:10:04" = Dec 1 2026, or "12/08/2026 18:19:00" = Dec 8 2026
  // MM/DD/YYYY with time: "12/05/2026 20:10:04"
  const usDatetime=ts.match(/^(\d{1,2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if(usDatetime){if(parseInt(usDatetime[1])>12&&parseInt(usDatetime[2])<=12)return new Date(parseInt(usDatetime[3]),parseInt(usDatetime[2])-1,parseInt(usDatetime[1]),parseInt(usDatetime[4]),parseInt(usDatetime[5]));      // a first number above 12 cannot be a month: it is day-first
    return new Date(parseInt(usDatetime[3]),parseInt(usDatetime[1])-1,parseInt(usDatetime[2]),parseInt(usDatetime[4]),parseInt(usDatetime[5]))}
  // MM/DD/YYYY plain: "12/05/2026"
  const usDate=ts.match(/^(\d{1,2})\/(\d{2})\/(\d{4})$/);
  if(usDate){if(parseInt(usDate[1])>12&&parseInt(usDate[2])<=12)return new Date(parseInt(usDate[3]),parseInt(usDate[2])-1,parseInt(usDate[1]));       // 22/12/2026 is the 22nd of December
    return new Date(parseInt(usDate[3]),parseInt(usDate[1])-1,parseInt(usDate[2]))}
  // Handle D/M/YYYY vs M/D/YYYY slash formats
  const slashMatch=ts.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if(slashMatch){
    const a=parseInt(slashMatch[1]),b=parseInt(slashMatch[2]),year=parseInt(slashMatch[3]);
    // If first number > 12 → must be day (D/M/YYYY Indian)
    if(a>12) return new Date(year,b-1,a);
    // If second number > 12 → must be day, first is month (M/D/YYYY Sheet)
    if(b>12) return new Date(year,a-1,b);
    // Both ≤ 12 — disambiguate:
    // Google Sheet returns uppercase AM/PM: "12/7/2026, 10:12:00 AM" → M/D/YYYY
    // Browser nowTs() returns "07 Dec 2026" (short month) — never hits this branch
    // Browser toLocaleString returns lowercase am/pm: "7/12/2026, 10:23 am" → D/M/YYYY
    const hasUpperAMPM=/[AP]M/.test(ts);
    const hasLowerAMPM=/\b(am|pm)\b/.test(ts);
    const hasTimeNoAMPM=/\d{2}:\d{2}:\d{2}(?!\s*[aApP])/.test(ts);
    if(hasUpperAMPM||hasTimeNoAMPM) return new Date(year,a-1,b);
    if(hasLowerAMPM) return new Date(year,b-1,a);
    return new Date(year,a-1,b);
  }
  // YYYY-MM-DD plain date — treat as LOCAL not UTC
  const isoDate=ts.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(isoDate) return new Date(parseInt(isoDate[1]),parseInt(isoDate[2])-1,parseInt(isoDate[3]));
  // YYYY-MM-DDTHH:MM:SS (no Z) — local datetime, parse directly
  const isoLocal=ts.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if(isoLocal) return new Date(parseInt(isoLocal[1]),parseInt(isoLocal[2])-1,parseInt(isoLocal[3]),parseInt(isoLocal[4]),parseInt(isoLocal[5]));
  // Full UTC ISO string e.g. "2026-12-09T03:58:00.000Z"
  // Use Intl to get the correct local date in Asia/Calcutta timezone
  let d=new Date(ts);
  if(!isNaN(d.getTime())){
    try{
      // Get date parts in IST using Intl — works on all modern browsers
      const parts=new Intl.DateTimeFormat('en-IN',{
        timeZone:'Asia/Calcutta',
        year:'numeric',month:'2-digit',day:'2-digit',
        hour:'2-digit',minute:'2-digit',hour12:false
      }).formatToParts(d);
      const p={};
      parts.forEach(x=>{if(x.type!=='literal')p[x.type]=parseInt(x.value);});
      return new Date(p.year,p.month-1,p.day,p.hour,p.minute);
    }catch(e){
      // Fallback: add IST offset manually
      const ist=new Date(d.getTime()+330*60000);
      return new Date(ist.getUTCFullYear(),ist.getUTCMonth(),ist.getUTCDate(),ist.getUTCHours(),ist.getUTCMinutes());
    }
  }
  // "DD Mon YYYY" — e.g. "07 Dec 2026, 10:12 am" from nowTs()
  try{
    const m=ts.match(/(\d{1,2})\s+(\w+)\s+(\d{4})/);
    if(m){
      const months={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
      if(months[m[2]]!==undefined) return new Date(parseInt(m[3]),months[m[2]],parseInt(m[1]));
    }
  }catch(e){}
  return new Date(0); // unparseable
}

function fmtMob(m){if(!m)return'';const s=String(m).replace(/\D/g,'');return s.length===10?s.replace(/(\d{5})(\d{5})/,'$1 $2'):s;}


function fmtTime(ts){try{const d=parseTs(ts);if(!d||isNaN(d.getTime())||d.getTime()<=0)return '';return d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}catch(e){return ''}}   // reads the app's own timestamp format (it showed "Invalid Date" for every visit loaded from the sheet)


function waLink(mob,msg){return`https://wa.me/${CFG.COUNTRY_CODE}${mob}?text=${encodeURIComponent(msg)}`}
function fmtRev(n){return'₹'+(parseInt(n)||0).toLocaleString('en-IN')}

function showSkeleton(cntId){
  const el=document.getElementById(cntId);if(!el)return;
  el.innerHTML=`
    <div class="skel-card"><div class="skel" style="height:18px;width:60%;margin-bottom:8px"></div><div class="skel" style="height:13px;width:40%;margin-bottom:12px"></div><div class="skel" style="height:44px;width:100%"></div></div>
    <div class="skel-card"><div class="skel" style="height:18px;width:70%;margin-bottom:8px"></div><div class="skel" style="height:13px;width:35%;margin-bottom:12px"></div><div class="skel" style="height:44px;width:100%"></div></div>
    <div class="skel-card"><div class="skel" style="height:18px;width:50%;margin-bottom:8px"></div><div class="skel" style="height:13px;width:45%;margin-bottom:12px"></div><div class="skel" style="height:44px;width:100%"></div></div>`;
}

function checkDesktop(){
  if(window.innerWidth>=1200) document.body.classList.add('desktop');
  else document.body.classList.remove('desktop');
}

// App State

let S={
  patients:[],appointments:[],tasks:[],
  tab:'home',stack:[],calDate:todayStr(),
  _pauseRefresh:false,
  editPid:null,rsAid:null,bkSlot:'',rsSlot:'',
  addType:'consultation',addSrc:'',bkSrc:'',
  period:'today',homeView:'today',pinActive:true,closedApptReminders:new Set(),_bookingInProgress:false,_saveInProgress:false,isFollowup:false
};

// ══ READ-SIDE NORMALISERS ═══════════════════════════════════════════════════════════════════════════════
// Google Sheets turns "2026-12-12" into a Date and "11:00" into a 1899-12-30 time. Depending on how the Apps Script
// serialises them, the app may receive:  "2026-12-12T00:00:00"  |  "2026-12-11T18:30:00.000Z"  |  "1899-12-30T05:38:50.000Z"  | "11:00".
// Every consumer expects plain "YYYY-MM-DD" and "HH:MM", so values are converted HERE, once, at the boundary.
function _pad2(n){return String(n).padStart(2,'0')}
function _tzYmd(d){return new Intl.DateTimeFormat('en-CA',{timeZone:CFG.TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}
function normDate(v){
  if(v===null||v===undefined||v==='')return '';
  const s=String(v).trim();
  if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;
  let m=s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/);
  if(m){
    if(m[6]){const d=new Date(s);if(!isNaN(d)){window.__fmtRaw=(window.__fmtRaw||0)+1;return _tzYmd(d);}}   // absolute instant -> the calendar day it is IN THE CLINIC
    return m[1]+'-'+m[2]+'-'+m[3];                                                                          // local datetime string: already the clinic's day
  }
  m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return m[3]+'-'+_pad2(m[1])+'-'+_pad2(m[2]);        // M/D/YYYY
  const d=parseTs(s);if(d&&d.getTime()>0)return d.getFullYear()+'-'+_pad2(d.getMonth()+1)+'-'+_pad2(d.getDate());
  return s;
}
function normTime(v){
  if(v===null||v===undefined||v==='')return '';
  const s=String(v).trim();
  let m=s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([AaPp][Mm]))?$/);
  if(m){let h=parseInt(m[1]);if(m[3]){const pm=/p/i.test(m[3]);if(pm&&h<12)h+=12;if(!pm&&h===12)h=0}return _pad2(h)+':'+m[2]}
  m=s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/);
  if(m){
    if(m[6]){
      const d=new Date(s);
      if(!isNaN(d)){
        window.__fmtRaw=(window.__fmtRaw||0)+1;
        let ms=d.getTime();
        if(d.getUTCFullYear()<1901)ms+=19270000;                      // Sheets time-of-day = 1899-12-30 in the sheet's zone: Asia/Kolkata was +05:21:10 then
        else ms+=(()=>{try{const p=new Intl.DateTimeFormat('en-GB',{timeZone:CFG.TZ,timeZoneName:'longOffset'}).formatToParts(d).find(x=>x.type==='timeZoneName').value;const k=p.match(/([+-])(\d{2}):(\d{2})/);return k?(k[1]==='-'?-1:1)*(+k[2]*60+ +k[3])*60000:19800000}catch(e){return 19800000}})();
        const t=new Date(ms+30000);                                   // +30 s: round to the nearest minute
        return _pad2(t.getUTCHours())+':'+_pad2(t.getUTCMinutes());
      }
    }
    return m[4]+':'+m[5];
  }
  return s;
}
// A courier dispatch is stored as an appointment (so it shows on the calendar) but it is NOT a clinic visit:
// it must not block a consultation slot, appear as "arriving", or offer "Check in".
function isCourier(a){return !!a&&(a.type==='Courier'||/^Medicine courier/i.test(a.reason||''))}

// A tab's header row is recognised by its first cell, whatever the sheet owner called it (ID, VisitID, AppointmentID, TaskID) - the app used to match one exact name per tab, so a differently named header leaked in as a record
function _isHdr(v){return /^(id|visitid|appointmentid|taskid)$/i.test(String(v==null?'':v).trim())}

// Text fields come back from the sheet in whatever type Sheets chose (a pincode or "30" becomes a number, "TRUE" a boolean, "1/2" a date). Coerce to text ONCE at the boundary so no screen can crash on .split/.toLowerCase/.replace.
function _T(v){return(v===null||v===undefined||v===false)?'':String(v)}
