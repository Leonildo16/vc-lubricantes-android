(function portable(){
  const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
  const assets=path.join(__dirname,'../app/src/main/assets');
  const file=name=>fs.readFileSync(path.join(assets,name),'utf8');
  const data=(name,type)=>'data:'+type+';base64,'+fs.readFileSync(path.join(assets,name)).toString('base64');
  const hash=body=>"'sha256-"+crypto.createHash('sha256').update(body).digest('base64')+"'";
  const css=file('taller.css').replace(/\r\n/g,'\n').replace(/url\((fonts\/[^)]+)\)/g,(_,font)=>`url("${data(font,'font/ttf')}")`);
  const hashes=[];
  let page=file('index.html').replace(/<link rel="manifest"[^>]+>/,'')
    .replace(/href="icons\/icon-96.png"/,'href="'+data('icons/icon-96.png','image/png')+'"')
    .replace(/src="icons\/icon-96.png"/,'src="'+data('icons/icon-96.png','image/png')+'"')
    .replace('<link rel="stylesheet" href="taller.css">',()=>'<style>'+css+'</style>');
  // Preserve the ordered, deferred execution of the Android page in a single local file.
  const scripts=[];
  page=page.replace(/<script defer src="([^"]+)"><\/script>/g,(_,name)=>{
    let source=file(name).replace(/\r\n?/g,'\n').replace(/<\/script/gi,'<\\/script');
    if(name==='taller.js')source=source.replace("if(!window.AndroidBridge&&'serviceWorker' in navigator","if(false&&'serviceWorker' in navigator");
    hashes.push(hash(source));scripts.push('<script>'+source+'</script>');return '';
  });
  page=page.replace('</body>',()=>scripts.join('\n')+'</body>').replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]+/,()=>`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${hashes.join(' ')}; style-src ${hash(css)}; img-src data: blob:; font-src data:; object-src 'none'; base-uri 'none'; form-action 'none'`);
  const out=process.argv[2]||path.resolve(__dirname,'../../VC-Taller-PC.html');fs.writeFileSync(out,page);console.log(path.basename(out),fs.statSync(out).size);
})();
