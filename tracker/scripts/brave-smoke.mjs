import { mkdtemp, readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
const profile=await mkdtemp('/tmp/internetreceipt-brave-');
const extension=resolve('tracker/.output/chrome-mv3');
const review=process.env.IR_REVIEW_DIR??'/tmp';
await mkdir(review,{recursive:true});
const server=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html'});res.end('<html><title>Synthetic test page</title><body>Local synthetic test</body></html>');});
await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});
const port=server.address().port;
const brave=spawn(process.env.IR_BROWSER??'/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',[
  '--headless=new','--user-data-dir='+profile,'--remote-debugging-port=0','--no-first-run','--no-default-browser-check',
  '--log-net-log='+profile+'/netlog.json','--disable-background-networking','--disable-component-update','--disable-sync','--disable-default-apps','--no-proxy-server',
  '--host-resolver-rules=MAP example.com 127.0.0.1, MAP example.org 127.0.0.1, MAP example.net 127.0.0.1, MAP example.edu 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE localhost',
  '--disable-extensions-except='+extension,'--load-extension='+extension,'about:blank'
],{stdio:'ignore'});
let ws;
try{
  let endpoint;
  for(let i=0;i<80;i++){try{endpoint=(await readFile(profile+'/DevToolsActivePort','utf8')).trim().split('\n');break;}catch{await wait(200);}}
  if(!endpoint)throw Error('Brave debugging endpoint unavailable');
  ws=new WebSocket('ws://127.0.0.1:'+endpoint[0]+endpoint[1]);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let sequence=0;const requests=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&requests.has(m.id)){const [r,j]=requests.get(m.id);requests.delete(m.id);m.error?j(Error(m.error.message)):r(m.result);}};
  const cdp=(method,params={},sessionId)=>new Promise((r,j)=>{const id=++sequence;requests.set(id,[r,j]);ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));});
  let opts;
  for(let i=0;i<60;i++){const {targetInfos}=await cdp('Target.getTargets');opts=targetInfos.find(t=>t.type==='page'&&t.url.startsWith('chrome-extension://')&&t.url.endsWith('/options.html'));if(opts)break;await wait(250);}
  if(!opts)throw Error('Welcome page did not open');
  const root=opts.url.replace(/options.html$/,'');
  const attach=async targetId=>(await cdp('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  const session=await attach(opts.targetId);
  const evalPage=async(expression,s=session)=>(await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s)).result.value;
  const send=command=>evalPage('chrome.runtime.sendMessage('+JSON.stringify(command)+')');
  let report;
  for(let i=0;i<30;i++){report=await send({kind:'read'});if(report?.ok)break;await wait(250);}
  console.log('read before consent',JSON.stringify(report?.ok?{status:report.report.status,day:report.report.day}:report));
  if(report?.report?.status!=='off')throw Error('Off state missing');
  let welcome=false;
  for(let i=0;i<20;i++){welcome=(await evalPage('document.body.innerText')).includes('Start tracking');if(welcome)break;await wait(200);}
  if(!welcome)throw Error('Welcome not rendered');
  console.log('welcome visible',welcome);
  const assertDropdown=async surface=>{
    const info=await evalPage(`(()=>{const select=document.querySelector('select');const icon=select?.parentElement.querySelector('svg.select-chevron');if(!select||!icon)return null;const style=getComputedStyle(select);select.focus();const focus=getComputedStyle(select);return {appearance:style.appearance,paddingEnd:style.paddingInlineEnd,paddingStart:style.paddingInlineStart,radius:style.borderRadius,height:select.getBoundingClientRect().height,width:select.getBoundingClientRect().width,chevron:icon.getBoundingClientRect().width,outline:focus.outlineWidth,offset:focus.outlineOffset};})()`);
    if(!info||info.appearance!=='none'||info.paddingEnd!=='42px'||info.paddingStart!=='14px'||info.radius!=='6px'||info.height<44||(surface!=='reporting date'&&info.width!==176)||info.chevron!==18||info.outline!=='2px'||info.offset!=='-2px')throw Error('Shared dropdown styling failed on '+surface+': '+JSON.stringify(info));
    console.log('approved dropdown',surface,JSON.stringify(info));
  };
  await assertDropdown('welcome');

  const incognito=await evalPage('new Promise(r=>chrome.extension.isAllowedIncognitoAccess(r))');
  if(incognito!==false)throw Error('Private-window access unexpectedly enabled');
  console.log('private-window access',incognito);
  await evalPage('Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Start tracking")?.click()');
  let start;
  for(let i=0;i<20;i++){await wait(150);start=await send({kind:'read'});if(start?.report?.status==='on')break;}
  if(start?.report?.status!=='on')throw Error('Start failed');
  console.log('activated',start.report.status);
  if(!start.report.badge)throw Error('New tracking consent should enable the badge');
  // The baseline smoke trace isolates the existing recorder with the optional display disabled.
  if(!(await send({kind:'badgePreference',enabled:false})).ok)throw Error('Could not disable badge for the baseline trace');
  const {targetId}=await cdp('Target.createTarget',{url:'http://example.com:'+port+'/CANARY_PATH?secret=CANARY_QUERY'});
  await cdp('Target.activateTarget',{targetId});await wait(2200);
  const readSite=async(host,id)=>{
    let activity='checking';
    for(let attempt=0;attempt<9;attempt++){
      if(attempt===0||attempt===4){await cdp('Target.activateTarget',{targetId:id});const page=await attach(id);await cdp('Page.bringToFront',{},page);await wait(300);}
      const r=await send({kind:'read'});if(r?.report?.day?.sites?.[host]?.ms>0)return r;
      activity=r?.report?.activity??'checking';
      // A prolonged test session can leave the physical host beyond the three-minute idle threshold.
      // A longer explicitly selected idle threshold in this disposable profile preserves the real API check.
      if(attempt===3&&activity==='idle'&&r.report.idle===180){await send({kind:'estimate',idle:600,audio:true});console.log('test profile selected 10-minute idle interval');}
      await wait(1000);
    }throw Error('No accepted synthetic foreground interval for '+host+'; activity '+activity);
  };
  const active=await readSite('example.com',targetId);
  console.log('synthetic foreground',JSON.stringify(active?.ok?{status:active.report.status,day:active.report.day?{sites:active.report.day.sites,opens:active.report.day.opens,partial:active.report.day.partial}:null}:active));
  // No service-worker debugger attachment. Allow MV3 to suspend naturally.
  const startWait=Date.now();
  await wait(process.env.IR_QUICK==='1'?1000:36000);
  const suspended=!(await cdp('Target.getTargets')).targetInfos.some(t=>t.type==='service_worker'&&t.url.startsWith(root));
  const wake=await send({kind:'read'});
  const elapsed=Date.now()-startWait;
  const observed=wake.report?.day?.sites?.['example.com']?.ms??0;
  const previous=active.report?.day?.sites?.['example.com']?.ms??0;
  console.log('natural suspension',JSON.stringify({suspended,elapsed,added:observed-previous}));
  for(const host of ['example.org','example.net','example.edu']){
    const {targetId:synthetic}=await cdp('Target.createTarget',{url:'http://'+host+':'+port+'/CANARY_PATH'});
    await cdp('Target.activateTarget',{targetId:synthetic});
    await wait(1300);
    await readSite(host,synthetic);
  }
  await cdp('Target.activateTarget',{targetId:opts.targetId});
  await cdp('Emulation.setDeviceMetricsOverride',{width:1080,height:850,deviceScaleFactor:1,mobile:false},session);
  await evalPage('window.dispatchEvent(new Event("focus"))');await wait(500);
  const click=label=>evalPage('Array.from(document.querySelectorAll("button")).find(b=>b.textContent.includes('+JSON.stringify(label)+'))?.click()');
  const screenshot=async(name,s=session)=>writeFile(review+'/'+name+'.png',Buffer.from((await cdp('Page.captureScreenshot',{format:'png'},s)).data,'base64'));
  if(!await evalPage('!!document.querySelector(".overview-grid") && !!document.querySelector("input[type=date]")'))throw Error('Overview or date navigation missing');
  await evalPage('window.scrollTo(0,0)');
  await screenshot('internetreceipt-phase3-overview');
  await evalPage(`document.querySelector('input[name=period][type=radio]:last-of-type')?.focus()`);
  await evalPage(`document.querySelectorAll('input[name=period]')[1]?.click()`);await wait(350);
  if(!await evalPage('!!document.querySelector(".ticks-week")'))throw Error('Week view missing');
  await screenshot('internetreceipt-phase3-week');
  await evalPage(`document.querySelectorAll('input[name=period]')[0]?.click()`);await wait(350);
  await click('Today');await wait(250);
  await click('Settings');await wait(300);
  await assertDropdown('settings');
  await evalPage('window.scrollTo(0,0)');
  await screenshot('internetreceipt-private-settings-dropdown');
  await evalPage('Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Receipt")?.click()');
  await wait(300);
  await screenshot('internetreceipt-private-receipt');
  await cdp('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:false},session);
  await wait(100);
  if(!await evalPage('document.documentElement.scrollWidth<=innerWidth'))throw Error('Narrow receipt overflow');
  await screenshot('internetreceipt-phase3-mobile');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1080,height:850,deviceScaleFactor:1,mobile:false},session);
  await click('Make a shareable receipt');
  for(let attempt=0;attempt<30;attempt++){if(await evalPage('document.querySelector(".print-preview")?.naturalWidth===1080'))break;await wait(200);}
  const image=await evalPage('({width:document.querySelector(".print-preview")?.naturalWidth,height:document.querySelector(".print-preview")?.naturalHeight,body:document.body.innerText.includes("example.com")})');
  console.log('numbers only preview',JSON.stringify(image));
  if(image.width!==1080||image.height!==1350||image.body)throw Error('Numbers-only preview incorrect: '+await evalPage('document.body.innerText'));
  await screenshot('internetreceipt-private-preview');
  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:profile});
  // The CSP denies fetch(), including arbitrary extension connections. A user click
  // downloads the already-approved blob through an ordinary local link.
  await click('Save PNG');
  await wait(500);
  const png=await readFile(profile+'/internetreceipt-'+wake.report.today+'-day.png');
  if(png.readUInt32BE(16)!==1080||png.readUInt32BE(20)!==1350)throw Error('Saved PNG dimensions differ');
  console.log('saved PNG',png.length,'bytes');

  const raw=await evalPage(`new Promise((resolve,reject)=>{const r=indexedDB.open('internetreceipt-private');r.onsuccess=()=>{const db=r.result;const tx=db.transaction('sealed');const store=tx.objectStore('sealed');const keys=store.getAllKeys(), values=store.getAll();tx.oncomplete=()=>{db.close();const text=JSON.stringify([keys.result,values.result],(k,v)=>v instanceof ArrayBuffer?new TextDecoder().decode(v):v);resolve({keys:keys.result.length,sensitive:text.includes('example.com')||text.includes('CANARY_PATH')||text.includes('CANARY_QUERY'),extractable:values.result.find(x=>x instanceof CryptoKey)?.extractable})};tx.onerror=reject};r.onerror=reject})`);
  const local=await evalPage('chrome.storage.local.get(null)');
  const volatile=await evalPage('chrome.storage.session.get(null)');
  console.log('raw storage audit',JSON.stringify({raw,localKeys:Object.keys(local),sessionKeys:Object.keys(volatile)}));
  const integerId=id=>Number.isInteger(id)&&id>=0;
  const allowedSession=['nonce','badgeTab','selfTabs','regularWindows'];
  const validIds=key=>!Object.hasOwn(volatile,key)||Array.isArray(volatile[key])&&volatile[key].length<=64&&volatile[key].every(integerId);
  if(raw.sensitive||raw.extractable||Object.keys(local).join()!=='permit'||local.permit!==true||
    !Object.keys(volatile).every(key=>allowedSession.includes(key))||!(/^[a-f0-9-]{36}$/).test(volatile.nonce)||
    Object.hasOwn(volatile,'badgeTab')&&!integerId(volatile.badgeTab)||!validIds('selfTabs')||!validIds('regularWindows'))
    throw Error('Storage boundary failed');
  const opened=await evalPage('chrome.action.openPopup().then(()=>true,e=>String(e.message))');
  if(opened!==true)throw Error('Actual toolbar popup did not open: '+opened);
  let popup;
  for(let i=0;i<20;i++){
    popup=(await cdp('Target.getTargets')).targetInfos.find(t=>t.url===root+'popup.html');
    if(popup)break;
    await wait(150);
  }
  if(!popup)throw Error('Actual popup target unavailable');
  const popupSession=await attach(popup.targetId);
  await wait(500);
  const metrics=await evalPage(`(()=>{const receipt=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('View receipt'));return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,mainWidth:document.querySelector('main')?.getBoundingClientRect().width,rows:document.querySelectorAll('.sites li').length,receiptBottom:receipt?.getBoundingClientRect().bottom}})()`,popupSession);
  console.log('actual toolbar popup',JSON.stringify(metrics));
  if(metrics.width!==376||metrics.mainWidth!==376||metrics.scrollWidth>376||metrics.height>560||metrics.rows!==4||metrics.receiptBottom>metrics.height)throw Error('Actual toolbar popup layout regressed');
  await screenshot('internetreceipt-private-popup',popupSession);
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]},popupSession);
  await wait(200);
  await screenshot('internetreceipt-private-popup-light',popupSession);
  await cdp('Emulation.setEmulatedMedia',{features:[]},popupSession);
  await evalPage(`document.querySelector('button[aria-label="Open settings"]').click()`,popupSession);
  let settingsTarget;
  for(let i=0;i<20;i++){
    settingsTarget=(await cdp('Target.getTargets')).targetInfos.find(t=>t.url===root+'options.html#settings');
    if(settingsTarget)break;
    await wait(150);
  }
  if(!settingsTarget)throw Error('Popup settings shortcut failed');
  const settingsSession=await attach(settingsTarget.targetId);
  await wait(300);
  if(!await evalPage('!!document.querySelector(".settings h1")',settingsSession))throw Error('Settings shortcut did not render Settings');
  await cdp('Target.closeTarget',{targetId:settingsTarget.targetId});
  if((await cdp('Target.getTargets')).targetInfos.some(t=>t.targetId===popup.targetId))await cdp('Target.closeTarget',{targetId:popup.targetId});
  await cdp('Target.activateTarget',{targetId:opts.targetId});
  const p=await send({kind:'pause'});console.log('paused',p?.report?.status);
  await wait(250);
  if(await evalPage('!!document.querySelector(".print-preview")'))throw Error('Preview invalidation failed');
  if(p?.report?.status!=='paused')throw Error('Pause failed');
  const paused=await send({kind:'read'});
  if(paused.report.day&&Object.keys(paused.report.day.sites).some(k=>k.includes('CANARY')))throw Error('Raw URL canary exposed');
  // Create a synthetic historical trace in this disposable paused test profile only.
  // The production bundle cannot seed demo activity. Write authenticated records using the same
  // encrypted envelope to exercise real projections without waiting several calendar days.
  await cdp('Emulation.setDeviceMetricsOverride',{width:1080,height:1050,deviceScaleFactor:1,mobile:false},session);
  const seeded=await evalPage(`(async()=>{
    const db=await new Promise((r,j)=>{const q=indexedDB.open('internetreceipt-private');q.onsuccess=()=>r(q.result);q.onerror=j});
    const req=q=>new Promise((r,j)=>{q.onsuccess=()=>r(q.result);q.onerror=j});
    const read=db.transaction('sealed').objectStore('sealed');
    const [key,meta,control]=await Promise.all(['key','meta','control'].map(k=>req(read.get(k))));
    const aad=id=>new TextEncoder().encode('InternetReceipt:1:'+id);
    const state=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:control.iv,additionalData:aad('control'),tagLength:128},key,control.bytes)));
    const seal=async(id,value)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,bytes:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id),tagLength:128},key,new TextEncoder().encode(JSON.stringify(value)))}};
    const current=new Date(${JSON.stringify(paused.report.today)}+'T00:00:00Z');current.setUTCDate(current.getUTCDate()-((current.getUTCDay()+6)%7)-7);
    const entries=[];
    for(let i=0;i<7;i++){
      const date=current.toISOString().slice(0,10),id=crypto.randomUUID(),active=i<3;
      const sites=active?{'example.com':{ms:1200000,visits:3},'example.org':{ms:600000,visits:2},'example.net':{ms:600000,visits:1}}:{};
      const buckets=Array(96).fill(0);if(active)for(let j=48;j<52;j++)buckets[j]=600000;
      const day={date,version:state.version,sites,buckets,coverage:Array(96).fill(true),opens:active?31:0,closes:active?25:0,audio:0,longest:active?600000:0,partial:false,cutoff:current.getTime()+43200000};
      state.refs[date]=id;entries.push([id,await seal('day:'+id,day)]);current.setUTCDate(current.getUTCDate()+1);
    }
    state.generation++;entries.push(['control',await seal('control',state)],['meta',{schema:1,revision:meta.revision+1}]);
    await new Promise((r,j)=>{const tx=db.transaction('sealed','readwrite');tx.oncomplete=r;tx.onerror=j;for(const [id,value] of entries)tx.objectStore('sealed').put(value,id)});
    db.close();return true;
  })()`);
  if(!seeded)throw Error('Synthetic historical record setup failed');
  await evalPage('window.dispatchEvent(new Event("focus"))');await wait(350);
  if(!await evalPage('chrome.action.openPopup().then(()=>true,()=>false)'))throw Error('Recap toolbar popup failed');
  let recapPopup;
  for(let i=0;i<20;i++){recapPopup=(await cdp('Target.getTargets')).targetInfos.find(t=>t.url===root+'popup.html');if(recapPopup)break;await wait(150);}
  if(!recapPopup)throw Error('Recap popup target unavailable');
  const recapPopupSession=await attach(recapPopup.targetId);
  await wait(350);
  if(await evalPage('!!document.querySelector(".popup-links")',recapPopupSession))throw Error('Removed popup shortcuts reappeared');
  await cdp('Target.closeTarget',{targetId:recapPopup.targetId});
  await cdp('Target.activateTarget',{targetId:opts.targetId});
  await click('Overview');await wait(200);await click('Last week’s recap is ready');await wait(400);
  for(let i=1;i<=4;i++){
    const body=await evalPage('document.body.innerText');
    if(!body.includes('0'+i+' / 04'))throw Error('Weekly scene '+i+' missing: '+body);
    if(i===3&&!body.includes('The Tab Collector'))throw Error('Character evidence missing');
    await screenshot('internetreceipt-phase3-weekly-'+i);
    if(i<4){await click('Next');await wait(100);}
  }
  await click('Make a shareable receipt');
  for(let attempt=0;attempt<30;attempt++){if(await evalPage('document.querySelector(".print-preview")?.naturalWidth===1080'))break;await wait(200);}
  const weeklyImage=await evalPage('({width:document.querySelector(".print-preview")?.naturalWidth,height:document.querySelector(".print-preview")?.naturalHeight,hasName:document.body.innerText.includes("example.com")})');
  if(weeklyImage.width!==1080||weeklyImage.height!==1350||weeklyImage.hasName)throw Error('Weekly safe preview missing');
  console.log('weekly recap scenes and Numbers only preview verified');
  await click('Settings');await wait(200);
  await click('Appearance & voice');await wait(100);
  const appearanceCheck=await evalPage(`(()=>{const s=[...document.querySelectorAll('select')];return s.some(x=>x.value==='system')&&s.some(x=>x.value==='funny')})()`);
  await click('Data & privacy');await wait(100);
  const settingsCheck=await evalPage(`(()=>{const s=[...document.querySelectorAll('select')];return {retention:s.some(x=>[...x.options].map(o=>o.value).join(',')==='7,30,90,365'),archive:[...document.querySelectorAll('label')].some(x=>x.textContent.includes('Keep my year in numbers')&&!x.querySelector('input').checked)}})()`);
  if(!settingsCheck.retention||!appearanceCheck||!settingsCheck.archive)throw Error('Settings choices missing');
  await evalPage(`[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Keep my year in numbers'))?.querySelector('input').click()`);await wait(350);
  const archived=await send({kind:'read'});
  if(!archived.report.archiveStart||archived.report.archiveDates.length)throw Error('Archive backfilled or failed to enable');
  await evalPage(`[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Keep my year in numbers'))?.querySelector('input').click()`);await wait(200);
  await click('Delete archive');await wait(350);
  if((await send({kind:'read'})).report.archiveStart!==null)throw Error('Archive disable failed');
  console.log('archive prospective enable and confirmed disable verified');
  const deleted=await send({kind:'delete',date:paused.report.today});
  if(!deleted.ok||deleted.report.day)throw Error('Date deletion failed');
  console.log('deleted date',deleted.report.day===null);
  const reset=await send({kind:'reset'});console.log('reset',reset?.report?.status,reset?.report?.dates?.length);
  if(reset?.report?.status!=='off'||reset?.report?.dates?.length!==0)throw Error('Reset failed');
  const remaining=await evalPage(`new Promise((r,j)=>{const o=indexedDB.open('internetreceipt-private');o.onsuccess=()=>{const db=o.result,q=db.transaction('sealed').objectStore('sealed').count();q.onsuccess=()=>{db.close();r(q.result)};q.onerror=j};o.onerror=j})`);
  const offLatch=await evalPage('chrome.storage.local.get("permit")');
  if(remaining!==0||offLatch.permit!==false)throw Error('Reset retained storage');
  console.log('reset storage records',remaining);
  // Corrupt the disposable storage deliberately and verify explicit reset without its key.
  await send({kind:'start',idle:180,audio:true,exclusions:[]});
  await evalPage(`new Promise((resolve,reject)=>{const r=indexedDB.open('internetreceipt-private');r.onsuccess=()=>{const db=r.result,tx=db.transaction('sealed','readwrite');tx.objectStore('sealed').delete('key');tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=reject};r.onerror=reject})`);
  const damaged=await send({kind:'read'});
  if(damaged.ok)throw Error('Damaged store did not fail closed');
  const resetDamaged=await send({kind:'reset'});
  if(!resetDamaged.ok||resetDamaged.report.status!=='off')throw Error('Damaged reset failed');
  console.log('damaged storage reset',resetDamaged.report.status);
  await cdp('Browser.close').catch(()=>{});
  // Browser.close can acknowledge before the netlog writer finishes flushing.
  let netlog;
  for(let i=0;i<30;i++){
    try{netlog=JSON.parse(await readFile(profile+'/netlog.json','utf8'));break;}catch{await wait(200);}
  }
  if(!netlog)throw Error('Netlog did not finish flushing');
  const extensionRequests=netlog.events.filter(e=>{
    const p=e.params??{};
    return typeof p.url==='string'&&/^https?:/.test(p.url)&&JSON.stringify(p).includes(root.slice(0,-1));
  });
  console.log('netlog HTTP(S) events with extension origin',extensionRequests.length);
  if(extensionRequests.length)throw Error('Unexpected extension-origin network events');
}catch(e){console.error(e.message);process.exitCode=1;}
finally{ws?.close();brave.kill();server.close();await wait(700);await rm(profile,{recursive:true,force:true}).catch(()=>{});}
