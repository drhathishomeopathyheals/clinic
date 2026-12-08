// 13-VOICE.JS — Conversational voice assistant

// ── VA state ─────────────────────────────────────────────────
const VA = {
  supported: false,
  recognition: null,
  listening: false,
  pendingChoices: null,
  pendingAction: null,
  history: [],          // multi-turn: [{role:'user'|'assistant', content:'...'}]
  awaitingSlot: null,   // {type:'book'|'reschedule', name, mobile, first, last, date}
  awaitingConfirm: null // {summary, fn}
};

// ── Open / close ──────────────────────────────────────────────
function openVoice(){
  document.getElementById('voice-overlay').classList.add('on');
  VA.history = [];
  VA.awaitingSlot = null;
  VA.awaitingConfirm = null;
  vcReset();
  if(VA.supported) setTimeout(startListening, 400);
  else vcShow('Voice not supported in this browser. Try Chrome on Android or Safari on iPhone.','');
}

function closeVoice(){
  document.getElementById('voice-overlay').classList.remove('on');
  if(VA.recognition && VA.listening) VA.recognition.stop();
  VA.listening = false;
  VA.pendingChoices = null;
  VA.pendingAction = null;
  VA.awaitingSlot = null;
  VA.awaitingConfirm = null;
}

// ── Start listening ───────────────────────────────────────────
function startListening(){
  if(!VA.supported) return;
  VA.pendingChoices = null;
  vcReset();
  document.getElementById('vc-listening').style.display = 'flex';
  document.getElementById('vc-transcript').textContent = 'Listening…';
  document.getElementById('vc-status').textContent = 'Speak now…';
  document.querySelectorAll('.vmic').forEach(b=>b.classList.add('listening'));
  VA.listening = true;
  try{ VA.recognition.start(); } catch(e){ VA.listening = false; }
}

// ── Display helpers ───────────────────────────────────────────
function vcShow(body, status='', acts=[]){
  document.getElementById('vc-listening').style.display = 'none';
  document.getElementById('vc-status').textContent = status||'';
  document.getElementById('vc-body').innerHTML = body;
  const actsEl = document.getElementById('vc-acts');
  actsEl.innerHTML = `<button class="btn bgrs bxs" onclick="startListening()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg> Speak again</button>`;
  if(acts.length){
    const extra = acts.map(a=>`<button class="btn bo bsm" onclick="(${a.fn.toString()})()">${a.label}</button>`).join('');
    actsEl.innerHTML += extra;
  }
}

function vcShowChoices(prompt, choices, onChoose){
  document.getElementById('vc-listening').style.display = 'none';
  document.getElementById('vc-status').textContent = prompt;
  document.getElementById('vc-body').textContent = 'Multiple patients found — choose one:';
  const el = document.getElementById('vc-choices');
  el.style.display = 'flex';
  el.innerHTML = choices.map((c,i)=>`
    <button class="vc-choice" onclick="vcPickChoice(${i})">
      <strong>${i+1}</strong>
      <div><div style="font-weight:600">${c.first} ${c.last}</div>
      <div style="font-size:12px;color:var(--texts)">${c.location||''} · ${c.complaint||''}</div></div>
    </button>`).join('');
  VA.pendingChoices = { choices, onChoose };
}

// ── Reset ─────────────────────────────────────────────────────
function vcReset(){
  document.getElementById('vc-status').textContent = '';
  document.getElementById('vc-body').textContent = '';
  document.getElementById('vc-choices').style.display = 'none';
  document.getElementById('vc-choices').innerHTML = '';
  document.getElementById('vc-acts').innerHTML = `<button class="btn bgrs bxs" id="vc-mic-btn" onclick="startListening()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg> Speak</button>`;
}

// ── Speak text aloud ─────────────────────────────────────────
function vcSpeak(text){
  if(!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.slice(0,250));
  u.lang = 'en-IN'; u.rate = 1.05; u.pitch = 1;
  window.speechSynthesis.speak(u);
}

// ── Pick choice from pending list ────────────────────────────
function vcPickChoice(idx){
  if(!VA.pendingChoices) return;
  const { choices, onChoose } = VA.pendingChoices;
  VA.pendingChoices = null;
  document.getElementById('vc-choices').style.display = 'none';
  if(choices[idx]) onChoose(choices[idx]);
}

// ── Helpers: find patient, extract name/time ─────────────────
function findPatientsByName(name){
  if(!name||name.length<2) return [];
  const n = name.toLowerCase().trim();
  return S.patients.filter(p=>{
    const full = (p.first+' '+p.last).toLowerCase();
    return full.includes(n)||p.mobile===n;
  }).filter((p,i,arr)=>arr.findIndex(x=>x.mobile===p.mobile)===i);
}

function extractName(text){
  return text.replace(/\b(patient|for|the|a|an|please|consultation|follow.?up|medicine|inquiry|book|appointment|schedule|call|in|add|new|register)\b/gi,'').replace(/\s+/g,' ').trim();
}

function extractTime(text){
  const m = text.match(/\b(\d{1,2}(?::\d{2})?)\s*(am|pm)\b/i);
  if(!m) return null;
  let h = parseInt(m[1]);
  const min = m[1].includes(':') ? m[1].split(':')[1] : '00';
  if(m[2].toLowerCase()==='pm' && h<12) h+=12;
  if(m[2].toLowerCase()==='am' && h===12) h=0;
  return `${h.toString().padStart(2,'0')}:${min}`;
}

