// 25-VISIT.JS — the previous visit, everywhere it is needed: a "Last visit" panel (Add form, checkout, patient card), every visit shown in full on the patient card,
// and this visit's complaint / notes / medicines pre-filled at checkout so they can be edited and saved (the next visit then sees them).
(function(){
  const esc=window.escH||(s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])));
  const digits=s=>String(s==null?'':s).replace(/\D/g,'');
  const PRE='white-space:pre-wrap;word-break:break-word';
  // the complaint box is filled from the last visit, and is replaced only while it still holds that pre-filled text (never what has been typed)
  window.autoCC=function(text){const c=document.getElementById('a-cc');if(!c)return;if(!c.value.trim()||c.dataset.auto===c.value){c.value=text||'';c.dataset.auto=text||''}};
  window.addSex=function(btn){const was=btn.classList.contains('on');btn.parentElement.querySelectorAll('.to').forEach(b=>b.classList.remove('on'));if(!was)btn.classList.add('on')};
  // the person's most recent visit (a COMPLETED one if there is one); excludeId leaves out the visit being worked on
  window.lastVisitOfPerson=function(p,excludeId){
    if(!p)return null;const k=pNameKey(p),dg=digits(p.mobile);
    const vs=S.patients.filter(x=>x.type!=='Inquiry'&&x.id!==excludeId&&digits(x.mobile)===dg&&pNameKey(x)===k).sort((a,b)=>parseTs(b.ts)-parseTs(a.ts));
    return vs.find(v=>v.status==='Checked Out'||v.status==='Done')||vs[0]||null;
  };
  window.visitMedsHtml=function(v){
    const rows=(S.disp||[]).filter(d=>d.visitId===v.id),parts=[];
    if(rows.length)parts.push(rows.map(d=>esc(d.name)+' × <b>'+d.qty+'</b>').join('<br>'));
    return parts.join('')||'<span style="color:var(--texts)">—</span>';
  };
  const field=(label,html)=>`<div style="margin-top:7px"><div style="font-size:11px;font-weight:700;color:var(--texts);text-transform:uppercase;letter-spacing:.04em">${label}</div><div style="font-size:13px;line-height:1.45">${html}</div></div>`;
  const text=t=>String(t||'').trim()?`<div style="${PRE}">${esc(t)}</div>`:'<span style="color:var(--texts)">—</span>';
  const when=v=>{try{return parseTs(v.ts).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}catch(e){return ''}};
  const personVisits=v=>S.patients.filter(x=>x.type!=='Inquiry'&&digits(x.mobile)===digits(v.mobile)&&pNameKey(x)===pNameKey(v)).sort((a,b)=>parseTs(a.ts)-parseTs(b.ts));
  // follow-up as stored: a date, or (old records) a number of days, or "none": never print an invalid date
  const fuText=f=>{f=String(f==null?'':f).trim();if(!f||f==='none')return '';if(/^\d{4}-\d{2}-\d{2}/.test(f)){try{return fmtDateSh(f.slice(0,10))}catch(e){return ''}}if(/^\d+$/.test(f))return 'in '+f+' days (old record)';return ''};
  window.visitNo=function(v){const L=personVisits(v);return{n:L.findIndex(x=>x.id===v.id)+1,of:L.length}};
  window.visitBodyHtml=function(v){
    const vn=visitNo(v),older=vn.of-vn.n>=5;          // the 5 newest visits are open; older ones fold away (tap to open)
    const inner=field('Chief complaint',text(v.complaint))+field('Clinical notes',text(v.notes))+field('Medicines given',visitMedsHtml(v))+(String(v.doctorNote||'').trim()?field('Medicine notes',text(v.doctorNote)):'')
      +(fuText(v.followup)?field('Follow-up',esc(fuText(v.followup))):'')
      +`<div style="margin-top:8px"><button type="button" class="btn bo bxs" onclick="openEditM('${esc(v.id)}')">✎ Edit this visit</button></div>`;
    const tag=vn.n?`<div style="font-size:11px;font-weight:700;color:var(--blue);margin-top:4px">Visit ${vn.n} of ${vn.of}</div>`:'';
    return older?`${tag}<details style="margin-top:4px"><summary style="cursor:pointer;font-size:12px;color:var(--blue)">Show details</summary>${inner}</details>`:tag+inner;
  };
  // history inline (appointment screen etc.): the newest few visits, newest first
  window.trailHtml=function(p,max){
    const L=personVisits(p).reverse();if(!L.length)return '';const shown=L.slice(0,max||3);
    return `<div style="margin-top:14px"><div class="sl">History (${L.length} visit${L.length!==1?'s':''})</div><div style="background:#fff;border-radius:var(--rl);border:0.5px solid var(--border);padding:4px 12px 10px">`+shown.map(x=>`<div style="padding:8px 0;border-top:1px solid var(--border)"><div style="font-size:12px;color:var(--texts)">${esc(when(x))}${x.status?' · '+esc(x.status):''}${x.amount?' · '+esc(fmtRev(x.amount)):''}</div>${visitBodyHtml(x)}</div>`).join('')+(L.length>shown.length?`<div style="font-size:12px;color:var(--texts);padding-top:8px">+ ${L.length-shown.length} earlier visit${L.length-shown.length!==1?'s':''} — open the full patient history</div>`:'')+`</div></div>`;
  };
  window.lastVisitPanelHtml=function(v,big){
    const sa=[v.sex,v.age?v.age+' yrs':''].filter(Boolean).join(' · ');
    return `<div style="${big?'':'background:var(--greyl);border-radius:var(--r);padding:10px 12px;'}font-size:13px"><div style="font-size:12px;color:var(--texts);margin-bottom:2px"><b>Last visit</b> · ${esc(when(v))}${v.status?' · '+esc(v.status):''}${v.amount?' · '+esc(fmtRev(v.amount)):''}${sa?' · '+esc(sa):''}</div>`
      +field('Chief complaint',text(v.complaint))+field('Clinical notes',text(v.notes))+field('Medicines given',visitMedsHtml(v))+(String(v.doctorNote||'').trim()?field('Medicine notes',text(v.doctorNote)):'')+(big&&v.source?field('Source',esc(v.source)):'')+'</div>';
  };
  // checkout: show the last visit, and fill THIS visit's boxes from it (edit, then save)
  const _ou=window.openUpdateM;
  window.openUpdateM=function(pid){_ou.apply(this,arguments);try{vcInit(pid)}catch(e){console.error(e)}};
  function vcInit(pid){
    const p=S.patients.find(x=>x.id===pid);if(!p)return;const g=id=>document.getElementById(id);
    const fin=p.status==='Checked Out'||p.status==='Done',last=lastVisitOfPerson(p,p.id);
    g('um-cc').value=p.complaint||'';
    g('um-notes').value=p.notes||(fin?'':(last&&last.notes)||'');
    g('um-note').value=p.doctorNote||'';
    g('um-last').innerHTML=last?`<div style="margin-bottom:12px">${lastVisitPanelHtml(last)}</div>`:'';
    ['um-cc','um-notes','um-note'].forEach(i=>{const t=g(i);t.style.height='auto';t.style.height=Math.min(Math.max(t.scrollHeight,56),260)+'px'});
  }
  // a fresh Add form starts without the previous patient's sex and age
  const _saf=window.showAddForm;
  window.showAddForm=function(){const r=_saf.apply(this,arguments);try{document.querySelectorAll('#a-sex .to').forEach(b=>b.classList.remove('on'));const a=document.getElementById('a-age');if(a)a.value='';const c=document.getElementById('a-cc');if(c){c.style.height='';c.dataset.auto=''}}catch(e){}return r};
  // text boxes grow as you type
  document.addEventListener('input',e=>{const t=e.target;if(t&&t.tagName==='TEXTAREA'&&t.classList.contains('fi')){t.style.height='auto';t.style.height=Math.min(t.scrollHeight,260)+'px'}},true);
})();
