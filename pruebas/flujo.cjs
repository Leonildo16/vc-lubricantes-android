// Ejecutar con Node, Playwright y un navegador Chromium. El argumento es un XLSX de la versión original.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assets=path.resolve(__dirname,'../app/src/main/assets');
const sample=process.argv[2];if(!sample)throw Error('Indica el Excel anterior que se desea verificar.');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'vc-prueba-'));
const mime={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.ttf':'font/ttf','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const file=path.resolve(assets,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!file.startsWith(assets+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
const log=msg=>console.log('OK '+msg);
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--disable-background-networking','--disable-component-update','--no-first-run']});
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  async function session(){
    const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,locale:'es-PE',colorScheme:'light'});
    const page=await ctx.newPage();page.setDefaultTimeout(9000);
    page.on('pageerror',e=>console.log('ERROR JS '+e.message));
    await page.goto(url);await page.waitForFunction(()=>window.VCUI&&VCUI.ready);return {page,ctx};
  }
  async function menu(page,act){await page.click('#menuBtn');await page.click('#menu [data-action="'+act+'"]');}
  async function importSheet(page,file,yes){
    const pick=page.waitForEvent('filechooser');await menu(page,'importExcel');await(await pick).setFiles(file);
    await page.waitForFunction(()=>['Importar Excel','No se importó el archivo'].includes(document.getElementById('dialogTitle').textContent));
    const message=await page.locator('#dialogBody').innerText();
    if(message.includes('se conserva'))throw Error('Falló la importación: '+message);
    if(yes)await page.click('#dialogApply');else await page.click('#dialogClose');return message;
  }
  async function download(page,trigger,name){const wait=page.waitForEvent('download');await trigger();const f=await wait;const file=path.join(temp,name);await f.saveAs(file);return file;}
  const visits=page=>page.evaluate(()=>VCUI.state.visits);
  try{
    const {page,ctx}=await session();
    assert.equal(await page.locator('#home').isVisible(),true);
    await page.click('#nightMode');await page.reload();await page.waitForFunction(()=>VCUI.ready);assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await page.click('#dayMode');if(process.env.VC_SHOTS)await page.screenshot({path:path.join(process.env.VC_SHOTS,'inicio-claro.png')});
    log('tema persistente e inicio móvil');
    const imported=await importSheet(page,sample,true);await page.waitForFunction(()=>VCUI.state.visits.length>0);
    const before=await visits(page);assert(before.every(v=>v.services[0].kind==='motor'));
    const repeated=await importSheet(page,sample,false);assert.match(repeated,/0 para agregar/);assert.equal((await visits(page)).length,before.length);log('Excel anterior e importación repetida, '+imported.split('.')[0]);
    const day=await page.evaluate(()=>VC.today()), past=await page.evaluate(()=>new Date((VC.dayNum(VC.today())-10)*86400000).toISOString().slice(0,10));
    await page.click('#history [data-action="new"]');await page.fill('#plate','q9a321');await page.fill('#date',past);await page.fill('#odometer','50000');await page.fill('#clientName','Cliente QA');await page.fill('#phone','999111222');await page.fill('#employee','Mecánica QA');
    const l0=page.locator('[data-index="0"]'),l1=page.locator('[data-index="1"]');
    await l0.locator('[data-line-field="product"]').selectOption({label:'Castrol · Edge · Full sintético'});
    await l0.locator('[data-line-field="grade"]').fill('5W-30');await l0.locator('[data-line-field="cents"]').fill('90');
    await page.selectOption('#usage','Severo');assert.equal(await l0.locator('[data-line-field="interval"]').inputValue(),'7500');
    await l0.locator('[data-filter="Aceite"]').check();await page.click('#addLine');await l1.locator('[data-line-field="kind"]').selectOption('manual');await l1.locator('[data-line-field="product"]').selectOption('manual-0');await l1.locator('[data-line-field="interval"]').fill('40000');await l1.locator('[data-line-field="cents"]').fill('40');await page.fill('#labor','20');
    await page.selectOption('#pay','Fiado');await page.fill('#deposit','30');
    assert.equal(await page.locator('#cardOutput img').count(),0);
    await page.click('#registerBtn');await page.waitForSelector('#cardOutput img');let data=await visits(page);const v=data.find(r=>r.plate==='Q9A-321');assert(v);assert.equal(v.services.length,2);assert.equal(v.services[1].grade,'75W-85 · API GL-4');assert.equal(v.payments[0].cents,3000);
    const png=await download(page,()=>page.click('#saveCard'),'tarjeta.png');assert.equal(fs.readFileSync(png).subarray(1,4).toString(),'PNG');
    log('una sola visita con motor y caja manual, cobros y tarjeta PNG posterior al registro');
    await page.click('.bottom [data-go="business"]');await page.click('[data-action="collect"][data-id="'+v.id+'"]');await page.fill('#receiptAmount','20');await page.selectOption('#receiptMethod','Yape');await page.click('#receiptForm button');await page.waitForFunction(id=>VCUI.state.visits.find(v=>v.id===id).payments.length===2,v.id);
    await page.click('.bottom [data-go="history"]');await page.click('button[data-action="edit"][data-id="'+v.id+'"]');await page.fill('#employee','Técnica QA');await page.click('#registerBtn');await page.waitForSelector('#cardOutput img');assert.equal((await visits(page)).length,before.length+1);assert.equal((await visits(page)).find(x=>x.id===v.id).employee,'Técnica QA');
    await page.click('.bottom [data-go="entry"]');await page.fill('#plate','Q9A321');await page.click('#repeatBtn');assert.equal(await page.inputValue('#clientName'),'Cliente QA');await page.fill('#odometer','51000');await page.fill('#date',day);await l1.locator('[data-line-field="kind"]').selectOption('auto');await l1.locator('[data-line-field="product"]').selectOption('auto-5');await l1.locator('[data-line-field="interval"]').fill('50000');await page.click('#registerBtn');await page.waitForSelector('#cardOutput img');
    const measured=await page.evaluate(()=>{const v=VCUI.state.visits.find(v=>v.plate==='Q9A-321'&&v.date===VC.today());const s=VCUI.stats().get(v.id)[0];return [s.rate,s.measured,v.services[1].brand];});assert.deepEqual(measured,[100,true,'Piston Lubes']);log('edición, abono, repetición de servicio, caja automática y km reales');
    await page.click('.bottom [data-go="history"]');await page.fill('#query','q9a321');assert.equal(await page.locator('#historyList .record').count(),2);const phone=await page.locator('#historyList a').first().getAttribute('href');assert(phone.startsWith('https://wa.me/51999111222?text='));
    const file=await download(page,()=>menu(page,'exportExcel'),'registro.xlsx'),backup=await download(page,()=>menu(page,'backup'),'copia.json');
    const equal=(rows)=>rows.sort((a,b)=>a.id.localeCompare(b.id));
    const now=equal(await visits(page));
    const second=await session();await importSheet(second.page,file,true);await second.page.waitForFunction(n=>VCUI.state.visits.length===n,now.length);
    assert.deepEqual(equal(await visits(second.page)),now);log('exportación e importación conservan todos los datos y los ID');
    const pick=second.page.waitForEvent('filechooser');await menu(second.page,'restore');await(await pick).setFiles(backup);await second.page.click('#dialogApply');await second.page.waitForSelector('#home:not([hidden])');assert.deepEqual(equal(await visits(second.page)),now);
    const bad=path.join(temp,'otro.xlsx');fs.writeFileSync(bad,'archivo inválido');
    const invalid=second.page.waitForEvent('filechooser');await menu(second.page,'importExcel');await(await invalid).setFiles(bad);await second.page.waitForFunction(()=>document.querySelector('#dialogTitle').textContent==='No se importó el archivo');assert.deepEqual(equal(await visits(second.page)),now);await second.page.click('#dialogClose');log('restauración JSON y rechazo de archivo inválido conservando el historial');
    await second.page.evaluate(()=>navigator.serviceWorker.ready);await second.ctx.setOffline(true);await second.page.reload();await second.page.waitForFunction(()=>VCUI.ready);assert.equal((await visits(second.page)).length,now.length);log('reapertura sin conexión');
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);assert(!overflow);
    await ctx.close();await second.ctx.close();
  }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});