// ── Build context snapshot for Claude ───────────────────────
function buildVoiceContext(){
  const today = todayStr();
  const tp = todayPatients();
  const waiting = tp.filter(p=>p.status==='Waiting');
  const inRoom = tp.filter(p=>p.status==='In Room');
  const done = tp.filter(p=>['Done','Checked Out'].includes(p.status));
  const rev = tp.reduce((s,p)=>s+(parseInt(p.amount)||0),0);
  const todayAppts = S.appointments.filter(a=>a.date===today&&a.status!=='Cancelled');
  const tmrwAppts = S.appointments.filter(a=>a.date===todayStr(1)&&a.status!=='Cancelled');
  const pendingTasks = S.tasks.filter(t=>['Pending','No Answer'].includes(t.status));
  const freeSlots = [...CFG.MS,...CFG.ES].filter(sl=>!todayAppts.some(a=>a.slot===sl));

  return `You are the voice assistant for ${CFG.NAME}. The receptionist is speaking to you.

CURRENT TIME: ${new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}
TODAY: ${new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'short'})}

QUEUE:
- Waiting (${waiting.length}): ${waiting.map(p=>p.first+' '+p.last+(p.complaint?' - '+p.complaint:'')).join(' | ')||'none'}
- In room (${inRoom.length}): ${inRoom.map(p=>p.first+' '+p.last).join(', ')||'none'}
- Done today (${done.length}): ${done.map(p=>p.first+' '+p.last+' ₹'+(p.amount||0)).join(' | ')||'none'}
- Revenue today: ₹${rev.toLocaleString('en-IN')}

TODAY'S APPOINTMENTS (${todayAppts.length}):
${todayAppts.map(a=>`  ${CFG.SL[a.slot]||a.slot} - ${a.first} ${a.last} [${a.status}] - ${a.reason}`).join('\n')||'  none'}

TOMORROW'S APPOINTMENTS (${tmrwAppts.length}):
${tmrwAppts.map(a=>`  ${CFG.SL[a.slot]||a.slot} - ${a.first} ${a.last} [${a.status}]`).join('\n')||'  none'}

FREE SLOTS TODAY: ${freeSlots.map(s=>CFG.SL[s]||s).join(', ')||'all booked'}
FREE SLOTS TOMORROW: ${[...CFG.MS,...CFG.ES].filter(sl=>!tmrwAppts.some(a=>a.slot===sl)).map(s=>CFG.SL[s]||s).join(', ')}

PENDING CALLS/TASKS (${pendingTasks.length}):
${pendingTasks.slice(0,5).map(t=>`  ${t.type} - ${t.name} ${t.mobile?'('+t.mobile+')':''} - ${t.detail}`).join('\n')||'  none'}

KNOWN PATIENTS (last 20):
${S.patients.slice(0,20).map(p=>`  ${p.first} ${p.last} | ${p.mobile} | ${p.location} | last: ${p.complaint}`).join('\n')}

INSTRUCTIONS:
- Be concise (1-3 sentences). Use ₹ for amounts. Respond warmly but efficiently.
- For ACTIONS, include ONE action tag at the very END of your reply (never in the middle):
  [NAV:home|queue|appts|briefing|analytics] — navigate to tab
  [ADD:consultation|inquiry|medicine|name=FirstName&mob=MOBILE] — open add form, optionally pre-filled
  [BOOK:name=FirstName&mob=MOBILE&date=YYYY-MM-DD&slot=HH:MM] — open booking modal pre-filled
  [CHECKIN:apptId] — check in a patient from their appointment
  [CALLIN:patientId] — call a waiting patient into the room
  [CHECKOUT:patientId] — open checkout modal for a patient
  [P360:mobile] — open patient 360 view
  [CONFIRM:message] — ask user to confirm before doing something
  [SEARCH:query] — open search with query
  [WA:mobile&msg=text] — open WhatsApp with pre-filled message
- If the user wants to do something that needs a form, use the action tag so the UI opens automatically.
- If you're not sure which patient they mean, ask. If a name is ambiguous, list the matches.
- For booking, always confirm the slot with the user before tagging [BOOK:...].
- Never invent patient data. Only use names and mobiles from KNOWN PATIENTS above.`;
}

