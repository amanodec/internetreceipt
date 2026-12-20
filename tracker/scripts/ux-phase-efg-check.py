"""Fictional E/F/G proof and motion checks in a disposable offline Brave profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from reminder_fixture import SEED
import os,json,base64

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'.output/ux-phase-efg/chrome-mv3'
REVIEW=ROOT/'review/ux-phase-efg'
BROWSER=os.environ.get('IR_BROWSER','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
def button(p,name):return p.get_by_role('button',name=name,exact=True)
def fits(p):assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
def capture(p,name):p.screenshot(path=str(REVIEW/(name+'.png')))
def radio(p,name):p.get_by_role('radio',name=name).first.locator('..').click()
def proof(p):
 expect(p.locator('.print-preview')).to_have_js_property('naturalWidth',1080,timeout=12000)
 return p.locator('.print-preview').get_attribute('src')
def freeze(p,ms):
 p.evaluate("""ms=>{for(const a of document.getAnimations())if(['retract','peel','hem','contact','travel','imprint','register'].includes(a.animationName)){a.pause();a.currentTime=ms}}""",ms)
SETUP="""()=>{
 if(!window.chrome?.runtime?.sendMessage)return;
 const img=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
 Object.defineProperty(HTMLImageElement.prototype,'src',{...img,set(v){if(!v.includes('/_favicon/'))img.set.call(this,v)}});
 Object.defineProperty(navigator,'canShare',{value:()=>!!window.supported});
 Object.defineProperty(navigator,'share',{value:async()=>{throw new DOMException('Cancel','AbortError')}});
 const send=chrome.runtime.sendMessage.bind(chrome.runtime);
 window.kinds=[];window.sigs=[];window.revoked=[];
 const create=URL.createObjectURL.bind(URL);
 URL.createObjectURL=b=>{window.proofSize=b.size;return create(b)};
 const revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=u=>{revoked.push(u);revoke(u)};
 window.addEventListener('animationstart',e=>{if(['register','peel','align-proof'].includes(e.animationName))sigs.push(e.animationName)});
 chrome.runtime.sendMessage=async(c,...args)=>{
  kinds.push(c.kind);
  if(c.kind==='export'&&window.expired)return {ok:false,error:'stale'};
  const r=await send(c,...args);
  if(c.kind==='read'&&r.ok&&window.story&&c.week){
   const day={version:1,sites:{'example.com':{ms:900000,visits:2},'model.com':{ms:900000,visits:1},'sample.com':{ms:800000,visits:2}},buckets:Array(96).fill(0),coverage:Array(96).fill(true),opens:32,closes:0,audio:0,longest:60000,partial:false,cutoff:Date.now()};
   day.buckets[44]=2600000;
   r.report.periodDays=[0,1,2].map(n=>({...day,date:new Date(Date.parse(c.date)+86400000*n).toISOString().slice(0,10)}));
  }
  if(c.kind==='read'&&r.ok&&window.specimen){
   const d=r.report.periodDays[0],id=specimen;
   r.report.voice='off';
   const n=id==='explorer'?10:id==='surfer'?6:id==='long'?90:3;
   d.sites={};d.opens=id==='collector'?33:4;
   for(let i=0;i<n;i++)d.sites['model'+i+'.com']={ms:id==='rabbit'&&i===0?5400000:1200000,visits:id==='regular'&&i===0?8:id==='surfer'?5:id==='explorer'?1:2};
   d.buckets.fill(0);d.buckets[id==='owl'?3:45]=Object.values(d.sites).reduce((n,s)=>n+s.ms,0);
   d.longest=id==='diver'?2700000:60000;
   if(id==='short')r.report.periodDays=[];
  }
  return r;
 };
}"""
FIXTURE=SEED.replace("day.buckets[48]=60000;","""
 day.sites={'github.com':{ms:3600000,visits:3},'example.com':{ms:1200000,visits:2}};
 for(let i=0;i<6;i++)day.sites['sample'+i+'.com']={ms:300000,visits:1};
 day.opens=38;day.buckets.fill(600000,32,43);
