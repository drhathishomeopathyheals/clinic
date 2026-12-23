// 22-PICKER.JS — choosing medicines without typing whole names and without one endless drop-down:
// search (name, potency or short name) + type filters + "frequently given" + an A–Z list with a letter index. Stays open so several can be added.
(function(){
  const esc=window.escH||(s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])));
  const norm=window.__stockNorm||(s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim());
  let st=null;
  window.stockFrequent=function(n){                       // what the clinic gives most, learned from the Dispensing history (one count per visit)
    const c={},seen=new Set();
    (S.disp||[]).forEach(d=>{const k=d.serial+'|'+d.visitId;if(seen.has(k))return;seen.add(k);c[d.serial]=(c[d.serial]||0)+1});
    return Object.keys(c).map(s=>({m:S.stock.find(x=>x.serial===Number(s)),n:c[s]})).filter(x=>x.m&&!x.m.retired).sort((a,b)=>b.n-a.n||a.m.name.localeCompare(b.m.name)).slice(0,n||10);
  };
  window.stockMatch=function(m,q){const t=norm(q).split(' ').filter(Boolean);if(!t.length)return true;const hay=norm(m.name+' '+m.type+' '+(m.alias||''));return t.every(x=>hay.includes(x))};
  window.openMedPicker=function(o){
    closeMedPicker();st={o,q:'',type:'All',newName:''};
    const ov=document.createElement('div');ov.id='medpick';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
    ov.style.cssText='position:fixed;inset:0;z-index:9500;background:#fff;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top,0px)';
    ov.innerHTML=`<div style="padding:12px 14px;border-bottom:1px solid var(--border);display:flex;gap:10px;align-items:center"><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:16px">${esc(o.title||'Choose medicines')}</div><div id="mp-sub" style="font-size:12px;color:var(--texts)"></div></div><button class="btn bgrs" id="mp-done" onclick="closeMedPicker()">Done</button></div>
      <div style="padding:10px 14px 6px"><input id="mp-q" class="fi" type="search" autocomplete="off" autocorrect="off" autocapitalize="none" placeholder="Search by name, potency or short name…" oninput="mpSearch(this.value)"></div>
      <div id="mp-types" class="tg" style="padding:0 14px 8px;overflow-x:auto;flex-wrap:nowrap"></div>
      <div id="mp-freq" style="padding:0 14px 6px"></div>
      <div style="flex:1;position:relative;overflow:hidden;min-height:0"><div id="mp-list" style="position:absolute;inset:0;overflow-y:auto;padding:0 36px 24px 14px;-webkit-overflow-scrolling:touch"></div><div id="mp-idx" style="position:absolute;right:2px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;width:30px;text-align:center;font-size:11px;font-weight:700;color:var(--blue);line-height:1.55"></div></div>
      <div id="mp-new" style="border-top:1px solid var(--border);padding:8px 14px;display:none;padding-bottom:calc(8px + env(safe-area-inset-bottom,0px))"></div>`;
    document.body.appendChild(ov);mpRender();setTimeout(()=>{const q=document.getElementById('mp-q');if(q)q.focus()},60);
  };
  window.closeMedPicker=function(){const ov=document.getElementById('medpick');if(!ov)return;const o=st&&st.o;ov.remove();st=null;if(o&&o.onClose)o.onClose()};
  window.mpSearch=function(v){st.q=String(v||'');mpRender()};
  window.mpType=function(t){st.type=t;mpRender()};
  window.mpTap=function(serial){const o=st.o,n=(o.getQty(serial)||0)+1;o.setQty(serial,n);mpRender(true)};
  window.mpDec=function(serial){const o=st.o,n=Math.max(0,(o.getQty(serial)||0)-1);o.setQty(serial,n);mpRender(true)};
  window.mpIdx=function(L){const e=document.querySelector(`#mp-list [data-g="${L}"]`);if(e)e.scrollIntoView({block:'start'})};
  window.mpNew=function(){const n=(st.q||'').trim();if(!n)return;st.newName=n;const b=document.getElementById('mp-new');
    b.innerHTML=`<div style="font-size:13px;margin-bottom:6px">Type of <b>${esc(n)}</b>?</div><div class="tg">${['Dilution','Pills','Syrup','Other'].map(t=>`<button class="to" onclick="mpNewType('${t}')">${t}</button>`).join('')}</div>`};
  window.mpNewType=function(t){const o=st.o;if(o.onNew)o.onNew(st.newName,t);st.q='';const q=document.getElementById('mp-q');if(q)q.value='';mpRender(true)};
  function mpRender(keepScroll){
    if(!st)return;const o=st.o,list=document.getElementById('mp-list');if(!list)return;const keep=keepScroll?list.scrollTop:0;
    const act=S.stock.filter(m=>!m.retired);
    const types=['All',...['Dilution','Pills','Syrup','Other'].filter(t=>act.some(m=>m.type===t))];
    document.getElementById('mp-types').innerHTML=types.map(t=>`<button class="to${st.type===t?' on':''}" style="white-space:nowrap" onclick="mpType('${t}')">${t}</button>`).join('');
    const rows=act.filter(m=>(st.type==='All'||m.type===st.type)&&stockMatch(m,st.q)).sort((a,b)=>a.name.localeCompare(b.name));
    const sel=act.filter(m=>(o.getQty(m.serial)||0)>0).length;
    document.getElementById('mp-sub').textContent=`${act.length} medicines`+(sel?` · ${sel} selected`:'');
    const fq=(!st.q&&st.type==='All')?stockFrequent(10):[];
    document.getElementById('mp-freq').innerHTML=fq.length?`<div style="font-size:11px;font-weight:700;color:var(--texts);text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px">Frequently given</div><div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px">${fq.map(({m})=>{const c=o.getQty(m.serial)||0;return `<button class="to${c?' on':''}" style="white-space:nowrap" onclick="mpTap(${m.serial})">${esc(m.name)}${c?' ×'+c:''}</button>`}).join('')}</div>`:'';
    const groups={};rows.forEach(m=>{const L=(m.name[0]||'#').toUpperCase();const g=/[A-Z]/.test(L)?L:'#';(groups[g]=groups[g]||[]).push(m)});
    const keys=Object.keys(groups).sort();
    list.innerHTML=rows.length?keys.map(g=>`<div data-g="${g}" style="position:sticky;top:0;background:#fff;z-index:1;padding:6px 0 2px;font-size:12px;font-weight:800;color:var(--blue)">${g}</div>`+groups[g].map(m=>{const c=o.getQty(m.serial)||0;
      return `<div onclick="mpTap(${m.serial})" style="display:flex;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid var(--border);cursor:pointer"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px">${esc(m.name)}</div><div style="font-size:12px;color:var(--texts)">${esc(m.type)} · stock ${m.qty}${m.alias?' · '+esc(m.alias):''}</div></div>`
        +(c?`<div style="display:flex;gap:6px;align-items:center" onclick="event.stopPropagation()"><button class="btn bo" style="padding:2px 11px;min-height:34px" onclick="mpDec(${m.serial})" aria-label="less">−</button><b style="min-width:22px;text-align:center">${c}</b><button class="btn bo" style="padding:2px 11px;min-height:34px" onclick="mpTap(${m.serial})" aria-label="more">+</button></div>`:'<div style="color:#16a34a;font-size:24px;line-height:1">＋</div>')+'</div>'}).join('')).join('')
      :'<div style="padding:24px;text-align:center;color:var(--texts)">No medicine matches.</div>';
    document.getElementById('mp-idx').innerHTML=(st.q||keys.length<4)?'':keys.map(g=>`<div onclick="mpIdx('${g}')" style="cursor:pointer;padding:0 6px">${g}</div>`).join('');
    const nb=document.getElementById('mp-new'),q=(st.q||'').trim();
    if(o.allowNew&&q&&!S.stock.some(m=>norm(m.name)===norm(q))){nb.style.display='block';nb.innerHTML=`<button class="btn bo bfl" style="color:#6d28d9" onclick="mpNew()">➕ Add “${esc(q)}” as a NEW medicine</button>`}else{nb.style.display='none';nb.innerHTML=''}
    if(keepScroll)list.scrollTop=keep;
  }
})();
