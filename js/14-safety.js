// 14-SAFETY.JS (containment v1) — structural guarantees, independent of individual handlers
(function(){
  // 1) No async action can ever leave the spinner on, whatever path it exits by (return / error / timeout)
  const spinGuard=(name,busyFlag)=>{const o=window[name];if(typeof o!=='function')return;
    window[name]=async function(){
      if(busyFlag&&S[busyFlag])return;                       // ignore a second tap while the first is still running
      try{return await o.apply(this,arguments)}
      finally{hideSpinner();if(busyFlag&&name==='confirmBook'){S._bookingInProgress=false}}
    }};
  spinGuard('confirmBook','_bookingInProgress');
  spinGuard('saveUpdate','_saveInProgress');
  ['checkInAppt','confirmRs','confirmFitnessPayment','updApptSt','confirmCourier','submitFitnessWillComeAgain'].forEach(n=>spinGuard(n));
  // 2) Add-to-queue: single flight (a double tap on a slow connection used to create two patients)
  const sa=window.submitAdd;
  window.submitAdd=async function(){
    if(S._addBusy)return;S._addBusy=true;
    try{return await sa.apply(this,arguments)}finally{S._addBusy=false;hideSpinner()}
  };
  // 3) Refreshes never overlap (timer + tab-visibility + manual used to stack up to 40+ requests)
  const la=window.loadAll;
  window.loadAll=async function(){
    if(S._loading){S._loadQueued=true;return false}
    S._loading=true;
    try{return await la.apply(this,arguments)}
    finally{S._loading=false;if(S._loadQueued){S._loadQueued=false;setTimeout(()=>window.loadAll(),500)}}
  };
})();