""")
with TemporaryDirectory(prefix='ir-efg-') as temp,sync_playwright() as pw:
 ctx=pw.chromium.launch_persistent_context(temp,executable_path=BROWSER,headless=True,offline=True,viewport={'width':1180,'height':960},color_scheme='light',ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}','--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND'])
 try:
  ctx.set_default_timeout(4000)
  manager=ctx.new_page();manager.goto('chrome://extensions/')
  item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
  root=f"chrome-extension://{item.get_attribute('id')}/options.html";manager.close()
  p=ctx.new_page();errors=[];remote=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('request',lambda r:remote.append(r.resource_type) if r.url.startswith(('https:','http:')) else None)
  p.add_init_script('('+SETUP+')()')
  p.goto(root);button(p,'Start tracking').click();button(p,'Pause').click();button(p,'Resume').wait_for()
  p.evaluate(FIXTURE);p.reload();p.locator('.aside-character img').first.wait_for()
  if not os.environ.get('ART_ONLY'):
   p.evaluate('kinds=[]');button(p,'Receipt').click()
   p.locator('.release').wait_for();freeze(p,118);capture(p,'release')
   lines=p.locator('.paper-wordmark,.paper-meta,.paper-total')
   boxes=lambda: lines.evaluate_all("els=>els.map(n=>n.getBoundingClientRect().toJSON())")
   initial=boxes();freeze(p,252);capture(p,'curl');assert initial==boxes()
   p.keyboard.press('Tab');assert not p.locator('.release').count() and boxes()==initial
   assert p.evaluate('kinds')==[],p.evaluate('kinds')
   button(p,'Overview').click();p.locator('.ink-detail').wait_for();freeze(p,138);capture(p,'collector')
   p.emulate_media(reduced_motion='reduce');expect(p.locator('.ink-detail')).to_have_count(0);p.emulate_media(reduced_motion='no-preference')
   button(p,'Receipt').click();assert not p.locator('.release').count()
   button(p,'Make a shareable receipt').click();proof(p);capture(p,'proof')
   assert '0 websites visible' in p.locator('.proof-disclosure').inner_text()
   assert not p.locator('.delivery-actions button').filter(has_text='Share image').count()
   radio(p,'Highlights');proof(p);assert '0 websites visible' in p.locator('.proof-disclosure').inner_text()
   button(p,'Include these 3 sites').click();proof(p);p.locator('.joke-option input').check();old=proof(p)
   assert 'github.com' in p.locator('.print-equivalent').text_content()
   p.evaluate("""()=>{const encode=window.encode=HTMLCanvasElement.prototype.toBlob;window.queue=[];
     HTMLCanvasElement.prototype.toBlob=function(...args){queue.push(()=>encode.apply(this,args));document.body.dataset.queued=queue.length}}""")
   radio(p,'Midnight');expect(p.locator('body')).to_have_attribute('data-queued','1');button(p,'Hide all').click();expect(p.locator('body')).to_have_attribute('data-queued','2')
   assert p.evaluate('u=>revoked.includes(u)',old)
   assert not p.locator('.print-preview,.print-equivalent,.joke-option').count()
   expect(p.locator('.delivery-actions button')).to_be_disabled()
   capture(p,'withdrawn');p.evaluate('queue.pop()()');safe=proof(p);p.evaluate('queue.pop()()')
   assert not p.locator('.proof-frame[data-align]').count()
   assert 'github' not in p.locator('.print-equivalent').text_content().lower()
   with p.expect_download() as down:p.locator('.save-btn').click()
   assert down.value.url==safe and safe==proof(p)
   download=down.value.path().read_bytes()
   assert download.startswith(b'\x89PNG') and len(download)==p.evaluate('proofSize')
   p.evaluate("""()=>{HTMLCanvasElement.prototype.toBlob=window.encode}""")
   print('proof retirement and delivery passed',flush=True)
   p.evaluate('window.supported=true')
   radio(p,'Numbers only');proof(p)
   button(p,'Share image').click();expect(p.locator('.delivery-actions')).to_contain_text('Sharing cancelled')
   radio(p,'Choose websites');proof(p)
   for row in p.locator('.site-options input').all()[:7]:row.check();proof(p)
   expect(p.locator('.site-options input').last).to_be_disabled()
   expect(p.get_by_role('radio',name='Square')).to_be_disabled()
   button(p,'Hide all').click();proof(p)
   radio(p,'Numbers only');proof(p)
   p.get_by_label('Include my earned personality').uncheck();proof(p)
   p.get_by_label('Playful observation').check();proof(p)
   p.get_by_label('Include my earned personality').check();proof(p)
   images=[]
   for style in ['Original','Midnight','Terminal']:
    radio(p,style)
    for ratio,h in [('Portrait',1350),('Story',1920),('Square',1080)]:
     radio(p,ratio);proof(p)
     expect(p.locator('.print-preview')).to_have_js_property('naturalHeight',h)
     images.append(p.locator('.print-preview').screenshot())
   assert len(set(images))==9 and p.evaluate("sigs.includes('align-proof')")
   button(p,'Zoom preview').click();assert p.locator('.print-preview').bounding_box()['width']==1080
   button(p,'Fit preview').click()
   radio(p,'Personality only');proof(p);assert 'github' not in p.locator('.print-equivalent').text_content().lower()
   p.evaluate('window.loadFont=document.fonts.load.bind(document.fonts);document.fonts.load=async()=>[]')
   radio(p,'Midnight');expect(button(p,'Retry')).to_be_visible();assert not p.locator('.print-preview,.print-equivalent').count()
   p.evaluate('()=>{document.fonts.load=loadFont}');button(p,'Retry').click();proof(p)
   p.emulate_media(color_scheme='dark')
   for width in [1180,760,360,320]:
    p.set_viewport_size({'width':width,'height':900});fits(p)
   p.evaluate('window.scrollTo(0,0)');capture(p,'dark-320')
   p.emulate_media(forced_colors='active')
   p.get_by_role('radio',name='Midnight').focus();p.keyboard.press('ArrowRight');proof(p)
   expect(p.get_by_role('radio',name='Terminal')).to_be_checked();fits(p)
   p.emulate_media(forced_colors='none',color_scheme='light')
   p.evaluate('window.expired=true');button(p,'Save personality PNG').click();button(p,'Refresh preview').wait_for()
   assert not p.locator('.print-preview,.print-equivalent,.save-btn').count()
   p.evaluate('window.expired=false');button(p,'Refresh preview').click();proof(p)
   p.set_viewport_size({'width':1180,'height':960});button(p,'← Private receipt').click()
   button(p,'What would this time be worth?').click();p.get_by_role('textbox',name='Hourly rate',exact=False).fill('25.00')
   button(p,'Save rate').click();p.get_by_role('article',name='Hypothetical time valuation').wait_for()
   button(p,'Make a shareable receipt').click();radio(p,'Hypothetical value');proof(p)
   expect(button(p,'Save valuation PNG')).to_be_disabled();p.get_by_label('I understand viewers').check();expect(button(p,'Save valuation PNG')).to_be_enabled()
   print('formats, failure, chooser and valuation passed',flush=True)
   def sheet(items,w,h):
    encoded=[base64.b64encode(i).decode() for i in items]
    page=ctx.new_page();page.set_viewport_size({'width':w,'height':h})
    page.set_content('<body style="margin:0;display:grid;grid-template-columns:repeat(3,1fr);place-items:center;background:#787671;grid-auto-rows:33.33%">'+''.join(f'<img style="max-height:94%;max-width:94%" src="data:image/png;base64,{i}">' for i in encoded))
    capture(page,'formats');page.close();p.bring_to_front()
   sheet(images,990,1050)
  # Each entry uses a fresh page lifetime. Keep the actual PNG and accent together.
  accents=[]
  for theme in ['light','dark']:
   p.emulate_media(color_scheme=theme)
   for name in ['collector','minimalist','owl','rabbit','regular','diver','explorer','surfer']:
    p.goto('about:blank');p.goto(root+'#receipt');p.locator('.private-receipt-col .paper-total').wait_for()
    p.evaluate("id=>{window.specimen=id;dispatchEvent(new Event('focus'))}",name)
    expect(p.locator('.paper-art img')).to_have_attribute('src','/assets/'+name+'-original.png')
    expect(p.locator('.private-receipt-col .paper-items')).to_contain_text('model0.com')
    button(p,'Overview').click();p.locator('.ink-detail').wait_for()
    freeze(p,94 if name=='minimalist' else 139)
    art=p.locator('.aside-character .art')
    assert art.get_by_role('img').count()==1
    assert not p.locator('.aside-observation').count()
    accents.append(p.screenshot(clip=art.bounding_box()))
    p.keyboard.press('Tab');expect(p.locator('.ink-detail')).to_have_count(0)
    assert art.evaluate("n=>getComputedStyle(n).transform==='none'")
  page=ctx.new_page();page.set_viewport_size({'width':1080,'height':1040})
  page.set_content('<body style="margin:0;display:grid;grid-template-columns:repeat(4,1fr)">'+''.join(f'<div style="display:grid;place-items:center;background:{bg}"><img src="data:image/png;base64,{base64.b64encode(i).decode()}"></div>' for i,bg in zip(accents,['#f7f5ed']*8+['#171717']*8)))
  capture(page,'two-inks');page.close();p.bring_to_front()
  print('16 accents passed',flush=True)
  # Fresh direct intent vs reload, focus, narrow art below the fold and week entry.
  def fresh(fragment):
   p.goto('about:blank');p.goto(root+fragment)
  p.emulate_media(color_scheme='light');fresh('#receipt')
  p.locator('.release').wait_for();p.evaluate('scrollTo(0,80)');expect(p.locator('.release')).to_have_count(0)
  p.reload();p.locator('.private-receipt-col .paper-total').wait_for()
  p.evaluate("dispatchEvent(new Event('focus'))");p.wait_for_timeout(150);assert not p.evaluate('sigs')
  p.set_viewport_size({'width':320,'height':820});button(p,'Overview').click()
  p.locator('.aside-character').wait_for();fits(p);assert not p.locator('.ink-detail').count()
  p.set_viewport_size({'width':1180,'height':1040})
  fresh('#overview');p.locator('.aside-character img').first.wait_for()
  radio(p,'Week');p.locator('.overview-grid:not([aria-busy=true])').wait_for()
  button(p,'Receipt').click();p.locator('.release').wait_for()
  p.emulate_media(reduced_motion='reduce');expect(p.locator('.release')).to_have_count(0)
  p.emulate_media(reduced_motion='no-preference')
  radio(p,'Day');p.locator('.private-receipt-col .paper:not(.paper-pending)').wait_for();assert not p.locator('.release').count()
  fresh('#overview');p.locator('.aside-character img').first.wait_for()
  p.evaluate('window.story=true');p.locator('.overview-aside button').filter(has_text='Weekly Wrapped').or_(p.locator('.overview-aside button').filter(has_text='recap is ready')).click()
  button(p,'Next').click();p.keyboard.press('ArrowRight')
  p.locator('.scene-2 .ink-detail').wait_for();expect(p.locator('.scene-2 .ink-detail')).to_have_count(0)
  p.keyboard.press('ArrowLeft');p.keyboard.press('ArrowRight')
  assert not p.locator('.ink-detail').count()
  p.emulate_media(forced_colors='active');fresh('#receipt');p.locator('.private-receipt-col .paper-total').wait_for();assert not p.locator('.release').count()
  p.emulate_media(forced_colors='none')
  # Compare actual release CSS and a review-only quiet control without slowing playback.
  page=ctx.new_page();page.goto((REVIEW/'compare.html').as_uri())
  for width in [1140,740]:
   page.set_viewport_size({'width':width,'height':860})
   for action in ['Replay both','Long slip','Dark desk','Short slip']:
    button(page,action).click()
    expect(page.locator('.release')).to_have_count(2)
    assert page.locator('.lifting-hem').count()==int(action in ['Replay both','Short slip'])
    first=page.locator('.paper-wordmark').first.bounding_box()
    page.wait_for_timeout(600)
    assert not page.locator('.release').count() and first==page.locator('.paper-wordmark').first.bounding_box()
    fits(page)
   if width==1140:
    button(page,'Replay both').click();freeze(page,154);capture(page,'comparison')
    button(page,'Light desk').click()
  page.close()
  print('direct entry, week, interruptions and comparison passed',flush=True)
  assert not errors and not remote,(errors,remote)
  if not os.environ.get('ART_ONLY'):
   (REVIEW/'results.json').write_text(json.dumps({'fictional':True,'offline':True,'styleRatioPairs':len(images),'stockAccents':len(accents),'remoteRequests':remote,'pageErrors':errors,'motionCommands':0,'proofRetired':True,'downloadMatchesReview':True,'chooser':'simulated cancellation and unsupported','comparisonWidths':[1140,740]},indent=2)+'\n')
 except Exception:
  print('UI errors',errors,flush=True)
  p.screenshot(path=temp+'/debug.png')
  raise
 finally:ctx.close()
