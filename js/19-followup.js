// 19-FOLLOWUP.JS — follow-up is a DATE chosen by the doctor (calendar), and people who share a mobile number stay separate people.
// A follow-up date creates ONE "Follow-up call" task, due the DAY BEFORE that date. It never blocks an appointment slot.
// The date is stored on the visit (Consultations column M, "FollowUpDays"): 'YYYY-MM-DD' (new), a number of days (old rows), or 'none'.
(function(){
  const two=n=>String(n).padStart(2,'0');
  const iso=d=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
  const addDays=(s,n)=>{const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return iso(d)};
  const digits=s=>String(s==null?'':s).replace(/\D/g,'');
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097f ]/g,' ').replace(/\s+/g,' ').trim();
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  window.escH=esc;                                                                            // HTML-safe text for names, places and notes
  // ---------- people: a mobile number can belong to several people (a family); a person is mobile + name ----------
  window.pNameKey=p=>norm(((p&&p.first)||'')+' '+((p&&p.last)||''));
  window.samePerson=(a,b)=>digits(a.mobile)===digits(b.mobile)&&pNameKey(a)===pNameKey(b);
  // the visit of THE PERSON with this mobile and this name (not just whoever last used the number); '' if not known
  window.fuPidOf=function(mobile,name){
    const k=pNameKey({first:String(name||'').split(' ')[0],last:String(name||'').split(' ').slice(1).join(' ')});
    const v=(S.patients||[]).filter(x=>String(x.mobile||'')===String(mobile||'')&&pNameKey(x)===k).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts))[0];return v?v.id:'';
  };
  window.jsq=s=>String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/\r?\n/g,' ');   // safe inside onclick="f('...')"
  // ---------- follow-up value on a visit ----------
  window.fuNorm=function(v){
    if(v==null||v==='')return '';
    const s=String(v).trim();if(/^none$/i.test(s))return 'none';
    if(typeof v==='number'||/^\d{1,3}$/.test(s))return String(parseInt(s));                 // old rows: a number of days
    const d=(typeof normDate==='function')?normDate(v):s;return /^\d{4}-\d{2}-\d{2}$/.test(d)?d:'';
  };
  window.fuDateOf=function(p){                                                                // the follow-up DATE of a visit ('' if none)
    const f=fuNorm(p&&p.followup);if(/^\d{4}-\d{2}-\d{2}$/.test(f))return f;
    if(/^\d+$/.test(f)){try{const d=parseTs(p.ts);if(d&&!isNaN(d))return addDays(iso(d),parseInt(f))}catch(e){}}
    return '';
  };
  window.fuDue=date=>{const d=addDays(date,-1),t=todayStr(0);return d<t?t:d};                // the reminder call is the day before (never in the past)
  window.fuTomorrow=()=>todayStr(1);
  // ---------- tasks ----------
  const person=p=>({m:digits(p.mobile),n:pNameKey(p)});
  window.fuOpenTasks=function(p){const x=person(p);if(!x.m)return [];return (S.tasks||[]).filter(t=>t.type==='Follow-up call'&&['Pending','No Answer'].indexOf(t.status)>=0&&digits(t.mobile)===x.m&&norm(t.name)===x.n)};
  window.fuClose=function(t,status){
    t.status=status;t.resolvedAt=nowTs();
    const w=()=>{if(t.rowIdx){shPut(CFG.TABS.t,'H'+t.rowIdx,status);shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt)}};
    if(t.rowIdx)w();else if(t._rowP)t._rowP.then(w);
  };
  window.fuMakeTask=function(p,date){
    if(!digits(p.mobile))return null;                                                          // no mobile: nobody can be called
    const ft={id:uid(),createdAt:nowTs(),due:fuDue(date),type:'Follow-up call',name:((p.first||'')+' '+(p.last||'')).trim(),mobile:p.mobile,
      detail:'Follow-up on '+fmtDateSh(date)+' · after: '+(p.complaint||''),status:'Pending',linkedAppt:'',linkedVisit:p.id,
      retryCount:0,_session:true,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
    S.tasks.push(ft);
    ft._rowP=shAppend(CFG.TABS.t,[ft.id,ft.createdAt,ft.due,ft.type,ft.name,ft.mobile,ft.detail,ft.status,'Both','',ft.linkedVisit,0,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)ft.rowIdx=r.rowIdx;return r});
    return ft;
  };
  // another phone may have set a reminder for this patient a moment ago: look at the SHEET too, and withdraw any reminder this screen does not know about
  // `mine` (optional) = the reminder this screen just created: only reminders OLDER than it are withdrawn. A reminder that is as new or newer is left alone,
  // so two phones saving at the same instant can never cancel EACH OTHER's reminder and leave none (at worst, if neither saw the other, two briefly co-exist).
  window.fuStale=async function(p,status,mine){
    try{
      const rows=await shRead(CFG.TABS.t);if(!Array.isArray(rows))return;const x=person(p);if(!x.m)return;
      const known=new Set((S.tasks||[]).map(t=>t.id));                                         // taken AFTER the read, so a reminder created just now on this screen is "known"
      for(let j=1;j<rows.length;j++){const r=rows[j];
        if(String(r[3])!=='Follow-up call'||['Pending','No Answer'].indexOf(String(r[7]))<0)continue;
        if(digits(r[5])!==x.m||norm(r[4])!==x.n||known.has(String(r[0])))continue;
        if(mine){const a=parseTs(String(r[1])).getTime(),m=parseTs(mine.createdAt).getTime();if(!(a<m||(a===m&&String(r[0])<String(mine.id))))continue;}   // a total order (time, then id) that every phone agrees on: only an OLDER reminder is mine to withdraw, so one always survives
        shPut(CFG.TABS.t,'H'+(j+1),status||'Cancelled');shPut(CFG.TABS.t,'N'+(j+1),nowTs());
      }
    }catch(e){}
  };
  // set (or change) a follow-up date for a visit; older pending reminders for the same person are withdrawn
  window.fuApply=async function(p,date,opts){
    opts=opts||{};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<=todayStr(0))return {ok:false,why:'Pick tomorrow or a later date'};
    fuOpenTasks(p).forEach(t=>fuClose(t,opts.superseded||'Cancelled'));
    p.followup=date;
    if(opts.writeRow!==false&&p.rowIdx&&p.tab===CFG.TABS.c)await shPut(p.tab,'M'+p.rowIdx,date);
    const t=fuMakeTask(p,date);
    await fuStale(p,opts.superseded||'Cancelled',t);
    if(!opts.quiet){renderAll();updateBadges();toast(t?('📅 Follow-up set for '+fmtDateSh(date)+' — reminder call on '+fmtDateSh(t.due)):('📅 Follow-up date saved ('+fmtDateSh(date)+') — no mobile number, so no reminder call'),4200)}
    return {ok:true,task:t};
  };
  window.fuRemove=async function(p,opts){
    opts=opts||{};fuOpenTasks(p).forEach(t=>fuClose(t,'Cancelled'));
    p.followup='none';if(p.rowIdx&&p.tab===CFG.TABS.c)await shPut(p.tab,'M'+p.rowIdx,'none');
    await fuStale(p,'Cancelled');
    if(!opts.quiet){renderAll();updateBadges();toast('✓ Follow-up removed')}
  };
  window.quickSetFu=async function(pid,date){const p=S.patients.find(x=>x.id===pid);if(!p||!date)return;return fuApply(p,date,{superseded:'Cancelled'})};
  window.setFollowUp=window.quickSetFu;
  // "✕" on Briefing's "Set follow-up" card passes a PATIENT id (it used to be ignored: the function only understood task ids)
  (function(){const old=window.fuNotNeeded;
    window.fuNotNeeded=async function(id){
      const t=(S.tasks||[]).find(x=>x.id===id);if(t&&typeof old==='function')return old.apply(this,arguments);
      const p=(S.patients||[]).find(x=>x.id===id);if(!p)return;
      await fuRemove(p,{quiet:true});toast('✓ '+(p.first||'')+' — no follow-up needed');renderAll();updateBadges();
    };})();
  // ---------- the calendar picker (used from the patient card and from Briefing) ----------
  window.openFuPicker=function(pid,opts){
    opts=opts||{};const p=S.patients.find(x=>x.id===pid);if(!p)return;
    if(document.getElementById('fu-pick'))document.getElementById('fu-pick').remove();
    const cur=fuDateOf(p),hasCur=/^\d{4}-\d{2}-\d{2}$/.test(cur)&&cur>todayStr(0);
    const ov=document.createElement('div');ov.id='fu-pick';
    ov.style.cssText='position:fixed;inset:0;z-index:9700;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center;font-family:Arial,sans-serif';
    ov.innerHTML='<div role="dialog" aria-modal="true" style="background:#fff;border-radius:18px 18px 0 0;width:100%;max-width:480px;padding:20px 18px 22px">'
      +'<div style="font-size:18px;font-weight:700;margin-bottom:4px">📅 Follow-up — '+esc(((p.first||'')+' '+(p.last||'')).trim())+'</div>'
      +'<div style="font-size:13px;color:#6b7280;margin-bottom:14px;line-height:1.4">Pick the date the patient should come back. A reminder call is set for the <b>day before</b>. No appointment slot is blocked.'+(hasCur?'<br><b>Now set:</b> '+esc(fmtDateSh(cur)):'')+'</div>'
      +'<input id="fu-date" type="date" min="'+fuTomorrow()+'" value="'+(hasCur?cur:'')+'" style="width:100%;box-sizing:border-box;font-size:17px;padding:12px;border:1px solid #d1d5db;border-radius:10px;color-scheme:light;margin-bottom:10px">'
      +'<div id="fu-err" style="display:none;color:#b91c1c;font-size:13px;margin-bottom:8px"></div>'
      +'<button id="fu-save" style="width:100%;background:#16a34a;color:#fff;border:0;border-radius:12px;padding:14px;font-size:16px;font-weight:700">Save follow-up date</button>'
      +(hasCur||fuOpenTasks(p).length?'<button id="fu-remove" style="width:100%;margin-top:8px;background:#fff;color:#b91c1c;border:1px solid #fecaca;border-radius:12px;padding:11px;font-size:14px;font-weight:600">Remove follow-up</button>':'')
      +'<button id="fu-cancel" style="width:100%;margin-top:8px;background:#fff;color:#374151;border:1px solid #d1d5db;border-radius:12px;padding:11px;font-size:14px">Cancel</button></div>';
    document.body.appendChild(ov);
    const close=()=>ov.remove(),after=()=>{if(opts.after)opts.after()};
    ov.querySelector('#fu-cancel').onclick=close;ov.addEventListener('click',e=>{if(e.target===ov)close()});
    ov.querySelector('#fu-save').onclick=async function(){
      const d=document.getElementById('fu-date').value,er=document.getElementById('fu-err');
      if(!d||d<=todayStr(0)){er.textContent='⚠️ Please pick tomorrow or a later date';er.style.display='block';return}
      this.disabled=true;close();await fuApply(p,d);after();
    };
    const rm=ov.querySelector('#fu-remove');if(rm)rm.onclick=async function(){this.disabled=true;close();await fuRemove(p);after()};
  };
  // the patient's latest visit (a Consultations visit if there is one: that is where the date is stored)
  window.fuVisitOf=function(visits){return visits.find(v=>v.tab===CFG.TABS.c&&v.type!=='Inquiry')||visits.find(v=>v.type!=='Inquiry')||visits[0]};
  // ---------- the follow-up card on the patient card ----------
  window.fuCardHtml=function(visits){
    const v=fuVisitOf((visits||[]).filter(x=>x.type!=='Inquiry'));if(!v||!digits(v.mobile))return '';                 // an inquiry is not a patient yet: no follow-up box
    const d=fuDateOf(v),has=d&&d>=todayStr(0),pend=fuOpenTasks(v)[0];
    const line=has?('Follow-up on <b>'+esc(fmtDateSh(d))+'</b>'+(pend?' · reminder call '+esc(fmtDateSh(pend.due)):''))
      :(fuNorm(v.followup)==='none'?'No follow-up needed':(d?'Last follow-up date '+esc(fmtDateSh(d))+' has passed':'No follow-up set'));
    return '<div style="background:#fff;border:0.5px solid var(--border);border-radius:var(--r);padding:12px;margin-bottom:12px;display:flex;align-items:center;gap:10px">'
      +'<div style="flex:1"><div style="font-size:10px;font-weight:700;color:var(--texts);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Follow-up</div><div id="fu-line" style="font-size:14px">'+line+'</div></div>'
      +'<button class="btn bp bsm" id="fu-open" onclick="openFuPicker(\''+jsq(v.id)+'\',{after:()=>{try{showP360ByMob(\''+jsq(v.mobile)+'\',\''+jsq(((v.first||'')+' '+(v.last||'')).trim())+'\')}catch(e){}}})">📅 '+(has?'Change':'Set follow-up')+'</button></div>';
  };
  window.fuOthersHtml=function(mobile,p){
    const others=[];const seen={};
    (S.patients||[]).forEach(x=>{if(x.mobile!==mobile||x.type==='Inquiry')return;const k=pNameKey(x);if(!k||k===pNameKey(p)||seen[k])return;seen[k]=1;others.push(((x.first||'')+' '+(x.last||'')).trim())});
    if(!others.length)return '';
    return '<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:var(--r);padding:10px 12px;margin-bottom:12px;font-size:13px">👥 <b>Same mobile number is also used by:</b> '
      +others.map(n=>'<a href="#" style="color:#1d4ed8;font-weight:600;display:inline-block;padding:8px 6px;margin:-4px 0" onclick="showP360ByMob(\''+jsq(mobile)+'\',\''+jsq(n)+'\');return false">'+esc(n)+'</a>').join(', ')+'</div>';
  };
  // ---------- "Notes" on the Add form is now "Medicines given (last ones)" (inquiries keep "Notes") ----------
  window.fuNotesLabel=function(){
    const l=document.getElementById('a-notes-lbl'),t=document.getElementById('a-notes');if(!l||!t)return;
    const inq=(S.addType==='inquiry');
    const ng=document.getElementById('ag-notes');if(ng)ng.style.display=inq?'':'none';        // consultations show the last medicines (read-only) instead of a typing box
    l.innerHTML=inq?'Notes':'Medicines given <span style="color:var(--texts);font-weight:400">(last ones)</span>';
    t.placeholder=inq?'Any extra details…':(t.dataset.last?('Last given: '+t.dataset.last):'e.g. AA 200, His 30 — what the patient was last given');
  };
  window.showAddForm_=window.showAddForm;
  const wrap=(n,fresh)=>{const f=window[n];if(typeof f!=='function')return;window[n]=function(){const r=f.apply(this,arguments);try{if(fresh){const t=document.getElementById('a-notes');if(t)t.dataset.last=''}fuNotesLabel()}catch(e){}return r}};
  wrap('showAddForm',true);wrap('selAddType',false);
})();