// ── Main voice handler (Claude AI + fallback) ────────────────
async function processVoice(raw){
  const t = raw.toLowerCase().trim();
  if(!t) return;

  // Handle pending confirmation
  if(VA.awaitingConfirm){
    const confirmWords = /yes|confirm|ok|sure|go ahead|haan|correct|book it|do it/i;
    const cancelWords = /no|cancel|stop|nahi|don't|never mind/i;
    if(confirmWords.test(t)){
      const fn = VA.awaitingConfirm.fn;
      VA.awaitingConfirm = null;
      fn();
      return;
    }
    if(cancelWords.test(t)){
      VA.awaitingConfirm = null;
      vcShow('Cancelled. What else can I help with?','', [{label:'Speak again',fn:startListening}]);
      return;
    }
    // Not yes/no — treat as new query, clear confirm
    VA.awaitingConfirm = null;
  }

  // Handle pending slot selection
  if(VA.awaitingSlot){
    const slot = extractTime(raw);
    if(slot && [...CFG.MS,...CFG.ES].includes(slot)){
      const { first, last, mobile, date } = VA.awaitingSlot;
      VA.awaitingSlot = null;
      const slotLabel = CFG.SL[slot]||slot;
      vcShow(`Booking <strong>${first} ${last}</strong> at <strong>${slotLabel}</strong>…`,'');
      setTimeout(()=>{
        openApptBooking(date,'');
        setTimeout(()=>fillBookPatient(mobile,date),80);
        setTimeout(()=>{
          const btns = document.querySelectorAll('#bk-m button,#bk-e button');
          btns.forEach(b=>{ if(b.dataset&&b.dataset.slot===slot) b.click(); });
          closeVoice();
        },200);
      },300);
      return;
    }
    // User said something else — might be a name or new query
    if(/cancel|stop|never|no/i.test(t)){
      VA.awaitingSlot = null;
      vcShow('OK, cancelled. What else?','');
      return;
    }
  }

  // Handle pending patient choices
  if(VA.pendingChoices){
    const n = parseInt(t);
    if(n===1||/\bone\b|first/i.test(t)){ vcPickChoice(0); return; }
    if(n===2||/\btwo\b|second/i.test(t)){ vcPickChoice(1); return; }
    if(n===3||/\bthree\b|third/i.test(t)){ vcPickChoice(2); return; }
    VA.pendingChoices = null;
  }

  // Show thinking
  vcShow(`<div style="display:flex;align-items:center;gap:8px;color:var(--texts)"><span style="font-size:18px">⋯</span> Understanding…</div>`,'');

  // Add to conversation history (keep last 6 turns for context)
  VA.history.push({role:'user', content:raw});
  if(VA.history.length > 12) VA.history = VA.history.slice(-12);

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        model:'claude-sonnet-4-6',
        max_tokens:400,
        system: buildVoiceContext(),
        messages: VA.history
      })
    });
    const data = await res.json();
    let reply = data.content?.[0]?.text || 'Sorry, I could not understand that.';

    // Add assistant reply to history
    VA.history.push({role:'assistant', content:reply});

    // Parse and execute action tag
    const actionMatch = reply.match(/\[([A-Z0-9]+):([^\]]+)\]$/);
    let actions = [];
    let cleanReply = reply;

    if(actionMatch){
      cleanReply = reply.slice(0, actionMatch.index).trim();
      const [, type, val] = actionMatch;
      const params = {};
      val.split('&').forEach(p=>{ const [k,v]=p.split('='); if(v)params[k]=v; else params._=p; });

      if(type==='NAV'){
        const tabMap={home:'home',queue:'queue',appts:'appts',appointments:'appts',briefing:'briefing',analytics:'analytics'};
        const tab = tabMap[val.toLowerCase()]||val;
        actions.push({label:`→ Open ${val}`, fn:()=>{gotoTab(tab);closeVoice();}});
      }

      else if(type==='ADD'){
        const addType = params._||val.split('&')[0];
        const mob = params.mob||'';
        const name = params.name||'';
        actions.push({label:`+ Add ${addType}`, fn:()=>{
          if(mob) showAddFormPrefill(addType, mob, name, '', addType==='consultation');
          else showAddForm(addType);
          closeVoice();
        }});
      }

      else if(type==='BOOK'){
        const mob = params.mob||params.mobile||'';
        const name = params.name||'';
        const date = params.date||todayStr(1);
        const slot = params.slot||'';
        const pts = mob ? S.patients.filter(p=>p.mobile===mob) : findPatientsByName(name);
        const pt = pts[0];
        if(pt && slot){
          // Confirm then book
          const slotLabel = CFG.SL[slot]||slot;
          const dateLabel = date===todayStr()?'today':(date===todayStr(1)?'tomorrow':date);
          VA.awaitingConfirm = {
            summary:`Book ${pt.first} ${pt.last} at ${slotLabel} ${dateLabel}?`,
            fn:()=>{
              vcShow(`Booking…`,'');
              openApptBooking(date,'');
              setTimeout(()=>fillBookPatient(pt.mobile,date),80);
              setTimeout(()=>{
                const btns = document.querySelectorAll('#bk-m button,#bk-e button');
                btns.forEach(b=>{ if(b.dataset&&b.dataset.slot===slot) b.click(); });
                setTimeout(()=>confirmBook(),300);
                closeVoice();
              },200);
            }
          };
          vcShow(`${cleanReply}<br><br><strong>Confirm:</strong> Book ${pt.first} ${pt.last} at ${slotLabel} ${dateLabel}?`,'',
            [{label:'✓ Yes, book it', fn:()=>{ VA.awaitingConfirm.fn(); VA.awaitingConfirm=null; }},
             {label:'✕ Cancel', fn:()=>{ VA.awaitingConfirm=null; startListening(); }}]);
          return;
        } else if(pt){
          // Have patient but no slot — ask which slot
          VA.awaitingSlot = {first:pt.first, last:pt.last, mobile:pt.mobile, date};
          const freeToday = [...CFG.MS,...CFG.ES].filter(sl=>!S.appointments.some(a=>a.date===date&&a.slot===sl&&a.status!=='Cancelled'));
          vcShow(`${cleanReply}<br><br>Free slots: <strong>${freeToday.map(s=>CFG.SL[s]||s).join(', ')}</strong><br>Which slot?`,'',
            [{label:'Speak slot', fn:startListening}]);
          return;
        } else {
          // Open booking modal for them to fill manually
          actions.push({label:'📅 Open booking', fn:()=>{openApptBooking(date||todayStr(1),'');closeVoice();}});
        }
      }

      else if(type==='CHECKIN'){
        const appt = S.appointments.find(a=>a.id===val);
        if(appt){
          actions.push({label:`✅ Check in ${appt.first}`, fn:()=>{checkInAppt(val);closeVoice();}});
        }
      }

      else if(type==='CALLIN'){
        const pt = S.patients.find(p=>p.id===val);
        if(pt){
          actions.push({label:`📢 Call in ${pt.first}`, fn:()=>{
            pt.status='Call In'; renderQueue();
            if(pt.rowIdx) shPut(CFG.TABS.c,'J'+pt.rowIdx,'Call In');
            closeVoice();
          }});
        }
      }

      else if(type==='CHECKOUT'){
        const pt = S.patients.find(p=>p.id===val);
        if(pt){
          actions.push({label:`✓ Checkout ${pt.first}`, fn:()=>{openUpdateM(val);closeVoice();}});
        }
      }

      else if(type==='P360'){
        const pts = S.patients.filter(p=>p.mobile===val);
        const name = pts[0]?pts[0].first+' '+pts[0].last:val;
        actions.push({label:`👤 View ${name}`, fn:()=>{showP360ByMob(val,name);closeVoice();}});
      }

      else if(type==='SEARCH'){
        actions.push({label:`🔍 Search "${val}"`, fn:()=>{showSearch();setTimeout(()=>{document.getElementById('srch-inp').value=val;doSearch();},100);closeVoice();}});
      }

      else if(type==='WA'){
        const mob = params.mob||params.mobile||val;
        const msg = params.msg ? decodeURIComponent(params.msg) : '';
        if(mob){
          const link = waLink(mob, msg);
          actions.push({label:'💬 Open WhatsApp', fn:()=>{ window.open(link,'_blank'); closeVoice(); }});
        }
      }

      else if(type==='CONFIRM'){
        // Claude is asking us to confirm — show yes/no buttons
        VA.awaitingConfirm = { summary: val, fn: startListening };
        vcShow(`${cleanReply}`,'',
          [{label:'✓ Confirm', fn:()=>{ VA.awaitingConfirm=null; startListening(); }},
           {label:'✕ Cancel', fn:()=>{ VA.awaitingConfirm=null; startListening(); }}]);
        return;
      }
    }

    // Always add speak-again
    actions.push({label:'🎤 Ask again', fn:startListening});
    vcShow(cleanReply||reply,'', actions);
    vcSpeak(cleanReply.replace(/<[^>]+>/g,''));

  } catch(err){
    console.error('Voice AI error:', err);
    processVoiceFallback(raw);
  }
}

