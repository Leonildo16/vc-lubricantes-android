(function management(){
  'use strict';
  const D=VC,A=VCUI,{$,h,option,action,empty,notice}=A;
  const prepPhone=v=>D.contactNumber(v.phone);
  function link(url,label){return `<a class="action" href="${h(url)}">${h(label)}</a>`;}
  function contact(v,mode,service){
    const phone=prepPhone(v);if(!phone)return '';
    if(mode==='call')return link('tel:+'+phone,'Llamar');
    let msg=`Hola${v.name?' '+v.name:''}, `;
    const name=v.plate||'tu vehículo';
    if(mode==='survey')msg+=`del 1 al 5, ¿cómo calificarías el servicio de ${name} en ${A.state.settings.workshop}?`;
    else if(mode==='inactive')msg+=`hace tiempo que no vemos ${name} en ${A.state.settings.workshop}. ¿Agendamos una revisión?`;
    else{
      const s=service||v.services[0],target=s.interval?` a los ${D.km(v.km+s.interval)} km`:s.dueDate?' para el '+D.dayText(s.dueDate):'';
      msg+=`el próximo servicio de ${name} (${D.kinds[s.kind].toLowerCase()}) está programado${target}. ¿Agendamos tu visita?`;
    }
    return link('https://wa.me/'+phone+'?text='+encodeURIComponent(msg),mode==='survey'?'Encuesta':mode==='inactive'?'Reactivar por WhatsApp':'WhatsApp');
  }
  function shopMap(cfg){
    if(cfg.map){try{const u=new URL(cfg.map);if(u.protocol==='https:')return u.href;}catch(e){}}
    return cfg.address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(cfg.address):'';
  }
  function customerKey(v,phones){return D.contactNumber(v.phone)||phones.get(v.plate)||v.plate||v.id;}
  function groups(){
    const rows=A.state.visits.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.km-a.km);
    const phones=new Map();for(const v of rows){const p=D.contactNumber(v.phone);if(v.plate&&p&&!phones.has(v.plate))phones.set(v.plate,p);}
    const customers=new Map();
    for(const v of rows){const k=customerKey(v,phones);let c=customers.get(k);if(!c){c={last:v,points:0};customers.set(k,c);}if(v.services.some(s=>s.kind==='motor'))c.points++;}
    return {phones,customers};
  }
  function loyalty(v){
    const n=A.state.settings.rewardEvery;if(!n)return '';
    const {phones,customers}=groups(),c=customers.get(customerKey(v,phones));
    if(!c)return '';
    return `${c.points} punto${c.points===1?'':'s'} · ${Math.floor(c.points/n)} premio${Math.floor(c.points/n)===1?'':'s'} alcanzado${Math.floor(c.points/n)===1?'':'s'} (cada ${n} cambios).`;
  }
  const mini=(title,output)=>`<article class="metric"><span>${h(title)}</span><strong>${h(output)}</strong></article>`;
  const breakdown=(map,label)=>map.size?Array.from(map).sort((a,b)=>b[1]-a[1]).map(([name,val])=>`<div class="list-row"><strong>${h(name)}</strong><span>${h(label(val))}</span></div>`).join(''):empty('Sin movimientos en este período.');
  function business(){
    const date=$('businessDate').value||D.today(),month=date.slice(0,7),visits=A.state.visits,day=visits.filter(v=>v.date===date),monthly=visits.filter(v=>v.date.startsWith(month));
    const byPay=new Map(),staff=new Map(),products=new Map();let monthCash=0;
    for(const v of visits)for(const p of v.payments){if(p.date===date)byPay.set(p.method,(byPay.get(p.method)||0)+p.cents);if(p.date.startsWith(month))monthCash+=p.cents;}
    for(const v of monthly){
      staff.set(v.employee||'Sin asignar',(staff.get(v.employee||'Sin asignar')||0)+1);
      for(const s of v.services){const k=[D.productLabel(s),s.grade,s.qty].filter(Boolean).join(' · ');products.set(k,(products.get(k)||0)+s.units);}
    }
    const top=Array.from(products).sort((a,b)=>b[1]-a[1])[0],pending=visits.filter(v=>D.due(v)>0);
    const cutoff=new Date(D.today()+'T12:00:00Z');const months=A.state.settings.inactiveMonths;
    const originalDay=cutoff.getUTCDate();cutoff.setUTCDate(1);cutoff.setUTCMonth(cutoff.getUTCMonth()-months);
    const lastDay=new Date(Date.UTC(cutoff.getUTCFullYear(),cutoff.getUTCMonth()+1,0)).getUTCDate();cutoff.setUTCDate(Math.min(originalDay,lastDay));
    const inactive=Array.from(groups().customers.values()).map(x=>x.last).filter(v=>v.date<=cutoff.toISOString().slice(0,10));
    $('businessBody').innerHTML=`<div class="metrics">${mini('Vendido el día',D.money(D.sum(day,D.amount)))}${mini('Cobrado el día',D.money(D.sum(Array.from(byPay.values()),x=>x)))}${mini('Visitas del día',day.length)}</div>
    <section class="panel"><h2>Cierre del ${D.dayText(date)}</h2>${breakdown(byPay,D.money)}</section>
    <section class="panel"><h2>Reporte mensual · ${h(month)}</h2><div class="list-row"><span>Ventas / ingresos cobrados</span><strong>${D.money(D.sum(monthly,D.amount))} / ${D.money(monthCash)}</strong></div><div class="list-row"><span>Trabajos realizados</span><strong>${D.sum(monthly,v=>v.services.length)}</strong></div><div class="list-row"><span>Producto más vendido</span><strong>${top?h(top[0])+' · '+h(top[1])+' ud.':'—'}</strong></div><details><summary>Productos y unidades</summary>${breakdown(products,x=>x+' ud.')}</details><details><summary>Visitas por empleado</summary>${breakdown(staff,x=>x+' visitas')}</details></section>
    <section class="panel"><div class="section-head"><h2>Pendientes de cobro</h2><strong>${D.money(D.sum(pending,D.due))}</strong></div>${pending.length?pending.map(v=>`<div class="list-row"><div><strong>${h(v.name||v.plate||'Sin nombre')}</strong><span class="muted-line">${h(v.plate)} · ${D.money(D.due(v))}</span></div>${action('collect','Anotar pago',v.id)}</div>`).join(''):empty('No hay deudas pendientes.')}</section>
    <section class="panel"><h2>Clientes sin visita en ${months} meses</h2>${inactive.length?inactive.map(v=>`<div class="list-row"><div><strong>${h(v.name||v.plate||'Sin identificar')}</strong><span class="muted-line">${h(v.plate)} · ${D.dayText(v.date)}</span></div>${contact(v,'inactive')||action('edit','Agregar teléfono',v.id)}</div>`).join(''):empty('No hay clientes por reactivar.')}</section>`;
  }
  function collect(id){
    const v=A.state.visits.find(x=>x.id===id);if(!v)return;
    A.dialog('Anotar pago',`<p>${h(v.name||v.plate)} · Pendiente ${D.money(D.due(v))}</p><form id="receiptForm"><div class="fields"><label>Monto (S/)<input id="receiptAmount" type="number" min=".01" max="${D.due(v)/100}" step=".01" required value="${D.due(v)/100}"></label><label>Medio<select id="receiptMethod">${D.payMethods.map(m=>option(m,m)).join('')}</select></label><label>Fecha<input id="receiptDate" type="date" required min="${h(v.date)}" max="${D.today()}" value="${D.today()}"></label></div><button class="primary">Guardar pago</button></form>`);
    $('receiptForm').onsubmit=async e=>{e.preventDefault();const b=e.submitter||e.target.querySelector('button');if(b.disabled)return;b.disabled=true;
      const payment={date:$('receiptDate').value,method:$('receiptMethod').value,cents:Math.round(Number($('receiptAmount').value)*100)};
      try{await A.commit(s=>{const current=s.visits.find(x=>x.id===id);if(!current||payment.cents<1||D.due(current)<payment.cents)throw Error('El saldo cambió. Revisa el monto pendiente.');current.payments.push(payment);D.validateVisit(current);});A.closeDialog();A.refresh();notice('Pago registrado.');}catch(err){notice(err.message);b.disabled=false;}};
  }
  function catalog(){
    const query=D.norm($('catalogQuery').value),kind=$('catalogKind').value;
    const rows=D.catalog(A.state).filter(p=>(!kind||p.kind===kind)&&D.norm([p.brand,p.line,p.grade,p.tech].join(' ')).includes(query));
    $('catalogList').innerHTML=rows.map(p=>{
      const item=A.state.stock[p.id],balance=item?item.base-D.consumed(A.state.visits,p.id):null;
      return `<article class="record"><div class="section-head"><div><h3>${h(D.productLabel(p))}</h3><span class="muted-line">${h([D.kinds[p.kind],p.tech,p.grade].filter(Boolean).join(' · '))}</span></div>${action('product','Editar',p.id)}</div><span>${p.cents?D.money(p.cents)+' por unidad':'Precio por definir'}</span>
      ${A.state.settings.stockEnabled&&item?` · <span class="badge ${balance<=item.min?'urgent':'ok'}">${h(Number(balance.toFixed(3)))} ud. en stock</span>`:''}
      ${p.source&&/^https:\/\//.test(p.source)?`<p><a href="${h(p.source)}">Ficha del fabricante</a></p>`:''}</article>`;
    }).join('')||empty('No se encontraron productos.');
  }
  function product(id=''){
    const existing=D.catalog(A.state).find(p=>p.id===id),p=existing||{id:D.uid(),kind:'motor',brand:'',line:'',tech:'',grade:'',cents:0};
    const item=A.state.stock[p.id],balance=item?item.base-D.consumed(A.state.visits,p.id):'';
    A.dialog(existing?'Editar producto':'Agregar producto',`<form id="productForm"><div class="fields"><label>Servicio<select id="pk">${Object.entries(D.kinds).map(([k,v])=>option(k,v,p.kind)).join('')}</select></label>
    <label>Marca<input id="pb" maxlength="80" value="${h(p.brand)}"></label><label>Línea o producto<input id="pl" required maxlength="100" value="${h(p.line)}"></label>
    <label>Clasificación<select id="pt">${['','Mineral','Semisintético','Sintético','Full sintético'].map(v=>option(v,v||'Sin indicar',p.tech)).join('')}</select></label><label>Grado o norma<input id="pg" maxlength="100" value="${h(p.grade)}"></label>
    <label>Precio por unidad (S/)<input id="pc" type="number" min="0" max="999999" step=".01" value="${p.cents/100}"></label>
    ${A.state.settings.stockEnabled?`<label>Existencias contadas<input id="ps" type="number" step=".001" value="${h(balance===''?'':Number(balance.toFixed(3)))}" placeholder="Sin seguimiento"></label><label>Alerta al llegar a<input id="pm" type="number" min="0" step=".001" value="${item?item.min:3}"></label>`:''}</div><button class="primary">Guardar producto</button></form>`);
    $('productForm').onsubmit=async e=>{e.preventDefault();const b=e.submitter||e.target.querySelector('button');if(b.disabled)return;b.disabled=true;
      const next=Object.assign({},p,{kind:$('pk').value,brand:$('pb').value.trim(),line:$('pl').value.trim(),grade:$('pg').value.trim(),tech:$('pt').value,cents:Math.round(Number($('pc').value)*100)});
      if(next.kind!==p.kind||next.brand!==p.brand||next.line!==p.line||next.grade!==p.grade)delete next.source;
      const count=$('ps')?$('ps').value:null,threshold=$('pm')?Number($('pm').value):0;
      try{await A.commit(s=>{
        s.products=s.products.filter(x=>x.id!==p.id).concat(next);
        if(count!==null){if(count==='')delete s.stock[p.id];else s.stock[p.id]={base:Number(count)+D.consumed(s.visits,p.id),min:threshold};}
      });A.closeDialog();A.refresh();notice('Producto guardado.');}catch(err){notice(err.message);b.disabled=false;}};
  }
  const fields={workshop:'shopName',phone:'shopPhone',address:'shopAddress',map:'shopMap',severePercent:'severePercent',inactiveMonths:'inactiveMonths',rewardEvery:'rewardEvery'};
  function settings(){
    const cfg=A.state.settings;for(const [key,id] of Object.entries(fields))$(id).value=cfg[key];$('stockEnabled').checked=cfg.stockEnabled;
  }
  function init(){
    $('catalogKind').innerHTML=option('','Todos los servicios')+Object.entries(D.kinds).map(([k,v])=>option(k,v)).join('');
    $('catalogKind').onchange=catalog;$('catalogQuery').oninput=catalog;$('businessDate').value=D.today();$('businessDate').onchange=business;
    $('settingsForm').onsubmit=async e=>{e.preventDefault();const changes={};for(const [k,id] of Object.entries(fields))changes[k]=$(id).type==='number'?Number($(id).value):$(id).value.trim();changes.stockEnabled=$('stockEnabled').checked;
      if(changes.map&&!/^https:\/\//i.test(changes.map)){notice('El enlace del mapa debe empezar con https://');return;}
      try{await A.commit(s=>Object.assign(s.settings,changes));notice('Ajustes guardados.');}catch(err){notice(err.message);}};
    Object.assign(A.renders,{business,catalog,settings});Object.assign(A.actions,{collect,product,addProduct:()=>product()});
  }
  window.VCManage={init,link,contact,shopMap,loyalty};
})();

