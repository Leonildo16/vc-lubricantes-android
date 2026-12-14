(function app(){
  'use strict';
  const D=VC,A=VCUI,M=VCManage,{$,h,action,empty,notice}=A;
  let pageSize=40,cardBlob=null,cardUrl='',cardId='',generation=0,importMode='',queuedPlate='',loading=false;
  const byDate=(a,b)=>b.date.localeCompare(a.date)||b.km-a.km;
  const badge=k=>`<span class="badge ${h(k)}">${h(D.statusLabels[k])}</span>`;
  function typed(){return A.state.visits.map(v=>({v,items:A.stats().get(v.id)}));}
  function priority(a,b){
    const x=a.status||a.items[0],y=b.status||b.items[0];
    return D.levels.indexOf(x.key)-D.levels.indexOf(y.key)||(x.remaining??Infinity)-(y.remaining??Infinity)||byDate(a.v,b.v);
  }
  function lineSummary(v){return v.services.map(s=>D.kinds[s.kind]).join(' + ');}
  function heading(v){return v.plate||'Sin placa';}
  function brief(v,tag){
    return `<div class="list-row"><div><strong class="plate">${h(heading(v))}</strong> ${tag||''}<span class="muted-line">${h(v.name||lineSummary(v))} · ${D.dayText(v.date)}</span></div>${action('details','Ver',v.id)}</div>`;
  }
  function dashboard(){
    const now=D.today(),daily=A.state.visits.filter(v=>v.date===now);
    const overdue=typed().filter(x=>['overdue','urgent'].includes(x.items[0].key)).sort(priority);
    const prioritized=typed().filter(x=>['overdue','urgent','soon'].includes(x.items[0].key)).sort(priority);
    $('todayLabel').textContent=new Date(now+'T12:00:00').toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long'});
    $('jobsToday').textContent=D.sum(daily,v=>v.services.length);$('salesToday').textContent=D.money(D.sum(daily,D.amount));
    $('dueToday').textContent=new Set(overdue.map(x=>x.v.plate||x.v.id)).size;
    $('agenda').innerHTML=prioritized.slice(0,5).map(x=>brief(x.v,badge(x.items[0].key))).join('')||empty('No hay vehículos próximos a su cambio.');
    $('recent').innerHTML=A.state.visits.length?A.state.visits.slice().sort(byDate).slice(0,5).map(v=>brief(v,'')).join(''):empty('Todavía no hay visitas registradas.',action('importExcel','Importar historial de Excel'));
    const last=A.state.settings.lastBackup;
    $('backupNudge').innerHTML=A.state.visits.length&&(!last||D.dayNum(now)-D.dayNum(last)>=7)?`<div class="inline-note notice"><span>${last?'Último respaldo el '+D.dayText(last)+'.':'Tu historial ya está listo para su primer respaldo.'}</span>${action('backup','Guardar respaldo')}</div>`:'';
    let low='';
    if(A.state.settings.stockEnabled){const products=D.catalog(A.state);for(const [id,c] of Object.entries(A.state.stock)){const p=products.find(x=>x.id===id),balance=c.base-D.consumed(A.state.visits,id);if(p&&balance<=c.min)low+=`<div class="list-row"><strong>${h(D.productLabel(p))} ${h(p.grade)}</strong><span class="badge urgent">${h(Number(balance.toFixed(3)))} unidades</span></div>`;}}
    $('stockNudge').innerHTML=low?`<section class="panel notice"><h2>Stock bajo</h2>${low}</section>`:'';
  }
  function history(){
    const query=D.norm($('query').value).replace(/[\s-]/g,''),filter=$('stateFilter').value;
    const filtered=[];
    for(const x of typed()){
      if(query&&!D.norm([x.v.plate,x.v.name,x.v.phone].join(' ')).replace(/[\s-]/g,'').includes(query))continue;
      const status=!filter?x.items[0]:x.items.find(s=>filter==='attention'?['urgent','overdue'].includes(s.key):s.key===filter);
      if(status)filtered.push({...x,status});
    }
    filtered.sort($('ordering').value==='priority'?priority:(a,b)=>byDate(a.v,b.v));
    $('historyCount').textContent=filtered.length+' visita'+(filtered.length===1?'':'s');
    $('historyList').innerHTML=filtered.slice(0,pageSize).map(({v,status:s})=>`<article class="record"><div class="section-head"><div><strong class="plate">${h(heading(v))}</strong><span class="muted-line">${D.dayText(v.date)} · ${h(v.name||'Cliente sin indicar')}</span></div>${badge(s.key)}</div>
      <p>${h(lineSummary(v))} · ${D.km(v.km)} km${D.amount(v)?' · '+D.money(D.amount(v)):''}</p>
      <div class="actions">${action('details','Ver ficha',v.id)}${action('edit','Editar',v.id)}${M.contact(v,'reminder',s.s)||action('edit','Agregar teléfono',v.id)}</div></article>`).join('')||empty(query||filter?'No hay coincidencias con esa búsqueda.':'Todavía no hay visitas registradas.',A.state.visits.length?'':action('importExcel','Importar Excel'));
    $('moreHistory').hidden=filtered.length<=pageSize;
  }
  function details(id){
    const v=A.state.visits.find(x=>x.id===id);if(!v)return;
    const st=A.stats().get(id),cfg=A.state.settings;
    const serviceRows=st.map(x=>{
      const s=x.s;
      const forecast=s.interval?`Próximo a ${D.km(v.km+s.interval)} km${x.key!=='past'?' · '+(x.remaining<0?D.km(-x.remaining)+' km excedidos':D.km(x.remaining)+' km restantes')+' (estimación)':''}`:'';
      return `<div class="list-row"><div><strong>${h(D.kinds[s.kind])}</strong><span class="muted-line">${h([D.productLabel(s),s.grade,s.qty].filter(Boolean).join(' · '))}</span>${forecast?`<span class="muted-line">${h(forecast)}</span>`:''}${s.dueDate?`<span class="muted-line">Fecha programada ${D.dayText(s.dueDate)}</span>`:''}${s.filters.length?`<span class="muted-line">Filtros · ${h(s.filters.join(', '))}</span>`:''}</div>${badge(x.key)}</div>`;
    }).join('');
    const info=[v.make,v.model,v.year,v.engine,v.fuel].filter(Boolean).join(' · '),inspection=Object.entries(v.inspection).map(([k,val])=>k+' · '+val).join(' / ');
    A.dialog(heading(v),`<p>${h([v.name,v.phone].filter(Boolean).join(' · '))}</p><p class="muted">${h(info)}${info?' · ':''}${D.dayText(v.date)} · ${D.km(v.km)} km</p>${serviceRows}
    <p class="help">${D.km(Math.round(st[0].rate))} km/día ${st[0].measured?'según visitas registradas.':'como referencia inicial.'}</p>
    ${v.employee?`<p>Atendido por ${h(v.employee)}</p>`:''}${inspection?`<p>Inspección · ${h(inspection)}</p>`:''}${v.notes?`<p>Observaciones · ${h(v.notes)}</p>`:''}
    ${v.coverage||v.warrantyDate?`<p>Garantía · ${h(v.coverage)} ${v.warrantyDate?D.dayText(v.warrantyDate):''}</p>`:''}
    <p>Total ${D.money(D.amount(v))} · Pendiente ${D.money(D.due(v))}</p>${cfg.rewardEvery?`<p class="help">${h(M.loyalty(v))}</p>`:''}
    <div class="button-row">${action('card','Ver tarjeta',v.id,'primary')}${action('edit','Editar',v.id)}${M.contact(v,'reminder',st[0].s)}${M.contact(v,'call')}${M.contact(v,'survey')}${action('delete','Eliminar visita',v.id,'danger')}</div>`);
  }
  async function openCard(id){
    const v=A.state.visits.find(x=>x.id===id);if(!v)return;
    const token=++generation;cardBlob=null;cardId=id;A.go('cardView');
    $('printArea').replaceChildren();$('cardOutput').innerHTML=empty('Preparando tarjeta…');
    for(const key of ['shareCard','printCard','saveCard'])$(key).disabled=true;
    const map=M.shopMap(A.state.settings);
    $('cardContact').innerHTML=`<div class="button-row">${M.contact(v,'call')}${M.contact(v,'survey')}${map?M.link(map,'Mapa del taller'):''}</div>`;
    try{
      const blob=await VCCard.make(v,A.state.settings);if(token!==generation)return;
      if(cardUrl)URL.revokeObjectURL(cardUrl);cardUrl=URL.createObjectURL(blob);cardBlob=blob;
      const image=new Image();image.src=cardUrl;image.alt='Tarjeta de servicio de '+heading(v);image.className='card-img';
      $('cardOutput').replaceChildren(image);$('printArea').replaceChildren(image.cloneNode());
      for(const key of ['shareCard','printCard','saveCard'])$(key).disabled=false;
    }catch(error){if(token===generation)$('cardOutput').innerHTML=empty('La visita está guardada. No se pudo preparar la imagen.',action('card','Volver a crear tarjeta',id));}
  }
  function fileName(v){return 'VC_'+(v.plate||'vehiculo').replace(/[^a-zA-Z0-9-]/g,'_')+'_'+v.date+'_'+v.id.replace(/\W/g,'').slice(-8)+'.png';}
  async function deliver(share){
    const v=A.state.visits.find(x=>x.id===cardId);if(!v||!cardBlob)return;
    const button=$(share?'shareCard':'saveCard');button.disabled=true;
    try{notice(await VCCard.save(cardBlob,fileName(v),share?`${A.state.settings.workshop} · ${heading(v)} · ${D.dayText(v.date)} · ${lineSummary(v)}`:undefined));}
    catch(e){if(e.name!=='AbortError')notice(e.message);}finally{button.disabled=false;}
  }
  function deleteVisit(id){
    const v=A.state.visits.find(x=>x.id===id);if(!v)return;
    A.confirmBox('Eliminar visita',`Se eliminará la visita de ${heading(v)} del ${D.dayText(v.date)}, incluidos sus cobros.`, 'Eliminar visita',async()=>{
      await A.commit(s=>{s.visits=s.visits.filter(x=>x.id!==id);});A.refresh();notice('Visita eliminada.');
    });
  }
  function choose(mode){
    if(loading)return;importMode=mode;
    const el=$('filePicker');el.value='';el.accept=mode==='excel'?'.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'.json,application/json';el.click();
  }
  async function readImport(){
    const file=$('filePicker').files[0];if(!file||loading)return;
    loading=true;const mode=importMode;
    try{
      if(file.size>20*1024*1024)throw Error('El archivo supera el límite de 20 MB.');
      A.dialog('Leyendo archivo',`<p>${h(file.name)}</p>`);await new Promise(r=>setTimeout(r,25));
      if(mode==='excel'){
        const rows=VCWorkbook.importFile(await file.arrayBuffer()),pending=D.merge(A.state.visits,rows);
        const info=`${rows.length} visitas leídas. ${pending.length} para agregar y ${rows.length-pending.length} ya registradas.`;
        if(!pending.length){A.dialog('Importar Excel','<p>'+h(info)+'</p>'+action('cancel','Entendido'));return;}
        A.confirmBox('Importar Excel',info,'Agregar visitas',async()=>{
          let added=0;await A.commit(s=>{const add=D.merge(s.visits,rows);s.visits=add.concat(s.visits);added=add.length;});
          $('query').value='';$('stateFilter').value='';A.go('history');notice(`${added} visitas importadas.`);
        });
      }else{
        const saved=D.validateState(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
        A.confirmBox('Restaurar respaldo',`Se reemplazará el historial actual de ${A.state.visits.length} visitas por las ${saved.visits.length} del archivo. También se restaurarán el catálogo, las existencias y los ajustes.`,'Restaurar esta copia',async()=>{
          await A.commit(s=>Object.assign(s,D.clone(saved)));A.resetEntry();A.go('home');notice('Respaldo restaurado.');
        });
      }
    }catch(e){A.dialog('No se importó el archivo',`<p>${h(e.message||'Archivo ilegible.')}</p><p>El historial actual se conserva.</p>${action('cancel','Entendido')}`);}
    finally{loading=false;}
  }
  async function backup(){
    const date=D.today(),snapshot=D.clone(A.state);snapshot.settings.lastBackup=date;
    const msg=await VCCard.save(new Blob([JSON.stringify(snapshot)],{type:'application/json'}),'VC_Taller_respaldo_'+date+'.json');
    await A.commit(s=>{s.settings.lastBackup=date;});A.refresh();notice(msg);
  }
  function navHistory(query='',filter='',order='date'){
    $('query').value=query;$('stateFilter').value=filter;$('ordering').value=order;pageSize=40;A.go('history');
  }
  window.openVehicle=plate=>{if(!A.ready){queuedPlate=plate;return;}navHistory(D.plate(plate));};
  window.vcBack=()=>{if(!$('overlay').hidden){A.closeDialog();return true;}if(!$('shade').hidden){$('menuClose').click();return true;}if(A.view==='home')return false;A.go(A.view==='cardView'?'history':'home');return true;};
  async function init(){
    A.setup();VCEntry.init();M.init();Object.assign(A.renders,{home:dashboard,history});A.openCard=openCard;
    Object.assign(A.actions,{details,card:openCard,delete:deleteVisit,attention:()=>navHistory('','attention','priority'),importExcel:()=>choose('excel'),restore:()=>choose('json'),backup,
      exportExcel:async()=>{if(!A.state.visits.length){notice('Todavía no hay registros para exportar.');return;}notice(await VCCard.save(VCWorkbook.exportFile(A.state.visits),'registro_mantenimientos_'+D.today()+'.xlsx'));}});
    $('filePicker').onchange=readImport;
    for(const id of ['query','stateFilter','ordering'])$(id).addEventListener(id==='query'?'input':'change',()=>{pageSize=40;history();});
    $('moreHistory').onclick=()=>{pageSize+=40;history();};$('shareCard').onclick=()=>deliver(true);$('saveCard').onclick=()=>deliver(false);
    $('printCard').onclick=()=>{if(cardBlob){if(window.AndroidBridge)AndroidBridge.printCard();else window.print();}};
    try{await A.openStore();A.go('home');if(queuedPlate)window.openVehicle(queuedPlate);}
    catch(e){A.dialog('No se pudo abrir el historial',`<p>${h(e.message)}</p><p>Vuelve a abrir la aplicación y comprueba el espacio disponible.</p>`);}
    if(!window.AndroidBridge&&'serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&A.ready&&['home','history','business'].includes(A.view))A.refresh();});
  }
  init();
})();

