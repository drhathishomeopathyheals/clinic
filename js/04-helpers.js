// 04-HELPERS.JS

function haptic(ms=10){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}


function debounce(fn, delay=300){
  let timer;
  return function(...args){
    clearTimeout(timer);
    timer=setTimeout(()=>fn.apply(this,args),delay);
  };
}

function toast(msg,duration=2200){
  const el=document.getElementById('toast');
  if(!el)return;
  el.textContent=msg;
  el.classList.add('show');
  if(_toastTimer)clearTimeout(_toastTimer);
  _toastTimer=setTimeout(()=>el.classList.remove('show'),duration);
}




function goBack(){const p=S.stack.pop();if(p){hideAll();document.getElementById(p).classList.add('on');}else gotoTab(S.tab)}


function gotoTab(tab,push=false){
  S.tab=tab;S.stack=[];if(tab==='briefing')S._tomOpen=false;                       // the Tomorrow list is collapsed EVERY time Briefing is opened
  hideAll();
  const s=TAB_SCR[tab];
  if(s)document.getElementById(s).classList.add('on');
  document.getElementById('fab').style.display=(tab==='search'||tab==='analytics')?'none':'flex';
  updateDates();buildNavs();renderTab();
}

function closeM(id){document.getElementById(id).classList.remove('on')}


function pushScr(id){S.stack.push(getCur());hideAll();document.getElementById(id).classList.add('on')}


function getCur(){const all=['scr-home','scr-queue','scr-appts','scr-briefing','scr-analytics','scr-search','scr-p360','scr-ad','scr-add','scr-drill'];return all.find(s=>document.getElementById(s)?.classList.contains('on'))||'scr-home'}
function hideAll(){document.querySelectorAll('.scr').forEach(s=>s.classList.remove('on'))}

function updateDates(){
  const d=new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});
  ['home-sub','q-sub','br-sub'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=d});
  const as=document.getElementById('a-sub');if(as)as.textContent=fmtDate(S.calDate);
}

function buildNavs(){
  const navHtml=(active)=>`
    <button class="ni${active==='home'?' on':''}" onclick="gotoTab('home')"><div class="ni-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></div><span>Home</span></button>
    <button class="ni${active==='queue'?' on':''}" onclick="gotoTab('queue')" style="position:relative"><div class="ni-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div><span>Queue</span><div class="nbadge" id="nb-q${active==='home'?'':'-'+active}" style="display:none"></div></button>
    <button class="ni${active==='appts'?' on':''}" onclick="gotoTab('appts')"><div class="ni-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div><span>Appts</span></button>
    <button class="ni${active==='briefing'?' on':''}" onclick="gotoTab('briefing')" style="position:relative"><div class="ni-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div><span>Briefing</span><div class="nbadge" id="nb-br${active==='home'?'':'-'+active}" style="display:none"></div></button>
    <button class="ni${active==='analytics'?' on':''}" onclick="gotoAnalytics()"><div class="ni-ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></div><span>Analytics</span></button>`;
  // Update per-screen mobile navs
  ['home-nav','queue-nav','appts-nav','briefing-nav','analytics-nav'].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=navHtml(S.tab)});
  // Update global sidebar (desktop)
  const sidebar=document.getElementById('main-sidebar');
  if(sidebar){
    // Keep brand header, replace nav items
    const brand=sidebar.querySelector('.desk-brand');
    const section=sidebar.querySelector('.desk-nav-section');
    // Remove old nav buttons
    sidebar.querySelectorAll('.ni').forEach(b=>b.remove());
    // Add footer if not there
    if(!sidebar.querySelector('.desk-sidebar-footer')){
      const footer=document.createElement('div');
      footer.className='desk-sidebar-footer';
      footer.innerHTML=`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/></svg><span id="desk-clock" style="font-weight:600"></span>`;
      sidebar.appendChild(footer);
      // Live clock
      const updateClock=()=>{const n=new Date();document.getElementById('desk-clock').textContent=n.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});};
      updateClock();setInterval(updateClock,10000);
    }
    // Insert nav after section header
    const insertAfter=section||brand;
    if(insertAfter){
      const temp=document.createElement('div');
      temp.innerHTML=navHtml(S.tab);
      Array.from(temp.children).reverse().forEach(el=>{
        if(insertAfter.nextSibling) insertAfter.parentNode.insertBefore(el,insertAfter.nextSibling);
        else insertAfter.parentNode.appendChild(el);
      });
      // Fix badge IDs in sidebar to be unique
      sidebar.querySelectorAll('.nbadge').forEach(b=>{b.id=b.id+'-sb';});
    }
    // Set logo
    const logo=sidebar.querySelector('#sidebarLogo');
    const mainLogo=document.getElementById('hhhLogo');
    if(logo&&mainLogo&&mainLogo.src)logo.src=mainLogo.src;
  }
  updateBadges();updatePinBtn();
}