// ── Fallback regex router (no network) ───────────────────────
function processVoiceFallback(raw){
  const t = raw.toLowerCase().trim();

  // Handle awaiting slot cancel
  if(VA.awaitingSlot && /cancel|stop|never|no/i.test(t)){
    VA.awaitingSlot = null;
    vcShow('OK, cancelled. What else?','');
    return;
  }

  if(VA.pendingChoices){
    const n = parseInt(t);
    if(n===1||/one|first/i.test(t)){vcPickChoice(0);return;}
    if(n===2||/two|second/i.test(t)){vcPickChoice(1);return;}
    VA.pendingChoices = null;
  }

  if(/\b(go to|go home|open|show|navigate|switch)\b/.test(t)||/^go (home|back)$/i.test(t)){
    if(/brief/i.test(t)){gotoTab('briefing');vcShow('Opening Briefing…','');closeVoice();return;}
    if(/queue/i.test(t)){gotoTab('queue');vcShow('Opening Queue…','');closeVoice();return;}
    if(/appoint/i.test(t)){gotoTab('appts');vcShow('Opening Appointments…','');closeVoice();return;}
    if(/analytic|revenue|stat/i.test(t)){gotoTab('analytics');vcShow('Opening Analytics…','');closeVoice();return;}
    if(/home/i.test(t)||/^home$/i.test(t)){gotoTab('home');vcShow('Opening Home…','');closeVoice();return;}
  }

  if(/summary|brief me|brief|what.*today|today.*summary|morning|how.*day/i.test(t)){intentSummary();return;}
  if(/who.*wait|wait.*patient|queue/i.test(t)){intentQueue();return;}
  if(/who.*room|in.*room|in the room|seeing now|currently with/i.test(t)){intentInRoom();return;}
  if(/how many patient|patient count|patients today/i.test(t)){intentPatientCount();return;}
  if(/yesterday/i.test(t)){intentYesterday();return;}
  if(/revenue|how much|earning|made today/i.test(t)){intentRevenue();return;}
  if(/free.{0,10}slot|available.{0,10}slot|open.{0,10}slot|slot.*free|when.*free|free.*time|^free slots?$/i.test(t)){intentFreeSlots();return;}
  // Book must come before generic "appoint" check
  if(/\b(book|schedule.*appt|appoint.*for)\b/.test(t)){
    const name=extractName(t.replace(/book|appointment|schedule|for|tomorrow|today/gi,''));
    const slot=extractTime(t);
    const date=/tomorrow/i.test(t)?todayStr(1):todayStr(0);
    intentBook(name,date,slot);return;
  }
    if(/appoint|schedule|slots?\b/i.test(t)){
    if(/tomorrow/i.test(t)) intentTomorrowAppts();
    else intentTodayAppts();
    return;
  }
  if(/\b(task|pending|overdue|follow.?up call)\b/.test(t)){
    if(/follow.?up/i.test(t)) intentFollowUpTasks();
    else intentPendingTasks();
    return;
  }
  if(/lapsed|win.?back|not.*come|long.*time/i.test(t)){intentLapsed();return;}

  if(/\b(add|new|log|register)\b/.test(t)){
    if(/inquiry/i.test(t)){intentAddInquiry(extractName(t.replace(/inquiry|add|log|new/gi,'')));return;}
    if(/medicine|pickup|collect/i.test(t)){intentAddMedicine(extractName(t.replace(/medicine|pickup|collect|add|log/gi,'')));return;}
    if(/follow.?up/i.test(t)){showAddForm('consultation','',true);closeVoice();return;}
    intentAddConsultation(extractName(t.replace(/add|new|patient|consultation|register/gi,'')));return;
  }

  

  if(/\b(whatsapp|wa|send.*message|remind.*via|send.*reminder|reminder.*to|review.*request|wish.*birthday|birthday.*wish|eod|end.of.day)\b/i.test(t)){
    if(/review/i.test(t)){intentWAReview(extractName(t.replace(/send|review|request|ask|for|to|whatsapp|wa/gi,'')));return;}
    if(/birthday|wish/i.test(t)){intentWABirthday(extractName(t.replace(/send|birthday|wish|happy|whatsapp|wa/gi,'')));return;}
    if(/eod|end of day|day.*report/i.test(t)){intentWAEOD();return;}
    intentWAReminder(extractName(t.replace(/send|reminder|whatsapp|wa|message|to|for|appointment|remind/gi,'')));return;
  }

  if(/call in|send in/i.test(t)){intentCallIn(extractName(t.replace(/call in|send in|call|patient/gi,'')));return;}
  if(/\b(checkout|check out|done.*patient|patient.*done)\b/i.test(t)){
    const name=extractName(t.replace(/checkout|check out|done|patient/gi,''));
    const matches=name?S.patients.filter(p=>p.status==='In Room'&&(p.first+' '+p.last).toLowerCase().includes(name.toLowerCase())):S.patients.filter(p=>p.status==='In Room');
    if(matches.length===1){vcShow(`Opening checkout for <strong>${matches[0].first} ${matches[0].last}</strong>`,'',[{label:'✓ Checkout',fn:()=>{openUpdateM(matches[0].id);closeVoice();}}]);}
    else if(matches.length>1){vcShowChoices('Which patient to checkout?',matches.slice(0,3),p=>{openUpdateM(p.id);closeVoice();});}
    else{vcShow('No patient currently in room.','');}
    return;
  }
  if(/\b(find|search|look up|show me)\b/.test(t)){
    const name = extractName(t.replace(/find|search|look up|show me/gi,''));
    if(name.length>1){intentFindPatient(name);return;}
  }

  // Bare navigation shortcuts without nav trigger word
  if(/^(home|queue|briefing|appts?|appointments?|analytics)$/i.test(t)){
    const tabMap={home:'home',queue:'queue',briefing:'briefing',appts:'appts',
      appointments:'appts',analytics:'analytics'};
    const tab=tabMap[t.toLowerCase()];
    if(tab){gotoTab(tab);vcShow('Opening '+tab+'…','');closeVoice();return;}
  }

  if(t.length>2) intentFindPatient(t);
  else vcShow(`Try: <em>"Who's waiting"</em>, <em>"Book Priya tomorrow 11am"</em>, <em>"Add patient Ramesh"</em>, or <em>"Today's summary"</em>`,'',
    [{label:'Speak again',fn:startListening}]);
}

