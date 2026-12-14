(function domain(){
  'use strict';
  const kinds = {motor:'Aceite de motor', auto:'Caja automática', manual:'Caja manual', diferencial:'Diferencial', filtroAceite:'Filtro de aceite', aire:'Filtro de aire', cabina:'Filtro de cabina', refrigerante:'Refrigerante', frenos:'Líquido de frenos', bujias:'Bujías', correa:'Correa'};
  const payMethods = ['Efectivo','Yape','Plin','Transferencia'];
  const conditions = ['Líquidos','Llantas','Luces','Batería','Fugas visibles'];
  const statusLabels = {overdue:'Vencido',urgent:'Urgente',soon:'Próximo',ok:'Al día',past:'Atendido',none:'Sin ciclo'};
  const levels = ['overdue','urgent','soon','ok','none','past'];
  const automatic = [
    ['Kixx','ATF Multi','ATF · SP-III / T-IV','https://kixxmexico.com/es/catalogo/kixx-atf-multi/'],
    ['Mobil','ATF 3309','JWS 3309','https://www.mobil.com/en-kz/passenger-vehicle-lube/pds/gl-xx-mobil-atf-3309'],
    ['Castrol','TRANSMAX ATF DX III Multivehicle','ATF DX III','https://www.castrol.com/en_lv/baltic-region/home/products/commercial-vehicle/commercial-vehicle-transmission-fluids.html'],
    ['Hyundai XTeer','ATF SP4 HP','SP-IV-M','https://www.hyundaixteer.com/en/product/lineup/detail/P0068'],
    ['Toyota','Genuine ATF WS','ATF WS','https://www.toyota.lk/spare-parts/toyota-genuine-motor-oil/'],
    ['Piston Lubes','Multitrans ATF','DEXRON III / MERCON','https://pistonlubricants.com/media/piston-lubes-new-cataloge-copy.pdf#page=8']
  ];
  const manual = [
    ['Kixx','Geartec FF GL-4','75W-85 · API GL-4','https://kixxmexico.com/es/transmision-eje/'],
    ['Mobil','Mobilube GX','80W-90 · API GL-4','https://www.mobil.com/en-bg/commercial-vehicle-lube/pds/eu-xx-mobilube-gx-80w-90'],
    ['Castrol','TRANSMAX Manual Multivehicle','75W-90','https://www.castrol.com/es_es/spain/home/products/our-brands/automotive/castrol-transmax.html'],
    ['Toyota','Gear Oil GL-4','75W-90 · API GL-4','https://www.toyota.lk/spare-parts/toyota-genuine-motor-oil/'],
    ['Piston Lubes','Gear Oil','API GL-5 / MT-1','https://pistonlubricants.com/media/piston-lubes-new-cataloge-copy.pdf#page=8']
  ];
  const defaults = {workshop:'VC Lubricantes',address:'',phone:'',map:'',severePercent:75,inactiveMonths:6,rewardEvery:5,stockEnabled:false,lastBackup:''};
  const clean = value => String(value == null ? '' : value).trim();
  const norm = s => clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
  const clone = value => JSON.parse(JSON.stringify(value));
  const uid = () => 'v-' + Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('-');
  const pad = n => String(n).padStart(2,'0');
  const dayMs = 86400000;
  const today = () => {const d=new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
  const dayNum = iso => Math.floor(Date.parse(iso+'T00:00:00Z')/dayMs);
  const dayText = iso => iso ? iso.split('-').reverse().join('/') : '—';
  function isoDate(value, excel1904=false){
    const text=clean(value);
    let iso='';
    if(/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(text)) iso=text.slice(0,10);
    else if(/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(text)){
      const [d,m,y]=text.split(/[/-]/); iso=`${y}-${pad(m)}-${pad(d)}`;
    } else if(/^\d+(?:\.\d+)?$/.test(text)){
      const serial=Math.floor(Number(text));
      if(serial<1 || serial>100000) return '';
      iso=new Date((excel1904?Date.UTC(1904,0,1):Date.UTC(1899,11,30))+serial*dayMs).toISOString().slice(0,10);
    }
    if(!iso || !Number.isFinite(dayNum(iso))) return '';
    return new Date(dayNum(iso)*dayMs).toISOString().slice(0,10)===iso ? iso:'';
  }
  function plate(value) {
    const raw=norm(value).replace(/[\s-]/g,'');
    if(/^[A-Z0-9]{3}\d{3}$/.test(raw) && /^[A-Z]/.test(raw)) return raw.slice(0,3)+'-'+raw.slice(3);
    return norm(value);
  }
  const validPlate = p => /^[A-Z][A-Z0-9]{2}-\d{3}$/.test(p);
  function integer(value) {
    const raw=clean(value);
    if(/^\d{1,3}(?:[., ]\d{3})+$/.test(raw)) return Number(raw.replace(/[., ]/g,''));
    return /^\d+(?:\.0+)?$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : NaN;
  }
  function decimal(value) {
    const n=Number(clean(value).replace(',','.')); return Number.isFinite(n)&&n>=0?n:NaN;
  }
  const km = n => new Intl.NumberFormat('es-PE',{maximumFractionDigits:0}).format(n);
  const money = cents => 'S/ '+(cents/100).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
  const sum = (arr,fn) => arr.reduce((a,item)=>a+fn(item),0);
  function contactNumber(input) {
    const digits=clean(input).replace(/[\s()+.-]/g,'');
    if(/^9\d{8}$/.test(digits)) return '51'+digits;
    return /^[1-9]\d{9,14}$/.test(digits)?digits:'';
  }
  function baseCatalog(){
    const motor=window.engineProducts.filter(p=>p.brand!=='Otra marca').map((p,i)=>Object.assign({id:'motor-'+i,kind:'motor',grade:'',cents:0},p));
    const filters = ['filtroAceite','aire','cabina'].map(kind=>({id:'filtro-'+kind,kind,brand:'',line:kinds[kind],tech:'',grade:'',cents:0}));
    return motor.concat(filters,...[['auto',automatic],['manual',manual]].map(([kind,rows])=>rows.map(([brand,line,grade,source],i)=>({id:kind+'-'+i,kind,brand,line,grade,source,tech:'',cents:0}))));
  }
  const base=baseCatalog();
  function catalog(state){const m=new Map(base.map(p=>[p.id,p]));state.products.forEach(p=>m.set(p.id,p));return Array.from(m.values());}
  function stateEmpty(){return {version:2,visits:[],products:[],stock:{},settings:Object.assign({},defaults)};}
  function service(kind='motor'){return {kind,product:'',brand:'',line:'',tech:'',grade:'',qty:'',units:1,cents:0,interval:0,dueDate:'',filters:[]};}
  function visit(){return {id:uid(),date:today(),plate:'',name:'',phone:'',make:'',model:'',year:'',fuel:'',engine:'',km:0,use:'Normal',employee:'',notes:'',inspection:{},warrantyDate:'',coverage:'',services:[],filterCents:0,labor:0,payments:[]};}
  function suggested(tech,severe,pct){
    const t=norm(tech);
    const normal=t.includes('SEMI')?7500:t.includes('SINT')?10000:t.includes('MINERAL')?5000:0;
    return Math.round(normal*(severe?pct/100:1));
  }
  const amount = v => sum(v.services,s=>Math.round(s.units*s.cents))+v.filterCents+v.labor;
  const received = v => sum(v.payments,p=>p.cents);
  const due = v => Math.max(0,amount(v)-received(v));
  const productLabel=s=>[s.brand,s.line].filter(Boolean).join(' ')||kinds[s.kind];
  function legacy(row,excel1904=false){
    const v=visit(), s=service();
    v.date=isoDate(row.date,excel1904); v.plate=plate(row.plate==='-'?'':row.plate); v.km=integer(row.currentKm);
    if(!v.date || !Number.isFinite(v.km)) throw Error('fecha o kilometraje ilegible');
    const interval=integer(row.duration), next=integer(row.nextKm);
    if(Number.isFinite(next) && next<v.km) throw Error('el próximo kilometraje es menor al actual');
    s.interval=Number.isFinite(next)?next-v.km:interval;
    if(!Number.isFinite(s.interval)) throw Error('falta el recorrido o el próximo kilometraje');
    s.brand=clean(row.brand); s.line=clean(row.line); s.tech=clean(row.technology||row.classification);
    s.grade=clean(row.grade); s.qty=clean(row.quantity);
    s.filters=['Aceite','Aire','Cabina'].filter((_,i)=>[row.filterOil,row.filterAir,row.filterCabin].map(x=>x===true||['SI','1','TRUE','X'].includes(norm(x)))[i]);
    v.services=[s]; if(row.id) v.id=clean(row.id); return v;
  }
  // An old workbook has no IDs. Count equal rows as a multiset to preserve actual repeated visits.
  function oldSignature(v){
    if(v.services.length!==1||v.services[0].kind!=='motor') return '';
    const s=v.services[0];
    return JSON.stringify([v.date,plate(v.plate),v.km,s.interval,norm(s.brand),norm(s.line),norm(s.tech),norm(s.grade),norm(s.qty),s.filters.slice().sort()]);
  }
  function merge(visits,incoming){
    const ids=new Set(visits.map(v=>v.id)), counts=new Map(), seen=new Map(), additions=[];
    visits.forEach(v=>{const k=oldSignature(v);counts.set(k,(counts.get(k)||0)+1);});
    for(const row of incoming){
      const v=row.visit;
      if(ids.has(v.id)) continue;
      if(row.legacy){
        const k=oldSignature(v), n=(seen.get(k)||0)+1; seen.set(k,n);
        if(n<=(counts.get(k)||0)) continue;
      }
      ids.add(v.id); additions.push(v);
    }
    return additions;
  }
  const safeInt=n=>Number.isSafeInteger(n)&&n>=0;
  function validateVisit(v) {
    if(!v||typeof v!=='object'||!clean(v.id)||!isoDate(v.date)||v.date!==isoDate(v.date)||!safeInt(v.km)||!Array.isArray(v.services)||!v.services.length) throw Error('registro sin identificación, fecha, odómetro o servicios válidos');
    for(const key of ['id','plate','name','phone','make','model','year','fuel','engine','employee','notes','use','coverage','warrantyDate']) if(typeof v[key]!=='string') throw Error('campo de visita no válido');
    if(v.warrantyDate && !isoDate(v.warrantyDate)) throw Error('fecha de garantía no válida');
    if(!safeInt(v.labor)||!safeInt(v.filterCents)||!Array.isArray(v.payments)||!v.inspection||typeof v.inspection!=='object'||Array.isArray(v.inspection)) throw Error('cobro o inspección no válidos');
    for(const s of v.services){
      if(!Object.prototype.hasOwnProperty.call(kinds,s.kind)||!safeInt(s.interval)||!safeInt(s.cents)||!Number.isFinite(s.units)||s.units<=0||!Array.isArray(s.filters)||s.filters.some(f=>!['Aceite','Aire','Cabina'].includes(f))) throw Error('servicio o importe no válido');
      for(const key of ['product','brand','line','tech','grade','qty','dueDate']) if(typeof s[key]!=='string') throw Error('producto no válido');
      if(s.dueDate && !isoDate(s.dueDate)) throw Error('fecha del próximo servicio no válida');
    }
    for(const p of v.payments) if(!payMethods.includes(p.method)||!safeInt(p.cents)||!isoDate(p.date)||p.date!==isoDate(p.date)) throw Error('movimiento de pago no válido');
    if(!safeInt(amount(v))||received(v)>amount(v)) throw Error('los pagos exceden el total del servicio');
    return v;
  }
  function validateState(raw){
    if(!raw||raw.version!==2||!Array.isArray(raw.visits)||!Array.isArray(raw.products)||!raw.settings||!raw.stock||typeof raw.stock!=='object'||Array.isArray(raw.stock)) throw Error('el archivo no es un respaldo de VC Taller');
    const ids=new Set(); for(const v of raw.visits){validateVisit(v);if(ids.has(v.id))throw Error('ID de visita repetido');ids.add(v.id);}
    const productIds=new Set();
    for(const p of raw.products){if(!p||!/^[-\w]+$/.test(p.id)||productIds.has(p.id)||!Object.keys(kinds).includes(p.kind)||typeof p.brand!=='string'||typeof p.line!=='string'||typeof p.grade!=='string'||typeof p.tech!=='string'||!safeInt(p.cents)) throw Error('catálogo inválido'); productIds.add(p.id);}
    const cfg=Object.assign({},defaults,raw.settings);
    for(const k of ['workshop','phone','address','map','lastBackup']) if(typeof cfg[k]!=='string') throw Error('datos del taller inválidos');
    if(!Number.isInteger(cfg.severePercent)||cfg.severePercent<1||cfg.severePercent>100||!safeInt(cfg.rewardEvery)||!safeInt(cfg.inactiveMonths)||cfg.inactiveMonths<1||typeof cfg.stockEnabled!=='boolean')throw Error('ajustes inválidos');
    for(const [key,b] of Object.entries(raw.stock)) if(!/^[-\w]+$/.test(key)||!b||!Number.isFinite(b.base)||!Number.isFinite(b.min)||b.min<0)throw Error('stock inválido');
    return Object.assign(stateEmpty(),raw,{settings:cfg});
  }
  function analyses(visits,now=today()){
    const groups=new Map(), out=new Map();
    for(const v of visits){const key=v.plate||'#'+v.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(v);}
    for(const list of groups.values()){
      const dated=list.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.km-b.km);
      const points=[];
      for(const v of dated){const p=points[points.length-1];if(p&&v.date===p.date){p.km=Math.max(v.km,p.km);}else{points.push({date:v.date,km:v.km});}}
      let rise=0,days=0;
      for(let i=1;i<points.length;i++){const delta=points[i].km-points[i-1].km;if(delta<0){rise=0;days=0;continue;}rise+=delta;days+=dayNum(points[i].date)-dayNum(points[i-1].date);}
      const rate=days?rise/days:200, last=points[points.length-1], est=last.km+Math.max(0,dayNum(now)-dayNum(last.date))*rate, done=new Set();
      for(const v of dated.slice().reverse()){
        const statuses=v.services.map(s=>{
          const byKm=s.interval>0, remaining=byKm?Math.round(v.km+s.interval-est):null;
          const daysLeft=s.dueDate?dayNum(s.dueDate)-dayNum(now):null;
          let key='ok';
          if(done.has(s.kind)) key='past';
          else if(!byKm&&daysLeft===null) key='none';
          else if((byKm&&remaining<=0)||(daysLeft!==null&&daysLeft<=0))key='overdue';
          else if((byKm&&remaining<=400)||(daysLeft!==null&&daysLeft<=3))key='urgent';
          else if((byKm&&remaining<=1000)||(daysLeft!==null&&daysLeft<=7))key='soon';
          return {s,key,remaining,daysLeft,rate,measured:days>0};
        });
        v.services.forEach(s=>{done.add(s.kind); if(s.kind==='motor'){if(s.filters.includes('Aire'))done.add('aire');if(s.filters.includes('Cabina'))done.add('cabina');if(s.filters.includes('Aceite'))done.add('filtroAceite');}});
        statuses.sort((a,b)=>levels.indexOf(a.key)-levels.indexOf(b.key)||(a.remaining??Infinity)-(b.remaining??Infinity)); out.set(v.id,statuses);
      }
    }
    return out;
  }
  function consumed(visits,id){
    const checked={'filtro-filtroAceite':'Aceite','filtro-aire':'Aire','filtro-cabina':'Cabina'}[id];
    return sum(visits,v=>{
      const direct=sum(v.services,s=>s.product===id?s.units:0);
      if(!checked||v.services.some(s=>'filtro-'+s.kind===id))return direct;
      return direct+sum(v.services,s=>s.kind==='motor'&&s.filters.includes(checked)?1:0);
    });
  }
  window.VC={kinds,payMethods,conditions,statusLabels,levels,defaults,clean,norm,clone,uid,today,dayNum,dayText,isoDate,plate,validPlate,integer,decimal,km,money,sum,contactNumber,catalog,stateEmpty,service,visit,suggested,amount,received,due,productLabel,legacy,merge,validateVisit,validateState,analyses,consumed};
})();