function renderSrcOpts(cid,sk){
  // cid is now 'a-src-sel' (select element)
  const el=document.getElementById(cid);
  if(!el)return;
  if(el.tagName==='SELECT'){
    const cur=S[sk]||'';
    el.innerHTML='<option value="">— How did they find us? —</option>'+
      CFG.SRCS.map(s=>`<option value="${s}"${cur===s?' selected':''}>${s}</option>`).join('');
    el.onchange=()=>{S[sk]=el.value;};
  } else {
    el.innerHTML=CFG.SRCS.map(s=>`<button class="src-btn${S[sk]===s?' on':''}" onclick="selSrc('${cid}','${sk}','${s}')">${s}</button>`).join('');
  }
}


function selSrc(cid,sk,val){S[sk]=val;renderSrcOpts(cid,sk)}


function selTg(btn){btn.closest('.tg').querySelectorAll('.to').forEach(b=>b.classList.remove('on'));btn.classList.add('on')}


function requirePin(cb){if(cb)cb();}


function cancelPin(){}


function lockPin(){}


function updatePinBtn(){}


function gotoAnalytics(){gotoTab('analytics');}


function showReviewNudge(cardId, mobile, name, complaint, amount){
  return;     // retired: a Google review is now asked ONCE, 15 days after a patient's first follow-up visit (see 23-review.js)
  const card = document.getElementById(cardId);
  if(!card) return;
  // Check already asked
  const alreadyAsked = S.tasks.some(t =>
    t.type==='Google Review' && t.mobile===mobile && t.status==='Sent'
  );
  if(alreadyAsked){ return; } // silently skip
  // Build nudge div
  const nudgeId = 'nudge-'+cardId;
  if(document.getElementById(nudgeId)) return;
  const div = document.createElement('div');
  div.id = nudgeId;
  div.style.cssText = 'background:#FFF8E1;border-radius:8px;padding:10px 12px;margin-top:10px;border:0.5px solid #D69E2E';
  div.innerHTML = `
    <div style="font-size:12px;font-weight:700;color:#7A4A0C;margin-bottom:6px">⭐ Patient seems happy — ask for a Google review?</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn bam bxs" onclick="sendReviewLink('${cardId}','${mobile}','${name}','${complaint||''}','${amount||''}')">⭐ Send WA review link</button>
      <button class="btn bo bxs" onclick="document.getElementById('nudge-${cardId}')?.remove()">Skip</button>
    </div>`;
  card.appendChild(div);
}

