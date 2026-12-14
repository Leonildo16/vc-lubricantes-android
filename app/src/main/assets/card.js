(function card(){
  'use strict';
  const D=window.VC, width=1120, margin=55;
  const logo=new Image(); logo.src=window.cardLogo;
  function chunks(text,width,ctx){
    const words=String(text||'').split(/\s+/).filter(Boolean),out=[];let line='';
    for(const word of words){
      if(line && ctx.measureText(line+' '+word).width>width){out.push(line);line='';}
      let part=word;
      while(ctx.measureText(part).width>width){
        let cut=1;while(cut<part.length && ctx.measureText(part.slice(0,cut+1)).width<=width)cut++;
        if(line){out.push(line);line='';}out.push(part.slice(0,cut));part=part.slice(cut);
      }
      line=line?line+' '+part:part;
    }
    if(line)out.push(line);return out;
  }
  async function make(v,config){
    if(document.fonts){await Promise.all([document.fonts.load('600 44px BarlowCondensed'),document.fonts.load('400 27px Barlow'),document.fonts.load('600 24px Barlow')]);}
    if(!logo.complete)await new Promise(resolve=>{logo.addEventListener('load',resolve,{once:true});logo.addEventListener('error',resolve,{once:true});});
    const canvas=document.createElement('canvas');canvas.width=width;
    let ctx=canvas.getContext('2d'),y=185;
    const commands=[];
    function line(text,x,size,weight,color,maxWidth=width-2*margin,condensed=false){
      const font=`${weight} ${size}px ${condensed?'BarlowCondensed':'Barlow'}, Arial, sans-serif`;
      ctx.font=font;
      for(const segment of chunks(text,maxWidth,ctx)){commands.push({text:segment,x,y,font,color});y+=Math.ceil(size*1.24);}
    }
    line(v.plate||'Sin placa',margin,66,600,'#081219',700,true);
    line([v.make,v.model,v.year,v.engine].filter(Boolean).join(' · '),margin,26,400,'#50616d',700);
    line('Fecha '+D.dayText(v.date)+'   ·   Odómetro '+D.km(v.km)+' km',margin,28,600,'#081920');
    if(v.name)line(v.name,margin,26,400,'#50616d');
    y+=22;
    for(const s of v.services){
      commands.push({divider:true,y:y-12});
      line(D.kinds[s.kind],margin,34,600,'#081219',width-2*margin,true);
      const product=[s.brand,s.line,s.grade,s.qty].filter(Boolean).join(' · ');
      if(product)line(product,margin,25,400,'#304b5d');
      if(s.filters.length)line('Filtros cambiados · '+s.filters.join(', '),margin,24,400,'#304b5d');
      if(s.interval||s.dueDate)line('Próximo servicio · '+[s.interval?D.km(v.km+s.interval)+' km':'',s.dueDate?D.dayText(s.dueDate):''].filter(Boolean).join(' / '),margin,28,600,'#ab2a13');
      y+=18;
    }
    if(v.coverage||v.warrantyDate)line('Garantía · '+[v.coverage,v.warrantyDate?'hasta '+D.dayText(v.warrantyDate):''].filter(Boolean).join(' · '),margin,24,400,'#304b5d');
    const footer=y+16,hasQR=D.validPlate(v.plate);y=footer+50;
    line(config.workshop||'VC Lubricantes',margin,28,600,'#081219',720);
    line([config.phone,config.address].filter(Boolean).join(' · '),margin,23,400,'#304b5d',720);
    if(hasQR)line('Historial en VC Taller · Escanea en el equipo con los registros.',margin,21,400,'#50616d',710);
    canvas.height=Math.max(y+35,footer+(hasQR?205:85));ctx=canvas.getContext('2d');
    ctx.fillStyle='#faf9e5';ctx.fillRect(0,0,width,canvas.height);
    ctx.fillStyle='#081219';ctx.fillRect(0,0,width,139);
    ctx.fillStyle='#ed3d14';ctx.fillRect(0,135,width,6);
    if(logo.naturalWidth)ctx.drawImage(logo,margin,21,94,94);
    ctx.font='600 47px BarlowCondensed, sans-serif';ctx.fillStyle='#faf9e5';ctx.fillText('TARJETA DE MANTENIMIENTO',margin+115,82);
    ctx.fillStyle='#eaf0f3';ctx.fillRect(0,footer,width,canvas.height-footer);
    for(const c of commands){
      if(c.divider){ctx.fillStyle='#bdc9d1';ctx.fillRect(margin,c.y,width-2*margin,2);continue;}
      ctx.fillStyle=c.color;ctx.font=c.font;ctx.textBaseline='top';ctx.fillText(c.text,c.x,c.y);
    }
    if(hasQR){
      const qr=qrcode(0,'M');qr.addData('vclubricantes://historial/'+v.plate);qr.make();
      const n=qr.getModuleCount(),cell=Math.max(3,Math.floor(170/(n+8))),side=cell*(n+8),left=width-margin-side,top=footer+16;
      ctx.fillStyle='#fff';ctx.fillRect(left,top,side,side);ctx.fillStyle='#081219';
      for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(qr.isDark(row,col))ctx.fillRect(left+(col+4)*cell,top+(row+4)*cell,cell,cell);
    }
    return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('No se pudo generar la imagen.')),'image/png'));
  }
  const pending=new Map();
  window.nativeFileResult=(id,ok,msg)=>{const callback=pending.get(id);if(callback){pending.delete(id);callback(ok,msg);}};
  function payload(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('No se pudo leer el archivo.'));r.readAsDataURL(blob);});}
  async function save(blob,name,shareText){
    if(window.AndroidBridge){
      const data=await payload(blob),id=D.uid();
      return new Promise((resolve,reject)=>{
        pending.set(id,(ok,msg)=>ok?resolve(msg):reject(Error(msg)));
        try{if(shareText!==undefined)AndroidBridge.shareCard(id,name,data,shareText);else AndroidBridge.saveFile(id,name,blob.type,data);}
        catch(e){pending.delete(id);reject(e);}
      });
    }
    if(shareText!==undefined&&navigator.share&&typeof File==='function'){
      const file=new File([blob],name,{type:blob.type});
      if(!navigator.canShare||navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:'Tarjeta de servicio',text:shareText});return 'Tarjeta compartida.';
      }
    }
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    return 'Descarga iniciada.';
  }
  window.VCCard={make,save};
})();

