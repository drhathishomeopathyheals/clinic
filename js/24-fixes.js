// 24-FIXES.JS — (1) a call that asked for a reschedule closes only when the booking is really made; (2) confirmation calls booked the old way are moved to the day before
(function(){
  const digits=s=>String(s==null?'':s).replace(/\D/g,'');
  window.rsTaskDone=function(mobile){
    const r=S._rsTask;if(!r)return;if(digits(mobile)!==digits(r.mobile))return;          // somebody else's booking does not close this call
    const t=S.tasks.find(x=>x.id===r.id);S._rsTask=null;if(!t||t.status==='Done')return;
    t.status='Done';t.resolvedAt=nowTs();
    const w=()=>{shPut(CFG.TABS.t,'H'+t.rowIdx,'Done');shPut(CFG.TABS.t,'N'+t.rowIdx,t.resolvedAt)};
    if(t.rowIdx)w();else if(t._rowP)t._rowP.then(w);
    try{renderBriefing();updateBadges()}catch(e){}
  };
  // existing bookings: a pending confirmation call that is due EARLIER than the day before its appointment is moved to that day (never earlier)
  window.confirmDueFix=function(){
    (S.tasks||[]).forEach(t=>{
      if(t.type!=='Confirmation call'||t.status!=='Pending'||!t.linkedAppt||!t.rowIdx)return;
      const a=S.appointments.find(x=>x.id===t.linkedAppt);if(!a||a.status!=='Booked'||!a.date)return;
      const want=confirmDue(a.date);
      if(t.due<want){t.due=want;shPut(CFG.TABS.t,'C'+t.rowIdx,want)}
    });
  };
  const _l=window.loadAll;
  if(typeof _l==='function')window.loadAll=async function(){const r=await _l.apply(this,arguments);try{confirmDueFix()}catch(e){}return r};
})();