// ── Init speech recognition ───────────────────────────────────
function initVoice(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ VA.supported=false; document.querySelectorAll('.vmic').forEach(b=>b.style.display='none'); return; }
  VA.supported = true;
  VA.recognition = new SR();
  VA.recognition.lang = 'en-IN';
  VA.recognition.interimResults = true;
  VA.recognition.maxAlternatives = 3;
  VA.recognition.onresult = e=>{
    let interim='', final='';
    for(let r of e.results){
      if(r.isFinal) final += r[0].transcript;
      else interim += r[0].transcript;
    }
    if(interim) document.getElementById('vc-transcript').textContent = interim;
    if(final){ document.getElementById('vc-transcript').textContent = final; VA.recognition.stop(); }
  };
  VA.recognition.onend = ()=>{
    VA.listening = false;
    document.querySelectorAll('.vmic').forEach(b=>b.classList.remove('listening'));
    document.getElementById('vc-listening').style.display = 'none';
    document.getElementById('vc-mic-btn') && (document.getElementById('vc-mic-btn').innerHTML='Speak again');
    const transcript = document.getElementById('vc-transcript').textContent;
    if(transcript && transcript!=='Listening…') processVoice(transcript);
  };
  VA.recognition.onerror = e=>{
    VA.listening = false;
    document.querySelectorAll('.vmic').forEach(b=>b.classList.remove('listening'));
    document.getElementById('vc-listening').style.display = 'none';
    const msgs={
      'not-allowed':'Microphone permission denied — please allow mic access',
      'no-speech':'No speech detected — please try again',
      'network':'Network error — voice requires internet',
    };
    vcShow(msgs[e.error]||'Could not hear you — please try again','');
  };
}

