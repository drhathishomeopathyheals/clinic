// 29-COUNT.JS — COUNT SHELF: reconcile the real shelf against the system for many medicines at once.
// Count (or tap "✓ Matches") -> review the differences -> ONE save. A matching count is recorded as "Verified" (so "last counted" is known).
// The draft is kept on this device, so an interruption loses nothing. The one-medicine "Stock-take" on each medicine's screen is unchanged.
(function(){
  const esc=window.escH,KEY='zalak_count_draft',HINT='zalak_count_hint';
  const med=s=>S.stock.find(x=>x.serial===Number(s));
  const fresh=()=>({v:1,vals:{},sys:{},start:Date.now(),q:'',f:'all',type:'All',sort:'az'});
  const loadDraft=()=>{try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(!d||d.v!==1||!d.vals)return null;
    Object.keys(d.vals).forEach(k=>{if(!med(k))delete d.vals[k]});return Object.keys(d.vals).length?d:null}catch(e){return null}};
  const saveDraft=()=>{try{const c=S._cnt;if(!c||!Object.keys(c.vals).length)localStorage.removeItem(KEY);else localStorage.setItem(KEY,JSON.stringify(c))}catch(e){}};
  const sysOf=m=>m.setup?null:m.qty;
  const dayLabel=t=>{const two=(f,s)=>`<span class="cs-full">${f}</span><span class="cs-short">${s}</span>`;if(!t)return two('never counted','never');const d=new Date(t),n=new Date();if(d.toDateString()===n.toDateString())return two('counted today','today');const x=d.toLocaleDateString('en-IN',{day:'numeric',month:'short'});return two('counted '+x,x)};       // a phone shows the short form so it is never cut off
  const stat=m=>{const c=S._cnt,v=c.vals[m.serial],has=v!==undefined,sys=sysOf(m);return{has,v,sys,diff:has&&(sys===null||v!==sys)}};
  const totals=()=>{const act=S.stock.filter(m=>!m.retired);let counted=0,differ=0;act.forEach(m=>{const s=stat(m);if(s.has){counted++;if(s.diff)differ++}});return{n:act.length,counted,differ}};
  // ---------------- open / leave ----------------
  window.showCount=function(tries){
    if(!S.stockReady||!S.stock.length){          // still starting up (or refreshing): wait a moment before saying anything
      if(typeof tries==='number'&&tries<10){setTimeout(()=>showCount(tries+1),500);return}
      if(typeof tries!=='number'){setTimeout(()=>showCount(1),500);return}
      toast('⚠️ The medicine list is not set up yet');return}
    const d=loadDraft();S._cnt=d||fresh();S._cntResumed=!!d;S._cntLast=S._cntLast||{};S._cntPanel=false;
    S.stack.push(document.getElementById('scr-stock').classList.contains('on')?'scr-stock':getCur());hideAll();document.getElementById('scr-count').classList.add('on');       // Back returns to the Stock page
    buildSticky();renderCount();
    if(window.stockLoadLog)stockLoadLog().then(log=>{const L={};log.forEach(e=>{if(/^(count|count correction|verified|opening balance)$/i.test(e.reason)&&(!L[e.serial]||e.t>L[e.serial]))L[e.serial]=e.t});S._cntLast=L;if(document.getElementById('scr-count').classList.contains('on'))renderCount(true)}).catch(()=>{})};
  window.cntLeave=function(){const n=Object.keys((S._cnt||{vals:{}}).vals).length;try{goBack()}catch(e){}if(n)toast('Your count is saved on this device. Continue from Count shelf any time.',4200)};
  // ---------------- the sticky top: ALWAYS visible, ALWAYS live ----------------
  function buildSticky(){const c=S._cnt,el=document.getElementById('cnt-sticky');if(!el)return;
    const tl=medTypeList().present,tc={};S.stock.filter(m=>!m.retired).forEach(m=>{const t=m.type||'Unspecified';tc[t]=(tc[t]||0)+1});
    el.innerHTML=`<div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px"><div id="cnt-progress-txt" style="font-size:15px;font-weight:700"></div><span style="display:flex;gap:14px;white-space:nowrap"><a href="#" id="cnt-paste" onclick="cntPaste();return false" style="font-size:13px;font-weight:700">Paste counts</a><a href="#" id="cnt-startover" onclick="cntStartOver();return false" style="font-size:13px;font-weight:700;display:none">Start over</a></span></div>
      <div class="cnt-prog" id="cnt-bar"><i style="width:0%"></i></div>
      <div style="display:flex;gap:8px;margin-bottom:8px"><input class="fi" id="cnt-q" type="search" autocomplete="off" placeholder="Search medicines…" value="${esc(c.q)}" oninput="cntSearch(this.value)" style="margin:0;flex:1;min-width:0"><button class="btn bo" id="cnt-fbtn" aria-expanded="false" aria-controls="cnt-panel" onclick="cntPanel()" style="min-width:48px;min-height:44px;padding:0 10px" aria-label="Filter and sort">⚙</button></div>
      <div id="cnt-panel" style="display:none;gap:8px;margin-bottom:8px">${tl.length>1?`<select class="fi" style="flex:1;min-width:0;margin:0;min-height:42px;font-size:13px" onchange="cntType2(this.value)" aria-label="Type"><option value="All">All types</option>${tl.map(t=>`<option value="${esc(t)}"${c.type===t?' selected':''}>${esc(t)} (${tc[t]})</option>`).join('')}</select>`:''}<select class="fi" style="flex:1;min-width:0;margin:0;min-height:42px;font-size:13px" onchange="cntSort(this.value)" aria-label="Sort"><option value="az"${c.sort==='az'?' selected':''}>A – Z</option><option value="oldest"${c.sort==='oldest'?' selected':''}>Longest since counted</option></select></div>
      <div class="tg" id="cnt-chips" style="overflow-x:auto;flex-wrap:nowrap;margin-bottom:2px"></div>`}
  function paintSummary(){const c=S._cnt;if(!c)return;const t=totals();
    const pt=document.getElementById('cnt-progress-txt');if(pt)pt.innerHTML=`${t.counted} of ${t.n} counted${t.differ?` · <span style="color:var(--amberd)">${t.differ} differ</span>`:''}`;
    const pb=document.querySelector('#cnt-bar>i');if(pb)pb.style.width=(t.n?Math.round(t.counted*100/t.n):0)+'%';
    const so=document.getElementById('cnt-startover');if(so)so.style.display=t.counted?'inline':'none';
    const chip=(k,x,n)=>`<button class="to${c.f===k?' on':''}" style="white-space:nowrap" onclick="cntFilter('${k}')">${x} ${n}</button>`;
    const ch=document.getElementById('cnt-chips');if(ch)ch.innerHTML=chip('all','All',t.n)+chip('todo','Not counted',t.n-t.counted)+chip('diff','Differs',t.differ)+chip('done','Counted',t.counted);
    const fb=document.getElementById('cnt-fbtn');if(fb){const on=c.type!=='All'||c.sort!=='az';fb.style.borderColor=on?'var(--red)':'';fb.style.background=on?'var(--tint)':'';fb.setAttribute('aria-expanded',String(!!S._cntPanel))}
    const pn=document.getElementById('cnt-panel');if(pn)pn.style.display=S._cntPanel?'flex':'none';
    const sub=document.getElementById('cnt-sub');if(sub)sub.textContent=`${t.counted} of ${t.n} counted`+(t.differ?` · ${t.differ} differ`:'');
    const foot=document.getElementById('cnt-foot');if(foot){foot.innerHTML=`<button class="btn bo" style="flex:1;min-height:48px;font-weight:700" onclick="cntLeave()">Leave</button><button class="btn bgrs" id="cnt-review-btn" style="flex:2;min-height:48px;font-weight:700"${t.counted?'':' disabled'} onclick="cntReview()">${t.counted?`Review &amp; save (${t.counted})`:'Count something to review'}</button>`}}
  window.cntPanel=function(){S._cntPanel=!S._cntPanel;paintSummary()};
  // ---------------- the list ----------------
  const visibleRows=()=>{
    const c=S._cnt;let rows=S.stock.filter(m=>!m.retired).filter(m=>{const s=stat(m);
      if(c.f==='todo'&&s.has)return false;if(c.f==='diff'&&!s.diff)return false;if(c.f==='done'&&!s.has)return false;
      if(c.type!=='All'&&(m.type||'Unspecified')!==c.type)return false;return stockMatch(m,c.q)});
    rows.sort(c.sort==='oldest'?(a,b)=>((S._cntLast[a.serial]||0)-(S._cntLast[b.serial]||0))||a.name.localeCompare(b.name):(a,b)=>a.name.localeCompare(b.name));return rows};
  const rowHtml=m=>{const s=stat(m),cls=s.has?(s.diff?'diff':'ok'):'';const d=(s.has&&s.sys!==null)?s.v-s.sys:null;const pressed=s.has&&s.v===s.sys;
    const changed=s.has&&S._cnt.sys[m.serial]!==undefined&&S._cnt.sys[m.serial]!==m.qty&&s.sys!==null;
    return `<div class="cnt-row ${cls}" data-cr="${m.serial}"><div class="cnt-main"><div class="cnt-name">${esc(m.name)}</div><div class="cnt-sub">${s.sys===null?'<b>New medicine</b> · not counted yet':'System <b>'+m.qty+'</b>'} · ${dayLabel(S._cntLast[m.serial])}${changed?' · <b>⚠ system changed</b>':''}</div></div>
      <span class="cnt-diff-badge ${d>0?'up':d<0?'down':''}" id="cb-${m.serial}">${d===null||d===0?'':(d>0?'+':'')+d}</span>
      <div class="cnt-act"><input class="cnt-in" type="number" inputmode="numeric" enterkeyhint="next" min="0" step="1" placeholder="Count" value="${s.has?s.v:''}" aria-label="Count for ${esc(m.name)}" oninput="cntType(${m.serial},this.value)" onkeydown="cntKey(event,${m.serial})">
      ${s.sys===null?'':`<button class="cnt-ok-btn" aria-label="Matches the system (${m.qty})" aria-pressed="${pressed}" onclick="cntMatch(${m.serial})"><span class="cnt-tick">✓</span><span class="cnt-lbl">${pressed?'Matched':'Matches'}</span></button>`}</div></div>`};
  window.renderCount=function(keepScroll){
    const body=document.getElementById('cnt-body');if(!body)return;const c=S._cnt;if(!c)return;const sc=body.scrollTop;const rows=visibleRows();
    const hintOn=(()=>{try{return !localStorage.getItem(HINT)}catch(e){return true}})();
    body.innerHTML=`${S._cntResumed?`<div class="alert al-b" style="margin-bottom:10px;font-size:13px">Continuing the count you started ${new Date(c.start).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}.</div>`:''}
      ${hintOn?`<div class="alert al-b" id="cnt-hint" style="margin-bottom:10px;font-size:13px">Tap <b>✓ Matches</b> if the shelf shows the system number, or type what you counted. Nothing is saved until you <b>Review &amp; save</b>. <a href="#" onclick="cntHintOff();return false" style="font-weight:700;white-space:nowrap">Got it</a></div>`:''}
      <div id="cnt-list">${rows.length?rows.map(rowHtml).join(''):`<div class="empty" style="padding:24px;text-align:center;color:var(--texts)">${c.q?'No medicine matches "'+esc(c.q)+'".':'Nothing here.'}</div>`}</div>`;
    paintSummary();if(keepScroll)body.scrollTop=sc};
  window.cntHintOff=function(){try{localStorage.setItem(HINT,'1')}catch(e){}const h=document.getElementById('cnt-hint');if(h)h.remove()};
  // in-place updates while typing (the box keeps focus) - the summary and chips update on EVERY keystroke
  const paint=serial=>{const m=med(serial),row=document.querySelector(`[data-cr="${serial}"]`);if(m&&row){const s=stat(m);
    row.classList.remove('ok','diff');if(s.has)row.classList.add(s.diff?'diff':'ok');
    const b=document.getElementById('cb-'+serial);if(b){const d=(s.has&&s.sys!==null)?s.v-s.sys:null;b.textContent=d===null||d===0?'':(d>0?'+':'')+d;b.className='cnt-diff-badge '+(d>0?'up':d<0?'down':'')}
    const ok=row.querySelector('.cnt-ok-btn');if(ok){const p=s.has&&s.v===s.sys;ok.setAttribute('aria-pressed',String(p));const l=ok.querySelector('.cnt-lbl');if(l)l.textContent=p?'Matched':'Matches'}}
    paintSummary()};
  window.cntType=function(serial,v){const c=S._cnt,m=med(serial);if(!m)return;const row=document.querySelector(`[data-cr="${serial}"]`);
    if(String(v).trim()===''){delete c.vals[serial];delete c.sys[serial];if(row)row.classList.remove('bad')}
    else{const n=Number(v);if(!Number.isInteger(n)||n<0||n>1000000){if(row)row.classList.add('bad');delete c.vals[serial]}else{if(row)row.classList.remove('bad');c.vals[serial]=n;if(c.sys[serial]===undefined)c.sys[serial]=m.qty}}
    saveDraft();paint(serial)};
  window.cntMatch=function(serial){const c=S._cnt,m=med(serial);if(!m||m.setup)return;
    if(c.vals[serial]===m.qty){delete c.vals[serial];delete c.sys[serial]}else{c.vals[serial]=m.qty;c.sys[serial]=m.qty}
    const inp=document.querySelector(`[data-cr="${serial}"] .cnt-in`);if(inp)inp.value=c.vals[serial]===undefined?'':c.vals[serial];
    const row=document.querySelector(`[data-cr="${serial}"]`);if(row)row.classList.remove('bad');saveDraft();paint(serial)};
  window.cntKey=function(e,serial){if(e.key!=='Enter')return;e.preventDefault();const ins=[...document.querySelectorAll('#cnt-list .cnt-in')],i=ins.indexOf(e.target);if(ins[i+1]){ins[i+1].focus();ins[i+1].select&&ins[i+1].select()}};
  window.cntFilter=function(f){S._cnt.f=f;saveDraft();renderCount()};
  window.cntSearch=function(v){S._cnt.q=String(v||'');renderCount()};
  window.cntType2=function(t){S._cnt.type=t;renderCount()};window.cntSort=function(s){S._cnt.sort=s;renderCount()};
  window.cntStartOver=function(){stockConfirm({title:'Start the count again?',keep:'Keep my count',yes:'Yes, start over',body:'The counts you entered on this device will be cleared. Nothing has been saved to the stock yet.',
    onYes:()=>{S._cnt=fresh();S._cntResumed=false;saveDraft();buildSticky();renderCount()}})};

  // ---------------- PASTE COUNTS: fill many counts from a list (e.g. two columns copied from a spreadsheet) ----------------
  const nz=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const matchMed=q=>{
    const k=nz(q);if(!k)return{none:true};const act=S.stock.filter(m=>!m.retired);
    let c=act.filter(m=>nz(m.name)===k||(m.alias&&nz(m.alias)===k));
    if(!c.length){const toks=k.split(' ');c=act.filter(m=>{const h=nz(m.name)+' '+nz(m.alias);return toks.every(t=>h.includes(t))})}
    return c.length===1?{m:c[0]}:c.length>1?{many:c}:{none:true}};
  const parseLine=raw=>{
    let t=String(raw||'').replace(/\r/g,'').trim();if(!t)return null;t=t.replace(/^["']|["']$/g,'');
    let name,cnt;
    if(t.indexOf('\t')>=0){const p=t.split('\t').map(x=>x.trim().replace(/^["']|["']$/g,'')).filter(x=>x!=='');name=p[0];cnt=p.length>1?p[p.length-1]:''}
    else{const m=t.match(/^(.*?)\s*(?:=|:|,|;|->|\s)\s*(-?\d+(?:\.\d+)?)\s*$/);if(m){name=m[1];cnt=m[2]}else{name=t;cnt=''}}
    return{raw:t,name:(name||'').trim(),cnt:String(cnt).trim()}};
  window.cntPaste=function(){
    document.getElementById('stock-mov').classList.add('on');
    document.getElementById('stock-mov-cnt').innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:4px">Paste counts</h2>
      <div style="font-size:13px;color:var(--textm);margin-bottom:8px">One medicine per line, with its count. From a spreadsheet, copy two columns (medicine, count) and paste. <b>Nothing is saved yet</b>: the counts are filled in so you can review them first.</div>
      <textarea id="cp-text" class="fi" rows="9" placeholder="HAIR Fall&#9;3&#10;MIGRAINE m&#9;2&#10;SINUS SBL 7 = 5" style="font-size:14px;font-family:inherit;min-height:170px"></textarea>
      <div id="cp-err" class="alert al-r" style="display:none;margin-top:8px"></div>
      <button class="btn bgrs bfl" style="margin-top:10px;min-height:48px;font-weight:700" onclick="cntPasteApply()">Fill the counts</button><button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">Cancel</button>`;
    setTimeout(()=>{const t=document.getElementById('cp-text');if(t)t.focus()},50)};
  window.cntPasteApply=function(){
    const box=document.getElementById('cp-text'),err=document.getElementById('cp-err');err.style.display='none';
    const lines=String(box.value||'').split('\n').map(parseLine).filter(Boolean);
    if(!lines.length){err.textContent='Paste at least one line, for example:  HAIR Fall  3';err.style.display='block';return}
    const c=S._cnt,filled=[],bad=[];let replaced=0;
    lines.forEach(l=>{
      const n=Number(l.cnt);
      if(l.cnt===''||!Number.isInteger(n)||n<0||n>1000000){bad.push({t:l.raw,why:l.cnt===''?'no count found':'"'+l.cnt+'" is not a whole number of 0 or more'});return}
      const r=matchMed(l.name);
      if(r.none){bad.push({t:l.raw,why:'no medicine with that name'});return}
      if(r.many){bad.push({t:l.raw,why:'matches '+r.many.length+' medicines ('+r.many.slice(0,3).map(m=>m.name).join(', ')+'): please use the full name'});return}
      const m=r.m;if(c.vals[m.serial]!==undefined)replaced++;
      c.vals[m.serial]=n;if(c.sys[m.serial]===undefined)c.sys[m.serial]=m.qty;filled.push(m)});
    saveDraft();S._cntResumed=false;buildSticky();renderCount();
    const t=totals(),same=filled.filter(m=>!m.setup&&c.vals[m.serial]===m.qty).length,diff=filled.length-same;
    document.getElementById('stock-mov-cnt').innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:6px">${filled.length?'Counts filled in':'Nothing was filled in'}</h2>
      <div style="font-size:15px;line-height:1.6;margin-bottom:10px"><b>${filled.length}</b> of ${lines.length} lines filled: <b style="color:var(--greend)">${same} match the system</b>${diff?` · <b style="color:var(--amberd)">${diff} differ</b>`:''}${replaced?` · ${replaced} replaced an earlier count`:''}</div>
      ${bad.length?`<div class="alert al-r" style="margin-bottom:10px"><b>${bad.length} line${bad.length!==1?'s were':' was'} not filled</b> (fix and paste them again):<div id="cp-bad" style="margin-top:6px;font-size:13px">${bad.slice(0,12).map(b=>`<div style="padding:3px 0"><b>${esc(b.t.slice(0,40))}</b><br><span style="color:var(--textm)">${esc(b.why)}</span></div>`).join('')}${bad.length>12?`<div>…and ${bad.length-12} more</div>`:''}</div></div>`:''}
      ${filled.length?`<button class="btn bgrs bfl" id="cp-review" style="min-height:48px;font-weight:700" onclick="cntReview()">Review &amp; save (${t.counted})</button>`:''}
      <button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">${filled.length?'Back to counting':'Close'}</button>`};

  // ---- review, then ONE save ----
  const items=()=>Object.keys(S._cnt.vals).map(Number).map(s=>({m:med(s),v:S._cnt.vals[s]})).filter(x=>x.m);
  window.cntReview=function(){
    const it=items(),diffs=it.filter(x=>x.m.setup||x.v!==x.m.qty).sort((a,b)=>Math.abs((b.v-b.m.qty)||0)-Math.abs((a.v-a.m.qty)||0)),matches=it.length-diffs.length;
    const big=x=>!x.m.setup&&Math.abs(x.v-x.m.qty)>=Math.max(10,x.m.qty*0.5),chg=x=>S._cnt.sys[x.m.serial]!==undefined&&S._cnt.sys[x.m.serial]!==x.m.qty;
    document.getElementById('stock-mov').classList.add('on');
    document.getElementById('stock-mov-cnt').innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:4px">Review your count</h2>
      <div style="font-size:14px;margin-bottom:10px"><b>${it.length}</b> counted: <b style="color:var(--greend)">${matches} match</b>${diffs.length?` · <b style="color:var(--amberd)">${diffs.length} differ</b>`:''}</div>
      ${diffs.length?`<div class="sl" style="margin-bottom:4px">Will be corrected</div><div id="cnt-diffs" style="max-height:44vh;overflow-y:auto;border-top:1px solid var(--border)">${diffs.map(x=>{const d=x.m.setup?null:x.v-x.m.qty;return `<div style="padding:8px 0;border-bottom:1px solid var(--border)"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px">${esc(x.m.name)}</b><b style="color:${d>0?'var(--greend)':d<0?'var(--crim)':'var(--textm)'};white-space:nowrap">${x.m.setup?'set to '+x.v:x.m.qty+' → '+x.v+' ('+(d>0?'+':'')+d+')'}</b></div>${big(x)?'<div style="font-size:12px;color:var(--crim);font-weight:600">⚠ A big difference: please check this one again</div>':''}${chg(x)?`<div style="font-size:12px;color:var(--amberd);font-weight:600">⚠ The system stock changed while you were counting (it was ${S._cnt.sys[x.m.serial]}, now ${x.m.qty})</div>`:''}</div>`}).join('')}</div>`:'<div style="font-size:14px;color:var(--textm);margin-bottom:8px">Everything you counted matches the system.</div>'}
      ${matches?`<div style="font-size:13px;color:var(--texts);margin:10px 0">${matches} matching medicine${matches!==1?'s':''} will be recorded as <b>verified</b> today.</div>`:''}
      <div id="cnt-prog" style="font-size:13px;color:var(--textm);min-height:20px;margin-bottom:6px"></div>
      <button class="btn bgrs bfl" id="cnt-save" style="min-height:48px;font-weight:700" onclick="cntSave()">Save the count</button><button class="btn bo bfl" style="margin-top:8px" onclick="closeM('stock-mov')">Back to counting</button>`};
  window.cntSave=async function(){
    const it=items();if(!it.length)return;const prog=document.getElementById('cnt-prog');const say=t=>{if(prog)prog.textContent=t};
    const lines=it.map(x=>({serial:x.m.serial,qty:x.v}));let verified=0,corrected=0,unrecorded=0,queued=0;const failed=[],fixed=[];
    const apply=(l)=>{delete S._cnt.vals[l.serial];delete S._cnt.sys[l.serial]};
    for(let i=0;i<lines.length;i+=100){
      const chunk=lines.slice(i,i+100);say('Saving '+Math.min(i+chunk.length,lines.length)+' of '+lines.length+'…');
      const d=await stockAct('stock',{op:'countbatch',lines:JSON.stringify(chunk),note:'shelf count '+todayStr(),opId:'cnt'+uid()},'Shelf count');
      if(d&&d.success){stockApply(d.balances||[]);verified+=d.verified||0;corrected+=d.corrected||0;(d.balances||[]).forEach(b=>{if(b.counted==='corrected')fixed.push(b)});chunk.forEach(apply)}
      else if(d&&d.error&&/unknown|not supported|operation/i.test(d.error)){                        // the script is not v3.11 yet: save the differences one by one
        for(const l of chunk){const m=med(l.serial);say('Saving '+Math.min(i+chunk.indexOf(l)+1,lines.length)+' of '+lines.length+'… (older script)');
          if(l.qty===m.qty&&!m.setup){unrecorded++;apply(l);continue}
          const e=await stockAct('stock',{op:'edit',serial:l.serial,qty:l.qty,done:m.setup?'1':undefined,note:'shelf count'},'Shelf count');
          if(e&&e.success){stockApply([e.balance]);corrected++;fixed.push(e.balance);apply(l)}else if(e&&e.error)failed.push(l);else{queued++;apply(l)}}}
      else if(d&&d.error){chunk.forEach(l=>failed.push(l))}
      else{queued+=chunk.length;chunk.forEach(apply)}                                                // not sent: kept in "Not saved yet", it will go by itself
    }
    saveDraft();try{renderStock();renderBriefing();updateBadges()}catch(e){}
    document.getElementById('stock-mov-cnt').innerHTML=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:6px">${failed.length||queued?'Count partly saved':'✅ Count saved'}</h2>
      <div style="font-size:15px;line-height:1.6;margin-bottom:10px"><b>${corrected}</b> corrected · <b>${verified}</b> verified${unrecorded?` · ${unrecorded} matched (not recorded: update the script to v3.11)`:''}</div>
      ${fixed.length?`<div style="max-height:34vh;overflow-y:auto;border-top:1px solid var(--border);margin-bottom:10px">${fixed.slice(0,40).map(b=>`<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:14px"><span>${esc(b.name)}</span><b>${b.qty}</b></div>`).join('')}</div>`:''}
      ${queued?`<div class="alert al-b" style="margin-bottom:10px">${queued} could not be sent just now. They are kept in <b>Not saved yet</b> and will go by themselves when the connection returns. Do not count them again.</div>`:''}
      ${failed.length?`<div class="alert al-r" style="margin-bottom:10px">${failed.length} could not be saved. They are still in your count: tap "Review &amp; save" to try again.</div>`:''}
      <button class="btn bgrs bfl" style="min-height:48px;font-weight:700" onclick="cntDone()">Done</button>`;
  };
  window.cntDone=function(){closeM('stock-mov');if(!Object.keys(S._cnt.vals).length){S._cntResumed=false;try{goBack()}catch(e){}}else renderCount(true)};
})();