function sendReviewLink(cardId, mobile, name, complaint, amount){
  if(!mobile) return;
  // Build WA message with review link
  const msg = encodeURIComponent(
    'Hi '+name+'! 😊 Thank you for visiting '+CFG.DR_NAME+'\'s Homeopathy Clinic. We hope you\'re feeling better! 🌿\n\nWe\'d really appreciate if you could spare 2 minutes to share your experience:\n\n👉 '+CFG.REVIEW+'\n\nYour feedback means a lot to us! 🙏'
  );
  window.open('https://wa.me/'+CFG.COUNTRY_CODE+mobile+'?text='+msg);
  // Record in S.tasks as Sent
  const taskId = 'GR-'+Date.now();
  const task = {
    id: taskId, rowIdx: 0,
    createdAt: nowTs(), due: todayStr(0),
    type: 'Google Review',
    name: name, mobile: mobile,
    detail: 'Review link sent · '+( complaint||'') + (amount?' · ₹'+parseInt(amount).toLocaleString('en-IN'):''),
    status: 'Sent',
    sentAt: nowTs(),
    complaint: complaint||'',
    amount: amount||'',
    retryCount: 0, carriedOver: false, daysOverdue: 0
  };
  S.tasks.push(task);
  // Write to sheet
  const row = [taskId, task.createdAt, task.due, 'Google Review',
    name, mobile, task.detail, 'Sent','','','',0,'','','No',0, task.sentAt];
  shAppend(CFG.TABS.t, row).then(r=>{if(r&&r.rowIdx)task.rowIdx=r.rowIdx;});
  haptic();
  toast('⭐ Review link sent to '+name);
  // Remove nudge and close card after short delay
  setTimeout(()=>{
    document.getElementById('nudge-'+cardId)?.remove();
    document.getElementById(cardId)?.remove();
  }, 800);
  updateBadges();
}

function filterPeriod(pts,p){if(p==='yesterday'){const _yd=yesterdayStr().split('-');const yd=new Date(parseInt(_yd[0]),parseInt(_yd[1])-1,parseInt(_yd[2]));const _yd2=yesterdayStr().split('-');const yd2=new Date(parseInt(_yd2[0]),parseInt(_yd2[1])-1,parseInt(_yd2[2]));yd2.setDate(yd2.getDate()+1);return pts.filter(x=>{try{const d=parseTs(x.ts);return d>=yd&&d<yd2}catch(e){return false}});}const _td=todayStr().split('-');const _todayCut=new Date(parseInt(_td[0]),parseInt(_td[1])-1,parseInt(_td[2]));const cuts={today:_todayCut,week:new Date(Date.now()-7*864e5),month:new Date(Date.now()-30*864e5),'3m':new Date(Date.now()-90*864e5),year:new Date(Date.now()-365*864e5),all:new Date(0)};const cut=cuts[p]||new Date(0);return pts.filter(x=>{try{return parseTs(x.ts)>=cut}catch(e){return p==='all'}})}

let _spinWatch=null,_spinMsg=null;
function showSpinner(){
  let sp=document.getElementById('app-spinner');
  if(!sp){
    sp=document.createElement('div');
    sp.id='app-spinner';
    sp.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;z-index:9999';
    sp.innerHTML='<div style="display:flex;flex-direction:column;align-items:center;gap:16px"><div style="width:48px;height:48px;border:4px solid #fff;border-top-color:var(--red);border-radius:50%;animation:spin 0.7s linear infinite"></div><div id="spin-msg" style="color:#fff;font-size:15px;font-weight:600;text-align:center;padding:0 28px;text-shadow:0 1px 4px rgba(0,0,0,.6)"></div></div>';
    document.body.appendChild(sp);
  }
  sp.style.display='flex';
  const _sm=document.getElementById('spin-msg');if(_sm)_sm.textContent='';
  clearTimeout(_spinMsg);_spinMsg=setTimeout(()=>{const m=document.getElementById('spin-msg');if(m)m.textContent='Still saving… please wait and do not tap again'},4000);
  // WATCHDOG: the overlay can never stay on for more than 50 s (a save may wait up to 20 s and then check the sheet for up to 20 s more)
  clearTimeout(_spinWatch);
  _spinWatch=setTimeout(()=>{
    hideSpinner();S._bookingInProgress=false;S._saveInProgress=false;
    try{toast('⚠️ That took too long — check your connection and try again',4500)}catch(e){}
  },50000);
}
function hideSpinner(){
  const sp=document.getElementById('app-spinner');
  if(sp)sp.style.display='none';
  clearTimeout(_spinWatch);_spinWatch=null;clearTimeout(_spinMsg);
}

// whole calendar days between a date and today, in LOCAL time (new Date('yyyy-mm-dd') is UTC midnight = 5:30am in India, which made this a day short)
function daysSince(d){const t=todayStr().split('-'),a=new Date(+t[0],+t[1]-1,+t[2]),b=new Date(d.getFullYear(),d.getMonth(),d.getDate());return Math.round((a-b)/864e5)}
