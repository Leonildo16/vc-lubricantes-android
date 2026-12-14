(function ui(){
  'use strict';
  const D=window.VC,$=id=>document.getElementById(id);
  const h=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const paths={
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.6 1.6m10.8 10.8L19 19M5 19l1.6-1.6M17.4 6.6 19 5"/>',moon:'<path d="M20.5 13a8.5 8.5 0 0 1-10-10.5A9.3 9.3 0 1 0 20.5 13Z"/>',menu:'<path d="M3 5h18M3 12h18M3 19h18"/>',
    tool:'<path d="M14 6a5 5 0 0 0-6 6L2.8 17a2.5 2.5 0 0 0 3.6 3.5l5.1-5.2A5.5 5.5 0 0 0 19 8l-3 3-3-3 3-3"/>',list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1"/>',home:'<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3Z"/>',wallet:'<path d="M3 7h17v13H3zM3 7V5l13-2v4m4 4h-5v5h5"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',plus:'<path d="M12 4v16M4 12h16"/>',check:'<path d="m4 12 5 5L20 6"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',upload:'<path d="M12 16V4m-4 4 4-4 4 4M4 16v5h16v-5"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="5" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8 11 7-4m-7 6 7 4"/>',archive:'<path d="M3 4h18v5H3zm2 5v11h14V9m-9 4h4"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>'
  };
  function icons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML='<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">'+(paths[el.dataset.icon]||'')+'</svg>';});}
  const option=(value,label,selected='')=>`<option value="${h(value)}"${String(value)===String(selected)?' selected':''}>${h(label)}</option>`;
  const action=(name,label,id='',extra='')=>`<button type="button" data-action="${h(name)}" data-id="${h(id)}" class="${h(extra)}">${h(label)}</button>`;
  const empty=(msg,btn='')=>`<div class="empty"><p>${h(msg)}</p>${btn}</div>`;
  let db=null,state=D.stateEmpty(),ready=false,view='home',lastFocus=null,toastTime,statCache=null,dayCache='';
  let channel=null;
  const localKey='vcTallerSnapshot_v2',renders={},actions={};
  function initial(){
    const fallback=localStorage.getItem(localKey);if(fallback)return D.validateState(JSON.parse(fallback));
    const seed=D.stateEmpty(),old=JSON.parse(localStorage.getItem('oilMaintenanceHistory_v1')||'[]');
    if(!Array.isArray(old))throw Error('El historial local no tiene un formato reconocido.');
    seed.visits=old.map(r=>D.validateVisit(D.legacy(r)));return seed;
  }
  function storeChange(update){
    if(!db){const s=initial();update(s);localStorage.setItem(localKey,JSON.stringify(s));return Promise.resolve(s);}
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('datos','readwrite'),store=tx.objectStore('datos'),req=store.get('actual');
      let s,fault;
      req.onsuccess=()=>{try{s=req.result||initial();update(s);store.put(s,'actual');}catch(e){fault=e;tx.abort();}};
      tx.onabort=()=>reject(fault||Error('No se pudo guardar. Comprueba el espacio disponible.'));
      tx.onerror=()=>{};tx.oncomplete=()=>resolve(s);
    });
  }
  async function openStore(){
    if(window.indexedDB){
      try{db=await new Promise((resolve,reject)=>{const r=indexedDB.open('vc-taller',1);r.onupgradeneeded=()=>r.result.createObjectStore('datos');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
      catch(e){db=null;}
    }
    if(db){
      const saved=await readSaved();
      state=saved?D.validateState(saved):await storeChange(()=>{});
      db.onversionchange=()=>db.close();
    } else state=initial();
    ready=true;
    if('BroadcastChannel' in window){channel=new BroadcastChannel('vc-taller-cambios');channel.onmessage=reload;}
    window.addEventListener('storage',e=>{if(e.key===localKey)reload();});
  }
  function readSaved(){return new Promise((resolve,reject)=>{const r=db.transaction('datos').objectStore('datos').get('actual');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
  async function reload(){try{const fresh=db?await readSaved():initial();if(fresh){state=fresh;statCache=null;if(view!=='entry'&&view!=='cardView')refresh();}}catch(e){notice(e.message);}}
  async function commit(update){
    if(!ready)throw Error('No se pudo abrir el almacenamiento del taller.');
    state=await storeChange(update);statCache=null;if(channel)channel.postMessage('actualizado');
  }
  function stats(){const day=D.today();if(!statCache||dayCache!==day){statCache=D.analyses(state.visits,day);dayCache=day;}return statCache;}
  function notice(msg){const t=$('feedback');t.textContent=msg;t.hidden=false;clearTimeout(toastTime);toastTime=setTimeout(()=>t.hidden=true,5500);}
  function closeMenu(){if(!$('shade').hidden){$('shade').hidden=true;$('menuBtn').setAttribute('aria-expanded','false');$('menuBtn').focus();}}
  function closeDialog(){if(!$('overlay').hidden){$('overlay').hidden=true;$('dialogBody').replaceChildren();if(lastFocus&&lastFocus.isConnected)lastFocus.focus();}}
  function dialog(title,body){
    closeMenu();lastFocus=document.activeElement;$('dialogTitle').textContent=title;$('dialogBody').innerHTML=body;$('overlay').hidden=false;$('dialogClose').focus();
  }
  function confirmBox(title,message,label,cb){
    dialog(title,`<p>${h(message)}</p><div class="button-row"><button data-action="cancel">Cancelar</button><button id="dialogApply" class="primary">${h(label)}</button></div>`);
    $('dialogApply').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await cb();closeDialog();}catch(err){notice(err.message);b.disabled=false;}};
  }
  function go(name){
    if(!ready||!$(name))return;closeMenu();closeDialog();
    if(name==='entry'&&A.ensureEntry)A.ensureEntry();
    view=name;
    document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==name);
    document.querySelectorAll('.bottom [data-go]').forEach(b=>{b.classList.toggle('active',b.dataset.go===name||(name==='cardView'&&b.dataset.go==='history'));if(b.classList.contains('active'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    refresh();window.scrollTo(0,0);
  }
  function refresh(){if(renders[view])renders[view]();}
  function setTheme(mode,save){
    document.documentElement.dataset.theme=mode;
    $('dayMode').setAttribute('aria-pressed',String(mode==='light'));$('nightMode').setAttribute('aria-pressed',String(mode==='dark'));
    document.querySelector('meta[name=theme-color]').content=mode==='light'?'#fffefa':'#081219';
    if(save){try{localStorage.setItem('vcTheme',mode);}catch(e){notice('La preferencia de tema no pudo guardarse.');}}
    if(window.AndroidBridge)AndroidBridge.setTheme(mode==='light');
  }
  function setup(){
    icons();let saved;try{saved=localStorage.getItem('vcTheme');}catch(e){}
    setTheme(['light','dark'].includes(saved)?saved:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),false);
    $('dayMode').onclick=()=>setTheme('light',true);$('nightMode').onclick=()=>setTheme('dark',true);
    $('menuBtn').onclick=()=>{$('shade').hidden=false;$('menuBtn').setAttribute('aria-expanded','true');$('menuClose').focus();};
    $('menuClose').onclick=closeMenu;$('dialogClose').onclick=closeDialog;
    $('shade').onclick=e=>{if(e.target===$('shade'))closeMenu();};$('overlay').onclick=e=>{if(e.target===$('overlay'))closeDialog();};
    actions.cancel=closeDialog;
    document.addEventListener('keydown',e=>{
      const modal=!$('overlay').hidden?$('overlay'):!$('shade').hidden?$('shade'):null;if(!modal)return;
      if(e.key==='Escape'){closeDialog();closeMenu();}
      if(e.key==='Tab'){
        const items=Array.from(modal.querySelectorAll('button,input,select,textarea,a[href]')).filter(el=>!el.disabled&&el.offsetParent);
        if(!items.length)return;const first=items[0],last=items[items.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
      }
    });
    document.addEventListener('click',async e=>{
      const el=e.target.closest('[data-action],[data-go]');if(!el||el.disabled)return;
      if(!ready){notice('Espera a que termine de abrirse el historial.');return;}
      if(el.dataset.go){go(el.dataset.go);return;}
      const fn=actions[el.dataset.action];if(!fn)return;
      if(el.closest('#menu'))closeMenu();
      try{await fn(el.dataset.id||'',el);}catch(err){if(err.name!=='AbortError')notice(err.message||'No se pudo completar la operación.');}
    });
  }
  const A={$,h,option,action,empty,icons,notice,go,refresh,dialog,closeDialog,confirmBox,commit,stats,openStore,setup,renders,actions,get state(){return state;},get view(){return view;},get ready(){return ready;}};
  window.VCUI=A;
})();

