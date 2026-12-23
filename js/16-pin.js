// 16-PIN.JS — asks for the clinic PIN when the script requires one. The PIN lives only in this device's storage; revoking = change APP_PIN in the script.
(function(){
  let ov=null,busy=false;
  function msg(t,bad){const m=document.getElementById('pin-msg');if(m){m.textContent=t||'';m.style.color=bad?'#C0192A':'#5F6B88'}}
  // who is signed in on this device (shown as a small lock chip; tap it to lock the device so the next person enters their own PIN)
  function chip(){
    let u=null;try{u=JSON.parse(_ls('zalak_user')||'null')}catch(e){}
    let el=document.getElementById('user-chip');
    if(!u||!_ls('zalak_pin')||window.__pinOpen){if(el)el.remove();return}
    if(!el){el=document.createElement('div');el.id='user-chip';el.title='Lock this device';
      el.onclick=()=>{if(confirm('Lock this device? The next person will need to enter their own PIN.'))window.lockApp()};document.body.appendChild(el)}
    const wide=window.innerWidth>=1000;
    el.style.cssText='position:fixed;'+(wide?'right:12px;bottom:12px':'left:10px;bottom:calc(74px + env(safe-area-inset-bottom,0px))')+';z-index:8500;background:#fff;border:1px solid #D3DAEA;border-radius:16px;padding:5px 11px;font:600 12px Arial,sans-serif;color:#3B4768;box-shadow:0 2px 8px rgba(0,0,0,.18);cursor:pointer';
    el.textContent='🔒 '+u.name;
  }
  window.userChip=chip;
  window.lockApp=function(){_ls('zalak_pin',null);_ls('zalak_user',null);chip();_needPin('auth')};
  window._needPin=function(reason){
    window.__pinOpen=true;chip();           // a locked device must not keep showing a name
    if(ov){if(reason==='locked')msg('Too many wrong attempts. Wait 10 minutes and try again.',true);else if(reason==='revoked')msg('This PIN is no longer accepted. Please sign in again.',true);return}
    ov=document.createElement('div');ov.id='pin-ov';
    ov.style.cssText='position:fixed;inset:0;z-index:10000;background:#fff;display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif;padding:24px';
    ov.innerHTML='<div style="width:100%;max-width:340px;text-align:center"><div style="font-size:42px">🔒</div><div style="font-size:20px;font-weight:700;margin:6px 0 4px">Dr. Hathi\'s Homeopathy Heals</div>'
      +'<div style="color:#5F6B88;margin-bottom:16px">Enter your PIN to continue</div>'
      +'<input id="pin-in" type="password" autocomplete="off" inputmode="text" placeholder="PIN" style="width:100%;box-sizing:border-box;font-size:18px;padding:12px;border:2px solid #D3DAEA;border-radius:10px;text-align:center">'
      +'<button id="pin-go" style="width:100%;margin-top:12px;background:#4259A8;color:#fff;border:0;border-radius:10px;padding:13px;font-size:16px;font-weight:700">Unlock</button>'
      +'<div id="pin-msg" style="min-height:20px;margin-top:10px;font-size:14px"></div></div>';
    document.body.appendChild(ov);
    const go=async()=>{
      if(busy)return;const v=document.getElementById('pin-in').value.trim();if(!v){msg('Enter the PIN',true);return}
      busy=true;document.getElementById('pin-go').disabled=true;msg('Checking…');
      _ls('zalak_pin',v);let d=null;try{d=await _fx(_u({action:'diag'}),15000,{pinTest:true})}catch(e){d=null}
      busy=false;document.getElementById('pin-go').disabled=false;
      if(d&&d.version){window.__pinOpen=false;ov.remove();ov=null;const nm=(d.user&&d.user.name)||'';if(d.user&&d.user.id&&d.user.id!=='open')_ls('zalak_user',JSON.stringify({id:d.user.id,name:nm}));chip();try{toast('✅ Unlocked'+(nm&&d.user.id!=='open'?' — '+nm:''))}catch(e){}try{loadAll()}catch(e){}return}
      _ls('zalak_pin',null);document.getElementById('pin-in').value='';
      if(d&&d.error==='locked')msg('Too many wrong attempts. Wait 10 minutes and try again.',true);
      else if(d&&d.error==='auth')msg('Wrong PIN. Try again.',true);
      else msg('Could not reach the server. Check the connection and try again.',true);
    };
    ov.querySelector('#pin-go').onclick=go;ov.querySelector('#pin-in').addEventListener('keydown',e=>{if(e.key==='Enter')go()});
    setTimeout(()=>{try{document.getElementById('pin-in').focus()}catch(e){}},150);
    if(reason==='locked')msg('Too many wrong attempts. Wait 10 minutes and try again.',true);
    else if(reason==='revoked')msg('This PIN is no longer accepted. Please sign in again.',true);
  };
  setTimeout(chip,0);window.addEventListener('resize',()=>{try{chip()}catch(e){}});
})();