function voiceOverlayTap(e){
  if(e.target.id==='voice-overlay') closeVoice();
}

// ── Intent functions ──────────────────────────────────────────
function intentQueue(){
  const tp = todayPatients();
  const waiting = tp.filter(p=>p.status==='Waiting');
  const inRoom = tp.filter(p=>p.status==='In Room');
  if(!waiting.length && !inRoom.length){ vcShow('Queue is empty right now.',''); return; }
  let h = '';
  if(waiting.length) h += `<strong>${waiting.length} waiting:</strong> ${waiting.map(p=>`${p.first} ${p.last}`).join(', ')}<br>`;
  if(inRoom.length) h += `<strong>${inRoom.length} in room:</strong> ${inRoom.map(p=>p.first+' '+p.last).join(', ')}`;
  vcShow(h,'', [{label:'→ Queue', fn:()=>{gotoTab('queue');closeVoice();}}]);
}

function intentPatientCount(){
  const tp = todayPatients();
  vcShow(`<strong>${tp.length} patients</strong> today. ${tp.filter(p=>['Done','Checked Out'].includes(p.status)).length} done, ${tp.filter(p=>p.status==='Waiting').length} waiting.`,'');
}

function intentRevenue(){
  const tp = todayPatients();
  const rev = tp.reduce((s,p)=>s+(parseInt(p.amount)||0),0);
  const paid = tp.filter(p=>parseInt(p.amount)>0);
  vcShow(`Today's revenue: <strong>₹${rev.toLocaleString('en-IN')}</strong> from ${paid.length} paid patients.`,'');
}

function intentSummary(){
  const tp = todayPatients();
  const rev = tp.reduce((s,p)=>s+(parseInt(p.amount)||0),0);
  const waiting = tp.filter(p=>p.status==='Waiting').length;
  const inRoom = tp.filter(p=>p.status==='In Room').length;
  const done = tp.filter(p=>['Done','Checked Out'].includes(p.status)).length;
  const tasks = S.tasks.filter(t=>['Pending','No Answer'].includes(t.status)).length;
  const tmrw = S.appointments.filter(a=>a.date===todayStr(1)&&a.status!=='Cancelled').length;
  vcShow(`<strong>Today:</strong> ${tp.length} patients · ₹${rev.toLocaleString('en-IN')}<br>
    <strong>Queue:</strong> ${waiting} waiting · ${inRoom} in room · ${done} done<br>
    <strong>Pending calls:</strong> ${tasks} · <strong>Tomorrow:</strong> ${tmrw} appointments`,'',
    [{label:'→ Briefing', fn:()=>{gotoTab('briefing');closeVoice();}}]);
}

function intentInRoom(){
  const inRoom = todayPatients().filter(p=>p.status==='In Room');
  if(!inRoom.length){ vcShow('No patient in room right now.',''); return; }
  vcShow(`In room: <strong>${inRoom.map(p=>p.first+' '+p.last).join(', ')}</strong>`,'',[
    {label:'✓ Checkout', fn:()=>{openUpdateM(inRoom[0].id);closeVoice();}}
  ]);
}

function intentYesterday(){
  S.homeView='yesterday'; gotoTab('home');
  vcShow('Showing yesterday\'s patients.',''); closeVoice();
}

function intentTodayAppts(){
  const today = todayStr();
  const appts = S.appointments.filter(a=>a.date===today&&a.status!=='Cancelled');
  if(!appts.length){ vcShow('No appointments today.',''); return; }
  vcShow(`<strong>${appts.length} appointments today:</strong><br>${appts.map(a=>`${CFG.SL[a.slot]||a.slot} — ${a.first} ${a.last} [${a.status}]`).join('<br>')}`,'',[
    {label:'→ Calendar', fn:()=>{gotoTab('appts');closeVoice();}}
  ]);
}

function intentTomorrowAppts(){
  const appts = S.appointments.filter(a=>a.date===todayStr(1)&&a.status!=='Cancelled');
  if(!appts.length){ vcShow('No appointments tomorrow yet.',''); return; }
  vcShow(`<strong>${appts.length} appointments tomorrow:</strong><br>${appts.map(a=>`${CFG.SL[a.slot]||a.slot} — ${a.first} ${a.last}`).join('<br>')}`,'',[
    {label:'→ Calendar', fn:()=>{gotoTab('appts');closeVoice();}}
  ]);
}

function intentFreeSlots(){
  const today = todayStr();
  const taken = S.appointments.filter(a=>a.date===today&&a.status!=='Cancelled').map(a=>a.slot);
  const free = [...CFG.MS,...CFG.ES].filter(s=>!taken.includes(s));
  if(!free.length){ vcShow('All slots today are booked.',''); return; }
  vcShow(`<strong>Free today:</strong> ${free.map(s=>CFG.SL[s]||s).join(', ')}`,'',[
    {label:'→ Appointments', fn:()=>{gotoTab('appts');closeVoice();}}
  ]);
}

