(function workbook(){
  'use strict';
  const D=window.VC;
  const headers=['FECHA','PLACA','MARCA DE ACEITE','LÍNEA','CLASIFICACIÓN','GRADO','CANTIDAD','KM ACTUAL','RECORRIDO','KM PRÓXIMO','FILTRO DE ACEITE','FILTRO DE AIRE','FILTRO DE CABINA','TIPO DE SERVICIO','CLIENTE','TELÉFONO','MARCA VEHÍCULO','MODELO','AÑO','COMBUSTIBLE','MOTOR','USO','ATENDIDO POR','OBSERVACIONES','PRÓXIMA FECHA','UNIDADES','PRECIO UNITARIO','PRECIO FILTROS VISITA','MANO DE OBRA VISITA','TOTAL VISITA','SALDO VISITA','MÉTODO DE PAGO','GARANTÍA HASTA','COBERTURA','INSPECCIÓN','PAGOS','ID DE VISITA','ID DE PRODUCTO','N° SERVICIO','ESTADO'];
  const MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const m='http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel='http://schemas.openxmlformats.org/package/2006/relationships', docRel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const xmlHeader='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const esc=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  function letters(index){let result='';for(let n=index+1;n>0;n=Math.floor((n-1)/26))result=String.fromCharCode(65+(n-1)%26)+result;return result;}
  function exportFile(visits){
    const rows=[headers],states=D.analyses(visits);
    for(const v of visits){v.services.forEach((s,i)=>{
      // Visit-level money appears once so spreadsheet totals can be summed directly.
      const first=i===0;
      rows.push([D.dayText(v.date),v.plate,s.brand,s.line,s.tech,s.grade,s.qty,v.km,s.interval,s.interval?v.km+s.interval:'',...['Aceite','Aire','Cabina'].map(f=>s.filters.includes(f)?'SÍ':'NO'),D.kinds[s.kind],v.name,v.phone,v.make,v.model,v.year,v.fuel,v.engine,v.use,v.employee,v.notes,s.dueDate,s.units,s.cents/100,first?v.filterCents/100:'',first?v.labor/100:'',first?D.amount(v)/100:'',first?D.due(v)/100:'',first?(v.payments.map(p=>p.method).join(', ')||(D.due(v)?'Fiado':'')):'',v.warrantyDate,v.coverage,first?JSON.stringify(v.inspection):'',first?JSON.stringify(v.payments):'',v.id,s.product,i+1,D.statusLabels[states.get(v.id).find(t=>t.s===s).key]]);
    });}
    const last=letters(headers.length-1)+rows.length;
    const data=rows.map((row,i)=>`<row r="${i+1}">`+row.map((c,j)=>typeof c==='number'?`<c r="${letters(j)}${i+1}"><v>${c}</v></c>`:`<c r="${letters(j)}${i+1}" t="inlineStr"${i===0?' s="1"':''}><is><t xml:space="preserve">${esc(c)}</t></is></c>`).join('')+'</row>').join('');
    const parts={
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      '_rels/.rels':`<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${docRel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml':`<workbook xmlns="${m}" xmlns:r="${docRel}"><sheets><sheet name="Mantenimientos" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${docRel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${docRel}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml':`<styleSheet xmlns="${m}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF263631"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      'xl/worksheets/sheet1.xml':`<worksheet xmlns="${m}"><dimension ref="A1:${last}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="${headers.length}" width="21" customWidth="1"/></cols><sheetData>${data}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`
    };
    const files={};for(const [name,body] of Object.entries(parts))files[name]=fflate.strToU8(xmlHeader+body);
    return new Blob([fflate.zipSync(files,{level:3})],{type:MIME});
  }
  const nodes=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name));
  function parsePart(files,path){
    if(!files[path])throw Error('falta una parte del Excel ('+path+')');
    const doc=new DOMParser().parseFromString(fflate.strFromU8(files[path]),'application/xml');
    if(doc.getElementsByTagName('parsererror').length)throw Error('el Excel contiene una hoja ilegible');
    return doc;
  }
  function colIndex(ref){let n=0;for(const ch of ref.toUpperCase().match(/^[A-Z]+/)[0])n=n*26+ch.charCodeAt(0)-64;return n-1;}
  function readRows(doc,shared){
    return nodes(doc,'row').map((row,i)=>{
      const values=[];
      for(const cell of nodes(row,'c')){
        const ref=cell.getAttribute('r'),col=ref?colIndex(ref):values.length;
        if(col>255)continue;
        const type=cell.getAttribute('t'),v=nodes(cell,'v')[0],text=v?v.textContent:'';
        values[col]=type==='s'?shared[Number(text)]||'':type==='inlineStr'?nodes(cell,'t').map(el=>el.textContent).join(''):text;
      }
      return {at:row.getAttribute('r')||i+1,values};
    });
  }
  function legacyId(record,counts){
    const data=JSON.stringify([record.date,record.plate,record.km,record.services[0]]);
    let a=2166136261,b=5381;for(let i=0;i<data.length;i++){a=Math.imul(a^data.charCodeAt(i),16777619);b=Math.imul(b,33)^data.charCodeAt(i);}
    const key='excel-'+(a>>>0).toString(36)+'-'+(b>>>0).toString(36),n=(counts.get(key)||0)+1;
    counts.set(key,n);return key+'-'+n;
  }
  function importFile(buffer){
    if(buffer.byteLength>20*1024*1024)throw Error('el archivo supera 20 MB');
    let extracted=0;
    const files=fflate.unzipSync(new Uint8Array(buffer),{filter(entry){
      if(!/^xl\/(?:workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/i.test(entry.name))return false;
      extracted+=entry.originalSize;if(extracted>60*1024*1024)throw Error('las hojas superan el límite de lectura');return true;
    }});
    const book=parsePart(files,'xl/workbook.xml'),rels=nodes(parsePart(files,'xl/_rels/workbook.xml.rels'),'Relationship');
    const props=nodes(book,'workbookPr')[0],epoch=props&&['1','true'].includes(props.getAttribute('date1904'));
    const strings=files['xl/sharedStrings.xml']?nodes(parsePart(files,'xl/sharedStrings.xml'),'si').map(si=>nodes(si,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('')):[];
    const newVisits=new Map(), legacy=[],counts=new Map();let found=false;
    for(const sheet of nodes(book,'sheet')){
      const id=sheet.getAttribute('r:id')||sheet.getAttributeNS(docRel,'id');
      const relation=rels.find(r=>r.getAttribute('Id')===id&&/\/worksheet$/.test(r.getAttribute('Type')));
      if(!relation)continue;
      const target=relation.getAttribute('Target');
      const path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');
      const rows=readRows(parsePart(files,path),strings);
      const idx=rows.findIndex(r=>['PLACA','FECHA','KM ACTUAL'].every(name=>r.values.map(D.norm).includes(name)));
      if(idx<0)continue;
      const columns=rows[idx].values.map(D.norm);
      if(!columns.includes('RECORRIDO')&&!columns.includes('KM PROXIMO'))continue;
      found=true;
      for(const {values,at} of rows.slice(idx+1)){
        if(!values.some(v=>D.clean(v)))continue;
        const get=name=>D.clean(values[columns.indexOf(D.norm(name))]);
        const cents=name=>Math.round(D.decimal(get(name))*100);
        try{
          const v=D.legacy({date:get('FECHA'),plate:get('PLACA'),currentKm:get('KM ACTUAL'),duration:get('RECORRIDO'),nextKm:get('KM PRÓXIMO'),brand:get('MARCA DE ACEITE'),line:get('LÍNEA'),technology:get('CLASIFICACIÓN'),grade:get('GRADO'),quantity:get('CANTIDAD'),filterOil:get('FILTRO DE ACEITE'),filterAir:get('FILTRO DE AIRE'),filterCabin:get('FILTRO DE CABINA')},epoch);
          const modern=columns.includes('ID DE VISITA');
          if(!modern){v.id=legacyId(v,counts);legacy.push({visit:D.validateVisit(v),legacy:true});continue;}
          const visitId=get('ID DE VISITA');
          if(!visitId)throw Error('falta el ID de visita');
          const s=v.services[0];s.kind=Object.keys(D.kinds).find(k=>D.norm(D.kinds[k])===D.norm(get('TIPO DE SERVICIO')));
          s.product=get('ID DE PRODUCTO');s.units=D.decimal(get('UNIDADES'));s.cents=cents('PRECIO UNITARIO');s.dueDate=get('PRÓXIMA FECHA')?D.isoDate(get('PRÓXIMA FECHA'),epoch):'';
          const pos=D.integer(get('N° SERVICIO'));
          if(!(pos>=1&&pos<=200))throw Error('número de servicio inválido');
          const group=newVisits.get(visitId)||{parts:new Map(),v:null};
          if(group.parts.has(pos))throw Error('servicio repetido dentro de una visita');
          group.parts.set(pos,s);
          if(pos===1){
            Object.assign(v,{id:visitId,name:get('CLIENTE'),phone:get('TELÉFONO'),make:get('MARCA VEHÍCULO'),model:get('MODELO'),year:get('AÑO'),fuel:get('COMBUSTIBLE'),engine:get('MOTOR'),use:get('USO'),employee:get('ATENDIDO POR'),notes:get('OBSERVACIONES'),coverage:get('COBERTURA'),warrantyDate:get('GARANTÍA HASTA')?D.isoDate(get('GARANTÍA HASTA'),epoch):'',filterCents:cents('PRECIO FILTROS VISITA'),labor:cents('MANO DE OBRA VISITA'),payments:JSON.parse(get('PAGOS')||'[]'),inspection:JSON.parse(get('INSPECCIÓN')||'{}')});
            group.v=v;
          }
          newVisits.set(visitId,group);
        }catch(error){throw Error(`${sheet.getAttribute('name')}, fila ${at}: ${error.message}`);}
      }
    }
    if(!found)throw Error('no encontré una hoja con las columnas de mantenimientos de VC Lubricantes');
    for(const {v,parts} of newVisits.values()){
      if(!v||Math.max(...parts.keys())!==parts.size)throw Error('una visita tiene filas de servicio incompletas');
      v.services=Array.from(parts).sort((a,b)=>a[0]-b[0]).map(x=>x[1]); legacy.push({visit:D.validateVisit(v),legacy:false});
    }
    return legacy;
  }
  window.VCWorkbook={importFile,exportFile,MIME};
})();

