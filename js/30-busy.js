// 30-BUSY.JS — every save SHOWS that it is working: a spinner inside the tapped button (which is disabled meanwhile), a thin progress bar at the top,
// and a "Saving…" pill if it takes a moment. Identical stock requests that are still in flight are ONE request (a nervous second tap cannot double-count).
(function(){
  let lastTap=null;const busyBtns=new Map();let barT=null,pillT=null,failT=null;
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,.btn,[role=button],a.btn');if(b)lastTap={b,t:Date.now()}},true);
  const bar=()=>document.getElementById('busy-bar'),pill=()=>document.getElementById('busy-pill');
  const mk=()=>{if(document.getElementById('busy-bar'))return;
    const a=document.createElement('div');a.id='busy-bar';a.setAttribute('aria-hidden','true');document.body.appendChild(a);
    const p=document.createElement('div');p.id='busy-pill';p.setAttribute('role','status');p.setAttribute('aria-live','polite');p.innerHTML='<span class="busy-spin"></span><span>Saving…</span>';document.body.appendChild(p)};
  function release(){busyBtns.forEach((was,b)=>{b.classList.remove('is-busy');b.removeAttribute('aria-busy');if(!was&&'disabled' in b)b.disabled=false});busyBtns.clear();
    clearTimeout(barT);clearTimeout(pillT);clearTimeout(failT);barT=pillT=failT=null;const a=bar(),p=pill();if(a)a.classList.remove('on');if(p)p.classList.remove('on')}
  window.__busyChange=function(n,was){
    if(typeof document==='undefined'||!document.body)return;mk();
    if(n>was){
      const t=lastTap;
      if(t&&Date.now()-t.t<900&&document.contains(t.b)&&!busyBtns.has(t.b)){busyBtns.set(t.b,!!t.b.disabled);t.b.classList.add('is-busy');t.b.setAttribute('aria-busy','true');if('disabled' in t.b)t.b.disabled=true}
      if(!barT&&!bar().classList.contains('on'))barT=setTimeout(()=>{barT=null;if(window.__pendingWrites>0)bar().classList.add('on')},100);
      if(!pillT&&!pill().classList.contains('on'))pillT=setTimeout(()=>{pillT=null;if(window.__pendingWrites>0)pill().classList.add('on')},400);
      clearTimeout(failT);failT=setTimeout(release,35000);                                   // a safety net: never stay "busy" forever
    }
    if(n<=0)release();
  };
  const inflight=new Map(),_sa=window.stockAct;
  if(_sa)window.stockAct=function(action,params,label){
    const key=action+'|'+JSON.stringify(params||{},(k,v)=>k==='opId'?undefined:v);
    if(inflight.has(key))return inflight.get(key);
    const p=Promise.resolve(_sa.apply(this,arguments)).finally(()=>inflight.delete(key));inflight.set(key,p);return p};
})();
