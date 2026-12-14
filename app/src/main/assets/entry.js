(function entry(){
  'use strict';
  const D=VC,A=VCUI,{$,h,option,action,notice}=A;
  let original=null,draft=null,lines=[],known=null,lastLookup='',dirty=false,busy=false,lockedPayments=false;
  const basics={date:'date',plate:'plate',name:'clientName',phone:'phone',make:'make',model:'model',year:'year',fuel:'fuel',engine:'engine',employee:'employee',use:'usage',notes:'notes',warrantyDate:'warrantyDate',coverage:'coverage'};
  const profile=['name','phone','make','model','year','fuel','engine'];
  const gradeList=['0W-16','0W-20','0W-30','0W-40','5W-20','5W-30','5W-40','10W-30','10W-40','15W-40','20W-50'];
  const qtyList=['Galón','4 Litros','5 Litros','1 Litro','Litros','Unidad','Tambor'];
  const textInput=(k,title,value,attrs='')=>`<label>${h(title)}<input data-line-field="${k}" value="${h(value)}" ${attrs}></label>`;
  const sel=(k,title,opts)=>`<label>${h(title)}<select data-line-field="${k}">${opts}</select></label>`;
  const blankLine=kind=>Object.assign(D.service(kind),{_auto:kind==='motor'});
  const safeSource=url=>{try{const u=new URL(url);return u.protocol==='https:'?u.href:'';}catch(e){return '';}};
  function lineHTML(s,i){
    const catalog=D.catalog(A.state).filter(p=>p.kind===s.kind),p=catalog.find(x=>x.id===s.product);
    const isFluid=['motor','manual','auto','diferencial'].includes(s.kind),custom=!p;
    let product=sel('product','Producto',option('','Ingresar producto')+catalog.map(x=>option(x.id,[x.brand,x.line,x.tech||x.grade].filter(Boolean).join(' · '),s.product)).join(''));
    if(custom){product+=textInput('brand',isFluid?'Marca':'Marca o repuesto',s.brand,`maxlength="80" ${isFluid?'required':''}`)+textInput('line','Línea o referencia',s.line,'maxlength="100"');}
    if(s.kind==='motor'){
      const tech=['Mineral','Semisintético','Sintético','Full sintético'];
      if(s.tech&&!tech.includes(s.tech))tech.push(s.tech);
      product+=sel('tech','Tipo de aceite',option('','Sin especificar')+tech.map(t=>option(t,t,s.tech)).join(''));
    }
    product+=textInput('grade',isFluid?'Grado o especificación':'Especificación',s.grade,'maxlength="100" list="gradeList"'+(isFluid?' required':''));
    product+=textInput('qty','Presentación',s.qty,'list="qtyList" maxlength="50" placeholder="Ej. Galón"');
    product+=textInput('units','Unidades utilizadas',s.units,'type="number" inputmode="decimal" min="0.001" max="99999" step=".001" required');
    product+=textInput('cents','Precio por unidad (S/)',(s.cents/100)||'','type="number" inputmode="decimal" min="0" max="999999" step=".01" placeholder="0.00"');
    const fit=(s.kind==='auto'||s.kind==='manual')?`<p class="help">Confirma la especificación de la caja en el manual del vehículo. ${p&&safeSource(p.source)?`<a href="${h(safeSource(p.source))}">Ficha del fabricante</a>`:''}</p>`:'';
    return `<article class="service-line" data-index="${i}"><div class="section-head"><h3>Servicio ${i+1}</h3>${lines.length>1?action('removeLine','Quitar',String(i)):''}</div><div class="fields">
      ${sel('kind','Tipo de servicio',Object.entries(D.kinds).map(([key,label])=>option(key,label,s.kind)).join(''))}${product}</div>${fit}
      ${s.kind==='motor'?`<div class="small-row">${['Aceite','Aire','Cabina'].map(f=>`<label class="tick"><input type="checkbox" data-filter="${f}" ${s.filters.includes(f)?'checked':''}>Filtro de ${f.toLowerCase()}</label>`).join('')}</div>`:''}
      <div class="fields">${textInput('interval','Intervalo hasta el próximo cambio (km)',s.interval||'',`type="number" min="1" max="9999999" step="1" placeholder="${s.kind==='motor'?'Según aceite':'Según manual'}"`)}
      ${textInput('dueDate','O programar por fecha',s.dueDate,'type="date"')}</div>
      <p class="help" data-next></p></article>`;
  }
  function drawLines(){
    $('lines').innerHTML=lines.map(lineHTML).join('')+`<datalist id="gradeList">${gradeList.map(g=>option(g,g)).join('')}</datalist><datalist id="qtyList">${qtyList.map(q=>option(q,q)).join('')}</datalist>`;totals();
  }
  function syncLine(el){
    const box=el.closest('[data-index]');if(!box)return;
    const i=Number(box.dataset.index),s=lines[i],k=el.dataset.lineField;
    if(el.dataset.filter){s.filters=Array.from(box.querySelectorAll('[data-filter]:checked'),c=>c.dataset.filter);return;}
    if(!k)return;
    if(k==='kind'||k==='product')return;
    if(k==='units'||k==='interval')s[k]=Number(el.value)||0;
    else if(k==='cents')s.cents=Math.round((Number(el.value)||0)*100);
    else s[k]=el.value;
    if(k==='interval')s._auto=!el.value;
  }
  function calcInterval(s){if(s._auto&&s.kind==='motor')s.interval=D.suggested(s.tech,$('usage').value==='Severo',A.state.settings.severePercent);}
  function totals(){
    const od=$('odometer').value;
    $('lines').querySelectorAll('[data-index]').forEach(box=>{
      const s=lines[Number(box.dataset.index)],next=box.querySelector('[data-next]');
      next.textContent=s.interval&&od!==''?'Próximo cambio a los '+D.km(Number(od)+s.interval)+' km.':s.dueDate?'Programado para el '+D.dayText(s.dueDate)+'.':'Indica un intervalo o una fecha si deseas seguimiento.';
    });
    const price=D.sum(lines,s=>Math.round(s.units*s.cents)) + fieldCents('filterPrice')+fieldCents('labor');
    $('billTotal').textContent=D.money(price);$('depositLabel').hidden=lockedPayments||$('pay').value!=='Fiado';
    if(lockedPayments)$('payHelp').textContent='Pagos ya asentados: '+D.money(D.received(original))+'. El saldo se ajustará al nuevo total.';
  }
  function fieldCents(id){return Math.round((Number($(id).value)||0)*100);}
  function latest(plate){
    return A.state.visits.filter(v=>v.plate===plate).sort((a,b)=>b.date.localeCompare(a.date)||b.km-a.km);
  }
  function lookup(){
    if(original)return;
    const plate=D.plate($('plate').value);if(plate===lastLookup)return;
    const matches=latest(plate);known=D.validPlate(plate)?matches[0]:null;
    if(lastLookup&&lastLookup!==plate&&lastLookup===draft.plate)for(const f of profile)$(basics[f]).value='';
    if(known){
      for(const f of profile){const v=matches.find(x=>x[f]);if(v)$(basics[f]).value=v[f];}
      $('repeatText').textContent='Última visita '+D.dayText(known.date)+' · '+D.km(known.km)+' km';
      draft.plate=plate;
    }
    $('repeatBox').hidden=!known;lastLookup=plate;
  }
  function start(v=null){
    original=v?D.clone(v):null;draft=v?D.clone(v):D.visit();known=null;lastLookup='';dirty=false;
    $('visitForm').reset();$('entryTitle').textContent=v?'Editar visita':'Registrar servicio';
    $('registerBtn').innerHTML='<i data-icon="check"></i> '+(v?'Guardar cambios y tarjeta':'Registrar y crear tarjeta');A.icons($('registerBtn'));
    for(const [k,id] of Object.entries(basics))$(id).value=draft[k]||'';
    $('odometer').value=v?draft.km:'';$('date').max=D.today();$('repeatBox').hidden=true;
    $('knownPlates').innerHTML=Array.from(new Set(A.state.visits.map(x=>x.plate).filter(Boolean))).sort().map(p=>option(p,p)).join('');
    $('employees').innerHTML=Array.from(new Set(A.state.visits.map(x=>x.employee).filter(Boolean))).sort().map(p=>option(p,p)).join('');
    $('filterPrice').value=draft.filterCents/100||'';$('labor').value=draft.labor/100||'';
    const p=draft.payments[0];lockedPayments=!!(v&&(draft.payments.length>1||(p&&(p.date!==v.date||(D.due(v)>0&&p.method!=='Efectivo')))));
    const pay=v&&D.due(v)>0?'Fiado':p?p.method:'Efectivo';
    $('pay').innerHTML=D.payMethods.concat('Fiado').map(m=>option(m,m,pay)).join('');$('pay').disabled=lockedPayments;
    $('payHelp').hidden=!lockedPayments;$('deposit').value=pay==='Fiado'&&p?p.cents/100:'';
    $('checklist').innerHTML=D.conditions.map((f,i)=>`<label>${h(f)}<select id="insp${i}">${['Sin revisar','Bien','Revisar'].map(x=>option(x,x,draft.inspection[f]||'Sin revisar')).join('')}</select></label>`).join('');
    lines=v?D.clone(v.services).map(s=>Object.assign(s,{_auto:false})):[blankLine('motor')];drawLines();
    $('visitForm').querySelectorAll('details').forEach(d=>d.open=false);
  }
  function newVisit(){if(dirty)A.confirmBox('Iniciar otra visita','Se descartarán los cambios del formulario actual.','Iniciar visita',()=>{start();A.go('entry');});else{start();A.go('entry');}}
  function edit(id){const v=A.state.visits.find(x=>x.id===id);if(!v)return;const load=()=>{start(v);A.go('entry');};if(dirty)A.confirmBox('Editar esta visita','Se descartarán los cambios del formulario actual.','Editar',load);else load();}
  function assemble(){
    const v=D.clone(draft);
    for(const [k,id] of Object.entries(basics))v[k]=$(id).value.trim();
    v.plate=D.plate(v.plate);if(!D.validPlate(v.plate))throw Error('Revisa la placa. Usa seis caracteres, por ejemplo BMB-011 o W6B-587.');
    if(v.phone&&!D.contactNumber(v.phone))throw Error('Revisa el teléfono. Usa 9 dígitos para un celular peruano o incluye el código de país.');
    if(v.date>D.today())throw Error('La visita no puede tener una fecha futura.');
    v.km=D.integer($('odometer').value);v.services=lines.map(s=>{const copy=Object.assign({},s);delete copy._auto;return copy;});
    if(v.services.some(s=>s.dueDate&&s.dueDate<v.date))throw Error('La próxima fecha debe ser igual o posterior a la visita.');
    if(v.warrantyDate&&v.warrantyDate<v.date)throw Error('La garantía debe terminar a partir de la fecha de visita.');
    v.inspection={};D.conditions.forEach((name,i)=>{const s=$('insp'+i).value;if(s!=='Sin revisar')v.inspection[name]=s;});
    v.labor=fieldCents('labor');v.filterCents=fieldCents('filterPrice');
    if(!lockedPayments){
      const method=$('pay').value,paid=method==='Fiado'?fieldCents('deposit'):D.amount(v);
      v.payments=paid?[{date:v.date,method:method==='Fiado'?'Efectivo':method,cents:paid}]:[];
    }
    return D.validateVisit(v);
  }
  async function submit(e){
    e.preventDefault();if(busy||A.view!=='entry')return;
    busy=true;$('registerBtn').disabled=true;
    try{
      const v=assemble(),before=original;
      await A.commit(state=>{
        const idx=state.visits.findIndex(old=>old.id===v.id);
        if(before){
          if(idx<0||JSON.stringify(state.visits[idx])!==JSON.stringify(before))throw Error('Esta visita cambió. Vuelve a abrirla en el historial.');
          state.visits[idx]=v;
        }else{if(idx!==-1)throw Error('Esta visita ya está registrada.');state.visits.unshift(v);}
      });
      dirty=false;original=null;draft=null;await A.openCard(v.id);
      notice(before?'Cambios guardados.':'Visita registrada.');
    }catch(error){notice(error.message);}finally{busy=false;$('registerBtn').disabled=false;}
  }
  function init(){
    $('visitForm').addEventListener('submit',submit);
    $('visitForm').addEventListener('input',e=>{dirty=true;syncLine(e.target);totals();});
    $('lines').addEventListener('change',e=>{
      const el=e.target,box=el.closest('[data-index]');if(!box)return;const i=Number(box.dataset.index),s=lines[i];
      if(el.dataset.lineField==='kind'){lines[i]=blankLine(el.value);drawLines();return;}
      if(el.dataset.lineField==='product'){
        const p=D.catalog(A.state).find(x=>x.id===el.value),keepGrade=s.grade;
        Object.assign(s,{product:p?p.id:'',brand:p?p.brand:'',line:p?p.line:'',tech:p?p.tech:'',cents:p?p.cents:0,grade:p?(p.grade||(s.kind==='motor'?keepGrade:'')):''});
        calcInterval(s);drawLines();return;
      }
      syncLine(el);if(el.dataset.lineField==='tech'){calcInterval(s);drawLines();}
    });
    $('usage').onchange=()=>{lines.forEach(calcInterval);drawLines();};
    $('plate').addEventListener('input',()=>{if(D.validPlate(D.plate($('plate').value)))lookup();});
    $('plate').onblur=()=>{$('plate').value=D.plate($('plate').value);lookup();};
    $('addLine').onclick=()=>{if(lines.length>=30){notice('Se admiten hasta 30 servicios por visita.');return;}lines.push(blankLine('auto'));dirty=true;drawLines();$('lines').querySelector('[data-index="'+(lines.length-1)+'"] select').focus();};
    $('repeatBtn').onclick=()=>{if(!known)return;lines=D.clone(known.services).map(s=>Object.assign(s,{_auto:false,dueDate:''}));$('usage').value=known.use||'Normal';$('filterPrice').value=known.filterCents/100||'';$('labor').value=known.labor/100||'';dirty=true;drawLines();$('odometer').focus();notice('Servicio anterior copiado. Ingresa el kilometraje de hoy.');};
    A.actions.removeLine=id=>{if(lines.length>1){lines.splice(Number(id),1);dirty=true;drawLines();}};
    A.actions.new=newVisit;A.actions.edit=edit;
    A.ensureEntry=()=>{if(!draft)start();};
    A.resetEntry=()=>{draft=null;dirty=false;original=null;};
  }
  window.VCEntry={init};
})();