function intentPendingTasks(){
  const tasks = S.tasks.filter(t=>['Pending','No Answer'].includes(t.status));
  if(!tasks.length){ vcShow('No pending tasks.',''); return; }
  vcShow(`<strong>${tasks.length} pending:</strong><br>${tasks.slice(0,4).map(t=>`${t.name} — ${t.type}`).join('<br>')}`,'',[
    {label:'→ Briefing', fn:()=>{gotoTab('briefing');closeVoice();}}
  ]);
}

function intentFollowUpTasks(){
  const tasks = S.tasks.filter(t=>t.type==='Follow-up call'&&['Pending','No Answer'].includes(t.status));
  if(!tasks.length){ vcShow('No follow-up calls pending.',''); return; }
  vcShow(`<strong>${tasks.length} follow-up calls:</strong><br>${tasks.slice(0,4).map(t=>`${t.name}`).join('<br>')}`,'',[
    {label:'→ Briefing', fn:()=>{gotoTab('briefing');closeVoice();}}
  ]);
}

function intentReminders(){
  const urgent = S.tasks.filter(t=>t.status==='Pending'&&t.due<=todayStr());
  vcShow(urgent.length?`<strong>${urgent.length} urgent items</strong> need attention today.`:'No urgent reminders right now.','',[
    {label:'→ Briefing', fn:()=>{gotoTab('briefing');closeVoice();}}
  ]);
}

function intentLapsed(){
  const lapsed = S.patients.filter(p=>{
    if(!p.ts||p.ptype==='New Patient') return false;
    const days = (Date.now()-new Date(p.ts).getTime())/86400000;
    return days>=CFG.LAPSED_DAYS && !S.lapsedDismissed?.has(p.mobile) && !S.appointments.some(a=>a.mobile===p.mobile&&a.date>=todayStr());
  });
  const unique = [...new Map(lapsed.map(p=>[p.mobile,p])).values()];
  vcShow(unique.length?`<strong>${unique.length} lapsed patients</strong> not seen in ${CFG.LAPSED_DAYS}+ days.`:'No lapsed patients.','',[
    {label:'→ Briefing', fn:()=>{gotoTab('briefing');closeVoice();}}
  ]);
}

function intentFindPatient(name){
  const matches = findPatientsByName(name);
  if(!matches.length){ vcShow(`No patient found matching <em>"${name}"</em>`,''); return; }
  if(matches.length===1){
    const p = matches[0];
    vcShow(`Found <strong>${p.first} ${p.last}</strong> — ${p.location}, last: ${p.complaint}`,'',[
      {label:'View P360', fn:()=>{showP360ByMob(p.mobile,p.first+' '+p.last);closeVoice();}}
    ]);
  } else {
    vcShowChoices(`${matches.length} patients match "${name}"`, matches.slice(0,3),
      p=>{ showP360ByMob(p.mobile,p.first+' '+p.last); closeVoice(); });
  }
}

function intentAddConsultation(name){
  const matches = name ? findPatientsByName(name) : [];
  if(matches.length===1){
    const p = matches[0];
    vcShow(`Found <strong>${p.first} ${p.last}</strong>. Opening form pre-filled.`,'',
      [{label:'Open form', fn:()=>{showAddFormPrefill('consultation',p.mobile,p.first,p.last,true);closeVoice();}}]);
  } else if(matches.length>1){
    vcShowChoices(`${matches.length} patients named "${name}" — which one?`, matches.slice(0,3),
      p=>{showAddFormPrefill('consultation',p.mobile,p.first,p.last,true);closeVoice();});
  } else {
    showAddForm('consultation'); closeVoice();
  }
}

function intentAddFollowup(name){
  const matches = name ? findPatientsByName(name) : [];
  if(matches.length===1){
    vcShow(`Found <strong>${matches[0].first} ${matches[0].last}</strong>. Opening follow-up form.`,'',
      [{label:'Open form', fn:()=>{showAddFormPrefill('consultation',matches[0].mobile,matches[0].first,matches[0].last,true);closeVoice();}}]);
  } else {
    showAddForm('consultation','',true); closeVoice();
  }
}

function intentAddInquiry(name){
  showAddForm('inquiry'); closeVoice();
}

function intentAddMedicine(name){
  const matches = name ? findPatientsByName(name) : [];
  if(matches.length===1){
    vcShow(`Found <strong>${matches[0].first} ${matches[0].last}</strong>. Opening medicine form.`,'',
      [{label:'Open form', fn:()=>{showAddFormPrefill('medicine',matches[0].mobile,matches[0].first,matches[0].last,false);closeVoice();}}]);
  } else {
    showAddForm('medicine'); closeVoice();
  }
}

