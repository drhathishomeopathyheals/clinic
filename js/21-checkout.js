// 21-CHECKOUT.JS — at checkout the doctor sees what the patient was given last time, edits what is given THIS time (from the medicine list),
// then a separate CONFIRMATION form shows the stock effect and asks about courier. Stock is deducted by the script, once, after the visit is saved.
(function(){
  const esc=window.escH||(s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])));
  const norm=window.__stockNorm||(s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim());
  const stateOf=m=>window.stockStateOf(m);
  S._co=null;S._coCtx=null;S._coConfirmed=false;
  const stockOf=l=>S.stock.find(m=>(l.serial&&m.serial===l.serial)||(!l.serial&&norm(m.name)===norm(l.name)))||null;
  const fmtDay=ts=>{try{const d=parseTs(ts);return d.toLocaleDateString('en-IN',{day:'numeric',month:'short'})}catch(e){return ''}};
  // ================= the medicines editor inside the checkout form =================
  const _ou=window.openUpdateM;
  window.openUpdateM=function(pid){_ou.apply(this,arguments);try{coInit(pid)}catch(e){console.error(e)}};
  function coInit(pid){
    const p=S.patients.find(x=>x.id===pid);const box=document.getElementById('um-meds');if(!box)return;
    S._co={pid,lines:[],last:null,newName:'',mode:'',flags:[]};S._coConfirmed=false;
    if(!p){box.innerHTML='';return}
    const finished=p.status==='Checked Out'||p.status==='Done';
    if(finished){                                              // a finished visit (only its payment is being recorded): medicines are not given twice
      const given=S.disp.filter(d=>d.visitId===p.id);
      box.innerHTML=given.length?'<div class="sl" style="margin-bottom:6px">Medicines given</div><div style="font-size:13px;margin-bottom:12px">'+given.map(d=>`• ${esc(d.name)} × <b>${d.qty}</b>`).join('<br>')+'</div>':'';
      S._co.locked=true;return}
    S._co.last=lastMedsFor(p);
    if(S.stockReady&&S._co.last&&S._co.last.lines){
      S._co.dropped=[];
      S._co.lines=S._co.last.lines.map(l=>{const m=stockOf(l);if(m&&m.retired){S._co.dropped.push(l.name);return null}return m?{serial:m.serial,name:m.name,type:m.type,qty:l.qty}:{serial:0,name:l.name,type:l.type||'Other',qty:l.qty,isNew:true}}).filter(Boolean)}
    coRender();
  }
  window.coRender=function(){
    const box=document.getElementById('um-meds');if(!box||!S._co||S._co.locked)return;
    const co=S._co;
    let h='<div class="sl" style="margin-bottom:6px">Medicines</div>';
    if(!S.stockReady){box.innerHTML=h+'<div style="font-size:12px;color:var(--texts);margin-bottom:12px">The stock list is not set up yet, so medicines cannot be recorded here. (Home → Stock → Create the stock tabs.)</div>';return}
    const last=co.last;
    h+=last?(last.lines?`<div style="background:var(--greyl);border-radius:var(--r);padding:9px 11px;font-size:12.5px;margin-bottom:10px"><b>Given last time</b> (${esc(fmtDay(last.ts))}): ${last.lines.map(l=>esc(l.name)+' × '+l.qty).join(', ')}</div>`
      :`<div style="background:var(--greyl);border-radius:var(--r);padding:9px 11px;font-size:12.5px;margin-bottom:10px"><b>Typed note</b> (${esc(fmtDay(last.ts))}): ${esc(last.legacy)}</div>`)
      :'<div style="font-size:12.5px;color:var(--texts);margin-bottom:8px">No earlier medicines on record for this patient.</div>';
    if(co.dropped&&co.dropped.length)h+=`<div style="font-size:12px;color:#92400e;background:#fffbeb;border-radius:var(--r);padding:7px 10px;margin-bottom:8px">Not pre-selected (no longer stocked): ${co.dropped.map(esc).join(', ')}</div>`;
    h+='<div style="font-size:12px;font-weight:700;color:var(--texts);text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px">Given this time</div>';
    if(!co.lines.length)h+='<div style="font-size:13px;color:var(--texts);padding:6px 0 8px">Nothing yet — add medicines below, or leave empty if none were given.</div>';
    co.lines.forEach((l,i)=>{const m=stockOf(l),before=m?m.qty:0,after=before-l.qty,min=m?m.min:0;
      const bad=l.isNew||!m?true:after<0,col=(l.isNew||!m)?'#7c3aed':after<0?'#dc2626':after<min?'#dc2626':after===min?'#ea580c':'var(--texts)';
      h+=`<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border)"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px">${esc(l.name)}${(l.isNew||!m)?' <span style="font-size:10px;background:#ede9fe;color:#6d28d9;border-radius:6px;padding:1px 6px">NEW</span>':''}</div>
        <div style="font-size:12px;color:${col}">${(l.isNew||!m)?'new medicine — not in the stock list yet':`stock ${before} → ${after}`}</div></div>
        <button class="btn bo" style="padding:4px 11px;min-height:34px" onclick="coQty(${i},-1)" aria-label="less">−</button>
        <input type="number" inputmode="numeric" min="1" value="${l.qty}" style="width:54px;text-align:center;font-size:16px;padding:6px 2px;border:1px solid var(--border);border-radius:8px" onchange="coQty(${i},0,this.value)">
        <button class="btn bo" style="padding:4px 11px;min-height:34px" onclick="coQty(${i},1)" aria-label="more">+</button>
        <button class="btn bsl" style="padding:4px 9px;min-height:34px" onclick="coRemove(${i})" aria-label="remove">✕</button></div>`});
    const fq=stockFrequent(8);
    if(fq.length)h+='<div style="font-size:11px;font-weight:700;color:var(--texts);text-transform:uppercase;letter-spacing:.04em;margin:10px 0 4px">Frequently given — tap to add</div><div style="display:flex;gap:6px;flex-wrap:wrap">'+fq.map(({m})=>{const l=co.lines.find(x=>x.serial===m.serial);return `<button class="to${l?' on':''}" style="white-space:nowrap" onclick="coAddMed(${m.serial})">${esc(m.name)}${l?' ×'+l.qty:''}</button>`}).join('')+'</div>';
    h+='<button class="btn bo bfl" style="margin-top:10px" onclick="coBrowse()">📋 Browse all medicines</button><input class="fi" id="co-search" type="search" autocomplete="off" autocorrect="off" autocapitalize="none" placeholder="…or type a few letters (name, potency or short name)" oninput="coSearch(this.value)" style="margin-top:8px"><div id="co-results"></div><div style="height:10px"></div>';
    box.innerHTML=h;
  };
  window.coQty=function(i,d,v){const l=S._co.lines[i];if(!l)return;let n=d?l.qty+d:Math.floor(Number(v));if(!isFinite(n)||n<1)n=1;if(n>10000)n=10000;l.qty=n;coRender()};
  window.coRemove=function(i){S._co.lines.splice(i,1);coRender()};
  window.coSearch=function(q){
    const out=document.getElementById('co-results');if(!out)return;S._co.newName=String(q||'').trim();
    const toks=norm(q).split(' ').filter(Boolean);if(!toks.length){out.innerHTML='';return}
    const hits=S.stock.filter(m=>!m.retired&&stockMatch(m,q)).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,8);
    const exact=S.stock.some(m=>norm(m.name)===norm(q));
    out.innerHTML=hits.map(m=>`<div class="pt-sr-row" onclick="coAddMed(${m.serial})"><div class="pt-sr-name">${esc(m.name)}</div><div class="pt-sr-det">${esc(m.type)} · stock ${m.qty}</div></div>`).join('')
      +(exact?'':`<div class="pt-sr-row" onclick="coNewMed()" style="color:#6d28d9"><div class="pt-sr-name">➕ Add “${esc(S._co.newName)}” as a NEW medicine</div><div class="pt-sr-det">not in the stock list — it will be added</div></div>`);
  };
  window.coBrowse=function(){
    openMedPicker({title:'Medicines given this time',allowNew:true,
      getQty:s=>(S._co.lines.find(l=>l.serial===s)||{qty:0}).qty,
      setQty:(s,n)=>{const co=S._co,i=co.lines.findIndex(l=>l.serial===s);if(n<=0){if(i>=0)co.lines.splice(i,1)}else if(i>=0)co.lines[i].qty=Math.min(10000,n);else{const m=S.stock.find(x=>x.serial===s);if(m)co.lines.push({serial:m.serial,name:m.name,type:m.type,qty:n})}},
      onNew:(name,type)=>{S._co.newName=name;coAddNew(type)},onClose:coRender});
  };
  window.coAddMed=function(serial){
    const m=S.stock.find(x=>x.serial===Number(serial));if(!m)return;
    const ex=S._co.lines.find(l=>l.serial===m.serial);if(ex)ex.qty+=1;else S._co.lines.push({serial:m.serial,name:m.name,type:m.type,qty:1});
    coRender();setTimeout(()=>{const s=document.getElementById('co-search');if(s)s.focus()},50);
  };
  window.coNewMed=function(){
    const out=document.getElementById('co-results');if(!out||!S._co.newName)return;
    out.innerHTML='<div style="padding:8px 0;font-size:13px">What type is <b>'+esc(S._co.newName)+'</b>?</div><div class="tg">'+['Dilution','Pills','Syrup','Other'].map(t=>`<button class="to" onclick="coAddNew('${t}')">${t}</button>`).join('')+'</div>';
  };
  window.coAddNew=function(type){
    const name=S._co.newName.replace(/\s+/g,' ').trim();if(!name)return;
    const m=S.stock.find(x=>norm(x.name)===norm(name));if(m){coAddMed(m.serial);return}
    const ex=S._co.lines.find(l=>!l.serial&&norm(l.name)===norm(name));if(ex)ex.qty+=1;else S._co.lines.push({serial:0,name,type,qty:1,isNew:true});
    coRender();
  };
  // ================= the confirmation form (a separate screen, not a pop-up message) =================
  window.coOpenConfirm=function(c){
    const co=S._co&&S._co.pid===c.p.id?S._co:{lines:[]};const lines=(co.lines||[]).filter(l=>l.qty>0);S._coCtx=c;co.mode='';co.flags=[];
    const row=l=>{const m=stockOf(l),isNew=l.isNew||!m,before=m?m.qty:0,after=before-l.qty,min=m?m.min:0;
      let flag='';
      if(isNew)flag='<span style="color:#6d28d9">✨ New medicine — added to stock; its count needs setting</span>';
      else if(after<0)flag=`<span style="color:#dc2626">🔴 No stock — will go to ${after}</span>`;
      else if(after<min)flag=`<span style="color:#dc2626">🔴 Below minimum (${min})</span>`;
      else if(after===min)flag=`<span style="color:#ea580c">🟠 At minimum (${min}) — reorder</span>`;
      else if(after===min+1)flag='<span style="color:#d97706">🟡 Approaching minimum</span>';
      return `<tr><td style="padding:6px 4px;border-bottom:1px solid var(--border)"><b>${esc(l.name)}</b><div style="font-size:12px">${flag}</div></td><td style="text-align:center;padding:6px 4px;border-bottom:1px solid var(--border)">${l.qty}</td>
        <td style="text-align:right;padding:6px 4px;border-bottom:1px solid var(--border);white-space:nowrap">${isNew?'—':before+' → <b>'+after+'</b>'}</td></tr>`};
    const pay=c.payMode==='notneeded'?'No payment':`₹${parseInt(c.amt).toLocaleString('en-IN')} collected`;
    const fu=c.fuMode==='none'?'Not needed':(c.fu?fmtDateSh(c.fu)+' (reminder call the day before)':'—');
    const addr=lastCourierAddr(c.p);
    let h=`<h2 style="font-size:var(--fs-lg);font-weight:700;margin-bottom:2px">Confirm checkout</h2><div style="font-size:13px;color:var(--texts);margin-bottom:12px">${esc((c.p.first+' '+(c.p.last||'')).trim())}${c.p.mobile?' · '+esc(c.p.mobile):''}</div>`;
    h+=lines.length?`<div class="sl" style="margin-bottom:4px">Medicines given</div><table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:12px"><tr style="color:var(--texts);font-size:11px;text-transform:uppercase"><th style="text-align:left;padding:2px 4px">Medicine</th><th>Qty</th><th style="text-align:right;padding:2px 4px">Stock</th></tr>${lines.map(row).join('')}</table>`
      :'<div style="background:var(--greyl);border-radius:var(--r);padding:10px;font-size:13px;margin-bottom:12px">No medicines given this visit.</div>';
    h+=`<div style="font-size:13px;margin-bottom:6px"><b>Payment:</b> ${esc(pay)}</div><div style="font-size:13px;margin-bottom:14px"><b>Follow-up:</b> ${esc(fu)}</div>`;
    if(lines.length){
      h+=`<div class="sl" style="margin-bottom:6px">Will the medicines be couriered? <span style="color:#dc2626">*</span></div>
        <div class="tg" id="cf-mode" style="margin-bottom:8px"><button class="to" data-v="No" onclick="coMode('No')">No</button><button class="to" data-v="Fully" onclick="coMode('Fully')">Yes — fully</button><button class="to" data-v="Partially" onclick="coMode('Partially')">Yes — partially</button></div>
        <div id="cf-partial" style="display:none;margin-bottom:8px;font-size:13px"><div style="color:var(--texts);margin-bottom:4px">Tick the medicines to courier:</div>${lines.map((l,i)=>`<label style="display:flex;gap:8px;align-items:center;padding:4px 0"><input type="checkbox" class="cf-flag" data-i="${i}" onchange="coFlag()"> ${esc(l.name)} × ${l.qty}</label>`).join('')}</div>
        <div id="cf-addr-wrap" style="display:none;margin-bottom:10px"><label class="fl">Delivery address <span style="color:#dc2626">*</span></label><textarea class="fi" id="cf-addr" rows="3" placeholder="Full delivery address" style="min-height:70px">${addr?esc(addr.addr):''}</textarea>${addr?`<div style="font-size:11px;color:var(--texts)">from the last courier (${esc(fmtDay(addr.ts))}) — change it if needed</div>`:''}</div>`}
    h+=`<div id="cf-err" class="alert al-r" style="display:none;margin-bottom:8px"></div>
      <button class="btn bgrs bfl" style="font-size:var(--fs-base);padding:14px;margin-bottom:8px" onclick="coConfirmGo()">Proceed and Close</button>
      <button class="btn bo bfl" onclick="coBackToEdit()">Edit</button>`;
    document.getElementById('conf-mov-cnt').innerHTML=h;document.getElementById('conf-mov').classList.add('on');
    setTimeout(()=>{const sc=document.querySelector('#conf-mov .mcnt');if(sc)sc.scrollTop=0},30);
  };
  window.coMode=function(m){
    S._co.mode=m;document.querySelectorAll('#cf-mode .to').forEach(b=>b.classList.toggle('on',b.dataset.v===m));
    const part=document.getElementById('cf-partial'),aw=document.getElementById('cf-addr-wrap');
    if(part)part.style.display=m==='Partially'?'block':'none';if(aw)aw.style.display=m==='No'?'none':'block';
    const er=document.getElementById('cf-err');if(er)er.style.display='none';
  };
  window.coFlag=function(){S._co.flags=[...document.querySelectorAll('.cf-flag')].filter(x=>x.checked).map(x=>Number(x.dataset.i))};
  window.coBackToEdit=function(){S._coConfirmed=false;closeM('conf-mov')};
  window.coConfirmGo=function(){
    const co=S._co,c=S._coCtx;if(!co||!c)return;const lines=co.lines.filter(l=>l.qty>0),er=document.getElementById('cf-err');
    const fail=t=>{if(er){er.textContent='⚠️ '+t;er.style.display='block'}};
    let final={mode:'No',flags:[],addr:''};
    if(lines.length){
      if(!co.mode)return fail('Please answer: will the medicines be couriered?');
      final.mode=co.mode;
      if(co.mode==='Partially'){coFlag();if(!co.flags.length)return fail('Tick at least one medicine to courier (or choose No).');final.flags=co.flags.slice()}
      if(co.mode!=='No'){const a=(document.getElementById('cf-addr')?.value||'').trim();if(!a)return fail('Enter the delivery address for the courier.');final.addr=a}
    }
    co.final=final;closeM('conf-mov');S._coConfirmed=true;saveUpdate();
  };
  // ================= after the visit is saved: deduct the stock (once, by the script) =================
  window.coDispense=async function(p,lines,final){
    const flags=final.flags||[];
    const payload=lines.map((l,i)=>({serial:l.serial||0,name:l.name,type:l.type||'Other',qty:l.qty,courier:final.mode==='Fully'||(final.mode==='Partially'&&flags.indexOf(i)>=0)}));
    const mob=String(p.mobile||'').replace(/\D/g,'');
    const d=await stockAct('dispense',{visitId:p.id,first:p.first,last:p.last||'',mobile:mob,lines:JSON.stringify(payload),courier:final.mode,address:final.addr||''},'Medicines for '+p.first);
    const addDisp=(b,cour)=>S.disp.push({visitId:p.id,ts:nowTs(),first:p.first,last:p.last||'',mobile:mob,serial:b.serial||0,name:b.name,type:b.type||'Other',qty:b.given!==undefined?b.given:b.qty,before:b.before,after:b.after,courier:!!cour,cstatus:cour?'Pending':'',cdone:'',addr:cour?(final.addr||''):'',user:''});
    if(d&&d.success){
      if(!d.dup){stockApply(d.balances);d.balances.forEach(b=>addDisp(b,b.courier));if(d.balances.some(b=>b.courier)){try{syncPatientRow(p)}catch(e){}}}   // the Patients row counts this courier now
      renderAll();try{renderBriefing()}catch(e){}updateBadges();
      const warn=d.balances.filter(b=>{const s=stateOf({qty:b.qty,min:b.min||0});return s==='at'||s==='below'||s==='negative'||b.created});
      toast('📦 Stock updated for '+d.balances.length+' medicine'+(d.balances.length>1?'s':''),3000);
      if(warn.length)setTimeout(()=>toast('⚠️ '+warn.map(b=>b.name+': '+(b.created?'new — set its stock':b.qty+' left')).join(' · '),5200),3100);
      return d;
    }
    if(d&&d.error){toast('⚠️ Medicines were NOT deducted from stock: '+d.error,5200);return d}
    // not reachable: kept in the "Not saved yet" list (the script ignores a repeat); show the effect meanwhile
    lines.forEach((l,i)=>{const m=stockOf(l);if(m){m.qty-=l.qty}addDisp({serial:m?m.serial:0,name:l.name,type:l.type,qty:l.qty,before:m?m.qty+l.qty:0,after:m?m.qty:-l.qty},final.mode==='Fully'||(final.mode==='Partially'&&flags.indexOf(i)>=0))});
    renderAll();try{renderBriefing()}catch(e){}updateBadges();
    return null;
  };
  // ================= the Add form: Source auto-fills, and the last medicines are shown (read-only) =================
  const _faf=window.fillAddPatient;
  window.fillAddPatient=function(mobile,pid){const r=_faf.apply(this,arguments);try{addAfterFill(mobile,pid)}catch(e){console.error(e)}return r};
  function addAfterFill(mobile,pid){
    const base=pid?S.patients.find(x=>x.id===pid):null;
    const p=base||S.patients.filter(x=>x.mobile===mobile).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts))[0];if(!p)return;
    const mine=S.patients.filter(x=>samePerson(x,p)).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts));
    const src=(mine.find(v=>v.source)||{}).source||'';
    const sel=document.getElementById('a-src-sel');
    if(sel&&src){if(![...sel.options].some(o=>o.value===src)){const o=document.createElement('option');o.value=src;o.textContent=src;sel.appendChild(o)}sel.value=src;S.addSrc=src}
    showLastMeds(p);
    // the Source (Instagram, WhatsApp…) is asked ONCE, for a new patient; a patient whose source is on record is not asked again
    const _hs=document.getElementById('ag-source');if(_hs){const dg=String(p.mobile||'').replace(/\D/g,'');const known=S.patients.some(x=>String(x.mobile||'').replace(/\D/g,'')===dg&&pNameKey(x)===pNameKey(p)&&String(x.source||'').trim());_hs.style.display=known?'none':'block'}
    // the last visit's complaint, sex and age are filled in (editable)
    const lv=lastVisitOfPerson(p);
    if(lv){const cc=document.getElementById('a-cc');if(cc&&lv.complaint)autoCC(lv.complaint);
      document.querySelectorAll('#a-sex .to').forEach(b=>b.classList.toggle('on',b.dataset.v===(lv.sex||'')));
      const ag=document.getElementById('a-age');if(ag&&!ag.value)ag.value=lv.age||'';
      document.querySelectorAll('#ag-cc textarea,#a-cc').forEach(t=>{t.style.height='auto';t.style.height=Math.min(t.scrollHeight,260)+'px'})}
  }
  function showLastMeds(p){
    const g=document.getElementById('ag-lastmeds'),box=document.getElementById('a-lastmeds');if(!g||!box)return;
    const v=lastVisitOfPerson(p);if(!v||S.addType==='inquiry'){box.innerHTML='';g.style.display='none';return}
    box.innerHTML=lastVisitPanelHtml(v);g.style.display='block';
  }
  const _saf=window.showAddForm;
  window.showAddForm=function(){const r=_saf.apply(this,arguments);try{const g=document.getElementById('ag-lastmeds'),bx=document.getElementById('a-lastmeds');if(g)g.style.display='none';if(bx)bx.innerHTML=''}catch(e){}return r};
})();
