// 02-STATE.JS

function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}





function nowTs(){return new Date().toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true})}

function todayStr(off=0){const d=new Date();d.setDate(d.getDate()+off);return d.toISOString().split('T')[0];}
function yesterdayStr(){return todayStr(-1)}

function timeNow(){return new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}


function fmtDate(s){if(!s)return'';try{return new Date(s+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}catch(e){return s}}


function fmtDateSh(s){if(!s)return'';try{return new Date(s+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'})}catch(e){return s}}


function initials(a,b){return((a||'')[0]||'').toUpperCase()+((b||'')[0]||'').toUpperCase()}


function avColor(n){const c=[['#F3F4F6','#374151'],['#F3F4F6','#374151'],['#F3F4F6','#374151'],['#F3F4F6','#374151'],['#F9FAFB','#6B7280']];return c[(n||'').charCodeAt(0)%5]||c[0]}







function todayPatients(){
  const today=todayStr();
  return S.patients.filter(p=>{
    if(!p.ts)return false;
    // Always use parseTs — native Date() misreads en-IN D/M/YYYY as M/D/YYYY
    try{const d=parseTs(p.ts);return d&&d.toISOString().split('T')[0]===today;}catch(e){return false;}
  });
}

function calcRepeat(){const mc={};S.patients.forEach(p=>{if(p.mobile)mc[p.mobile]=(mc[p.mobile]||0)+1});S.patients.forEach(p=>{p.isRepeat=!!(p.mobile&&mc[p.mobile]>1)})}
function chkRpt(){
  const mob=(document.getElementById('a-mob')?.value||'').trim();
  const rpt=document.getElementById('a-rpt');
  if(!rpt)return;
  if(mob.length===10&&S.patients.some(p=>p.mobile===mob)){
    rpt.style.display='block';
    // Auto-fill patient data
    const matches=S.patients.filter(p=>p.mobile===mob);
    if(matches.length)fillAddPatient(mob);
  } else {
    rpt.style.display='none';
  }
}

function loadCache(){
  try{
    const c=JSON.parse(localStorage.getItem('zalak_cache')||'null');
    if(!c)return false;
    if(c.v!==CACHE_VER){localStorage.removeItem('zalak_cache');return false;} // stale version
    const ageMin=Math.round((Date.now()-c.ts)/60000);
    S.patients=c.patients||[];S.appointments=c.appointments||[];S.tasks=c.tasks||[];
    calcRepeat();renderAll();updateBadges();
    if(ageMin>5)toast(`⚠️ Showing data from ${ageMin} min ago`);
    return true;
  }catch(e){return false;}
}

function saveCache(){
  try{localStorage.setItem('zalak_cache',JSON.stringify({v:CACHE_VER,patients:S.patients,appointments:S.appointments,tasks:S.tasks,ts:Date.now()}));}catch(e){}
}

function parseTs(ts){
  if(!ts)return new Date(0);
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
  // YYYY-MM-DD plain date — treat as LOCAL not UTC (new Date("2026-12-08") is UTC midnight = wrong day in IST)
  const isoDate=ts.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(isoDate) return new Date(parseInt(isoDate[1]),parseInt(isoDate[2])-1,parseInt(isoDate[3]));
  // Try ISO or other standard formats
  let d=new Date(ts);
  if(!isNaN(d.getTime()))return d;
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


function fmtTime(ts){try{return new Date(ts).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})}catch(e){return timeNow()}}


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