function intentBook(name, date, slot){
  const matches = name ? findPatientsByName(name) : [];
  if(matches.length===1){
    const p = matches[0];
    const slotLabel = slot ? (CFG.SL[slot]||slot) : 'a slot';
    vcShow(`Booking <strong>${p.first} ${p.last}</strong>${slot?' at '+slotLabel:''}.`,'',
      [{label:'Open booking', fn:()=>{openApptBooking(date||todayStr(1),'');setTimeout(()=>fillBookPatient(p.mobile,date||todayStr(1)),60);closeVoice();}}]);
  } else if(matches.length>1){
    vcShowChoices(`${matches.length} patients named "${name}" — which one?`, matches.slice(0,3),
      p=>{openApptBooking(date||todayStr(1),'');setTimeout(()=>fillBookPatient(p.mobile,date||todayStr(1)),60);closeVoice();});
  } else {
    openApptBooking(date||todayStr(1),''); closeVoice();
  }
}

function intentCallIn(name){
  const matches = name ? S.patients.filter(p=>p.status==='Waiting'&&
    (p.first+' '+p.last).toLowerCase().includes(name.toLowerCase())) : [];
  if(matches.length===1){
    const p = matches[0];
    vcShow(`Calling in <strong>${p.first} ${p.last}</strong>…`,'');
    setTimeout(()=>{
      p.status = 'Call In';
      if(p.rowIdx) shPut(CFG.TABS.c,'J'+p.rowIdx,'Call In');
      renderQueue(); closeVoice();
    },600);
  } else if(matches.length>1){
    vcShowChoices('Which patient to call in?', matches.slice(0,3),
      p=>{ p.status='Call In'; if(p.rowIdx)shPut(CFG.TABS.c,'J'+p.rowIdx,'Call In'); renderQueue(); closeVoice(); });
  } else {
    const allWaiting = todayPatients().filter(p=>p.status==='Waiting');
    if(allWaiting.length===1){
      const p = allWaiting[0];
      vcShow(`Calling in <strong>${p.first} ${p.last}</strong> (only one waiting)…`,'');
      setTimeout(()=>{ p.status='Call In'; if(p.rowIdx)shPut(CFG.TABS.c,'J'+p.rowIdx,'Call In'); renderQueue(); closeVoice(); },600);
    } else {
      vcShow('No waiting patients found with that name.','');
    }
  }
}

function intentWAReminder(name){
  const matches = findPatientsByName(name);
  if(matches.length===1){
    const p = matches[0];
    const appt = S.appointments.find(a=>a.mobile===p.mobile&&a.date>=todayStr()&&a.status!=='Cancelled');
    const msg = appt
      ? `Hi ${p.first}! Reminder for your appointment at ${CFG.NAME} on ${fmtDateSh(appt.date)} at ${CFG.SL[appt.slot]||appt.slot}. See you! 🏥`
      : `Hi ${p.first}! This is a reminder from ${CFG.NAME}. Please call us to schedule your next visit. 🌿`;
    vcShow(`Send WA reminder to <strong>${p.first}</strong>?`,'',
      [{label:'💬 Open WhatsApp', fn:()=>{window.open(waLink(p.mobile,msg),'_blank');closeVoice();}}]);
  } else if(matches.length>1){
    vcShowChoices(`Which patient?`, matches.slice(0,3), p=>{
      const msg = `Hi ${p.first}! Reminder from ${CFG.NAME}. 🏥`;
      window.open(waLink(p.mobile,msg),'_blank'); closeVoice();
    });
  } else {
    vcShow('Patient not found. Try their name or mobile.','');
  }
}

function intentWAReview(name){
  const matches = findPatientsByName(name);
  if(matches.length===1){
    const p = matches[0];
    const msg = `Hi ${p.first}! Hope you're feeling better. We'd really appreciate a quick review — it helps others find us! 🙏\n👉 ${CFG.REVIEW}`;
    vcShow(`Send Google review request to <strong>${p.first}</strong>?`,'',
      [{label:'⭐ Open WhatsApp', fn:()=>{window.open(waLink(p.mobile,msg),'_blank');closeVoice();}}]);
  } else {
    vcShow('Patient not found.','');
  }
}

function intentWABirthday(name){
  const matches = findPatientsByName(name);
  if(matches.length===1){
    const p = matches[0];
    const msg = `Happy Birthday ${p.first}! 🎂 Wishing you great health and happiness. With warm wishes from ${CFG.NAME}. 🌿`;
    vcShow(`Send birthday wish to <strong>${p.first}</strong>?`,'',
      [{label:'🎂 Open WhatsApp', fn:()=>{window.open(waLink(p.mobile,msg),'_blank');closeVoice();}}]);
  } else {
    vcShow('Patient not found.','');
  }
}

function intentWAEOD(){
  const tp = todayPatients();
  const rev = tp.reduce((s,p)=>s+(parseInt(p.amount)||0),0);
  const done = tp.filter(p=>['Done','Checked Out'].includes(p.status));
  const tmrw = S.appointments.filter(a=>a.date===todayStr(1)&&a.status!=='Cancelled');
  const eodMsg = `*${CFG.NAME} — Day Summary ${new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}*\n\n👥 Patients: ${tp.length}\n✅ Completed: ${done.length}\n💰 Revenue: ₹${rev.toLocaleString('en-IN')}\n📅 Tomorrow: ${tmrw.length} appointments\n\n${tmrw.map(a=>`• ${CFG.SL[a.slot]||a.slot} — ${a.first} ${a.last}`).join('\n')}`;
  vcShow(`EOD report ready.`,'',
    [{label:'📊 Send EOD report', fn:()=>{window.open(waLink(CFG.PHONE,eodMsg),'_blank');closeVoice();}}]);
}

