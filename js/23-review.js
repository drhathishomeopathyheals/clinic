// 23-REVIEW.JS — ask each patient for a Google review ONCE: a task is made when their FIRST FOLLOW-UP visit is checked out, due 15 days later
// (CFG.REVIEW_AFTER_DAYS). It shows in Briefing on the due day with a WhatsApp button; "Sent" or "Dismiss" means that person is never asked again.
(function(){
  const esc=window.escH||(s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])));
  const norm=s=>String(s||'').toLowerCase().replace(/[\s\u00a0]+/g,' ').trim();
  const digits=s=>String(s==null?'':s).replace(/\D/g,'');
  const jq=s=>String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
  const nameOf=p=>norm((p.first||'')+' '+(p.last||''));
  const taskKey=t=>digits(t.mobile)+'|'+norm(t.name);
  // has this person already been asked / queued / dismissed? (any Google Review task for the same mobile + name, in any state)
  window.reviewAlreadyHandled=function(p){const k=digits(p.mobile)+'|'+nameOf(p);return (S.tasks||[]).some(t=>t.type==='Google Review'&&taskKey(t)===k)};
  // a FOLLOW-UP visit: THIS PERSON (name + mobile together) has been seen before. An inquiry is not a visit, and someone else on the same mobile does not count.
  window.reviewIsFollowup=function(p){
    const here=parseTs(p.ts);
    // an earlier visit = ANOTHER COMPLETED visit of the same person (status, not just the clock: timestamps only have minute resolution)
    return S.patients.some(x=>x.id!==p.id&&x.type!=='Inquiry'&&samePerson(x,p)&&(x.status==='Checked Out'||x.status==='Done')&&parseTs(x.ts)<=here);
  };
  window.reviewMaybeCreate=function(p){
    if(!p||digits(p.mobile).length<10)return null;                     // no number, no WhatsApp: no task
    if(reviewAlreadyHandled(p)||!reviewIsFollowup(p))return null;
    const days=Number(CFG.REVIEW_AFTER_DAYS)||15;
    const rt={id:uid(),createdAt:nowTs(),due:todayStr(days),type:'Google Review',name:((p.first||'')+' '+(p.last||'')).trim(),mobile:digits(p.mobile),
      detail:'Follow-up visit on '+fmtDateSh(todayStr(0)),status:'Pending',linkedAppt:'',linkedVisit:p.id,retryCount:0,actionHistory:'',resolvedAt:'',carriedOver:false,daysOverdue:0,calledAt:''};
    S.tasks.push(rt);
    rt._rowP=shAppend(CFG.TABS.t,[rt.id,rt.createdAt,rt.due,rt.type,rt.name,rt.mobile,rt.detail,rt.status,'Both','',rt.linkedVisit,0,'','','No',0,'']).then(r=>{if(r&&r.rowIdx)rt.rowIdx=r.rowIdx;return r});
    return rt;
  };
  // ---- Briefing: due review requests, one card per person ----
  function groups(){
    const today=todayStr(0),by={};
    (S.tasks||[]).forEach(t=>{if(t.type!=='Google Review'||t.status!=='Pending'||t.due>today||digits(t.mobile).length<10)return;(by[taskKey(t)]=by[taskKey(t)]||{name:t.name,mobile:digits(t.mobile),due:t.due,detail:t.detail,tasks:[]}).tasks.push(t)});
    return Object.values(by).sort((a,b)=>a.due<b.due?-1:1);
  }
  window.reviewMessage=function(first){return 'Hi '+first+'! 🙏 Thank you for visiting '+CFG.DR_NAME+"'s Homeopathy Clinic. We hope you're feeling better!\n\nWe'd really appreciate it if you could spare 2 minutes to share your experience:\n\n⭐ "+CFG.REVIEW+'\n\nThank you!'};
  window.reviewSectionHtml=function(){
    const g=groups();S._rvGroups=g;if(!g.length)return '';
    let h=`<div class="sl" style="margin-top:14px">⭐ Ask for a Google review (${g.length})</div>`;
    g.forEach((c,i)=>{const first=c.name.split(' ')[0],late=c.due<todayStr(0);
      h+=`<div class="tc" id="rv-${i}" style="margin-bottom:10px;border-left:4px solid #d97706"><div class="tc-top"><div style="min-width:0"><div class="tc-name">${esc(c.name)}</div>
        <div class="tc-det">${esc(c.mobile)} · ${esc(c.detail||'')}${late?` · due ${esc(fmtDateSh(c.due))}`:''}</div></div><span class="badge b-amber">REVIEW</span></div>
        <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><a class="btn bgr" style="flex:1;min-width:110px;text-decoration:none;text-align:center" href="${waLink(c.mobile,reviewMessage(first))}" target="_blank" rel="noopener">💬 WhatsApp</a>
        <button class="btn bgrs" style="flex:1;min-width:90px" onclick="reviewSent(${i})">✓ Sent</button><button class="btn bsl" onclick="reviewDismiss(${i})">Dismiss</button></div></div>`});
    return h;
  };
  function setAll(i,status,msg){
    const g=(S._rvGroups||[])[i];if(!g)return;const ts=nowTs();
    g.tasks.forEach(t=>{t.status=status;t.resolvedAt=ts;if(status==='Sent')t.calledAt=ts;
      const w=()=>{shPut(CFG.TABS.t,'H'+t.rowIdx,status);shPut(CFG.TABS.t,'N'+t.rowIdx,ts);if(status==='Sent')shPut(CFG.TABS.t,'Q'+t.rowIdx,ts)};
      if(t.rowIdx)w();else if(t._rowP)t._rowP.then(w)});
    haptic();toast(msg+' — '+g.name);renderBriefing();try{updateBadges()}catch(e){}
  }
  window.reviewSent=function(i){setAll(i,'Sent','✓ Review request marked sent')};
  window.reviewDismiss=function(i){
    const g=(S._rvGroups||[])[i];if(!g)return;
    stockConfirm({title:'⚠️ Dismiss this review request?',body:'You are about to <b>dismiss</b> the review request for <b>'+esc(g.name)+'</b>.<br>They will <b>never</b> be asked for a review again.',keep:'Keep it',yes:'Yes, dismiss it',onYes:()=>setAll(i,'Dismissed','Review request dismissed')});
  };
})();
