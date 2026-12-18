"""Phase 4 packaged sharing matrix. Only encrypted synthetic records in disposable profiles.
Run after building: python3 tracker/scripts/sharing-check.py (IR_BROWSER overrides Brave).
IR_REVIEW_DIR optionally retains synthetic screenshots and PNGs. No destination is contacted.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import base64
import json
import os
import re
import struct
import time

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/chrome-mv3'
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
STYLES = ['Original', 'Midnight', 'Terminal']
RATIOS = {'Story': (1080, 1920), 'Portrait': (1080, 1350), 'Square': (1080, 1080)}

# Seed complete synthetic coverage for one week. No production fixture or worker inspector.
SEED = '''async ({rename=false,short=false,partial=false,collision=false,customHighlights=false}={})=>{
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('internetreceipt-private');q.onsuccess=()=>resolve(q.result);q.onerror=reject});
 const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=reject});
 const read=db.transaction('sealed').objectStore('sealed');
 const [key,meta,control]=await Promise.all(['key','meta','control'].map(k=>req(read.get(k))));
 const aad=id=>new TextEncoder().encode('InternetReceipt:1:'+id);
 const state=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:control.iv,additionalData:aad('control'),tagLength:128},key,control.bytes)));
 const seal=async(id,value)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,bytes:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id),tagLength:128},key,new TextEncoder().encode(JSON.stringify(value)))}};
 const report=(await chrome.runtime.sendMessage({kind:'read'})).report;
 const current=new Date(report.today+'T00:00:00Z');current.setUTCDate(current.getUTCDate()-((current.getUTCDay()+6)%7)-7);
 const first=current.toISOString().slice(0,10),entries=[];
 for(let i=0;i<7;i++){
  const date=current.toISOString().slice(0,10),id=state.refs[date]??crypto.randomUUID();
  const names=['youtube.com','github.com','reddit.com','wikipedia.org','figma.com','spotify.com','a'.repeat(60)+'.com',rename?'renamed-secret.com':'hidden-secret.com'];
  if(customHighlights)names.splice(0,3,'example.net','example.com','example.org');
  if(collision)names.push('b'.repeat(30)+'x'+'c'.repeat(29)+'.com','b'.repeat(30)+'y'+'c'.repeat(29)+'.com');
  const sites={};for(const [j,name] of names.slice(0,short?3:names.length).entries())sites[name]={ms:j===0?3600000:360000-j*1000,visits:j===0?3:1};
  const buckets=Array(96).fill(0);let remaining=Object.values(sites).reduce((n,s)=>n+s.ms,0);
  for(let j=48;remaining>0;j++){buckets[j]=Math.min(900000,remaining);remaining-=buckets[j];}
  const day={date,version:state.version,sites,buckets,coverage:Array(96).fill(!(partial&&i===0)),opens:12345678,closes:1234567,audio:0,longest:1800000,partial:partial&&i===0,cutoff:current.getTime()+43200000};
  state.refs[date]=id;entries.push([id,await seal('day:'+id,day)]);current.setUTCDate(current.getUTCDate()+1);
 }
 state.generation++;entries.push(['control',await seal('control',state)],['meta',{schema:1,revision:meta.revision+1}]);
 await new Promise((resolve,reject)=>{const tx=db.transaction('sealed','readwrite');tx.oncomplete=resolve;tx.onerror=reject;for(const [id,value] of entries)tx.objectStore('sealed').put(value,id)});
 db.close();return first;
}'''

# Record the original blob without another canvas encode or an extension network request.
CAPTURE = '''()=>{
 window.testBlobs=new Map();const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
 URL.createObjectURL=blob=>{const url=create(blob);window.testBlobs.set(url,blob);return url;};
 URL.revokeObjectURL=url=>{window.testBlobs.delete(url);revoke(url);};
 window.bytes=async blob=>{const a=new Uint8Array(await blob.arrayBuffer());let result='';for(let i=0;i<a.length;i+=8192)result+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(result);};
}'''

def png_check(data, size):
    assert data[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>II', data[16:24]) == size
    pos = 8
    while pos < len(data):
        length = struct.unpack('>I', data[pos:pos+4])[0]
        chunk = data[pos+4:pos+8]
        assert chunk in (b'IHDR', b'IDAT', b'IEND', b'sRGB', b'pHYs', b'iCCP', b'gAMA', b'cHRM'), f'Unexpected PNG metadata {chunk}'
        pos += length + 12
    assert pos == len(data) and b'hidden-secret.com' not in data

with TemporaryDirectory(prefix='internetreceipt-sharing-') as temp, sync_playwright() as playwright:
    temp = Path(temp)
    review = Path(os.environ.get('IR_REVIEW_DIR', str(temp / 'review')))
    review.mkdir(parents=True, exist_ok=True)
    browser = playwright.chromium.launch_persistent_context(
        str(temp/'profile'), executable_path=BROWSER, headless=True, viewport={'width':1200,'height':1000},
        accept_downloads=True, offline=True, ignore_default_args=['--disable-extensions'],
        args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}',f'--log-net-log={temp}/netlog.json',
              '--disable-background-networking','--disable-component-update','--disable-sync','--no-proxy-server','--no-first-run',
              '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    errors=[]; requests=[]; downloads=[]
    browser.on('request',lambda request: requests.append(request.url) if request.url.startswith(('http:','https:')) else None)
    try:
        manager=browser.new_page();manager.goto('chrome://extensions/')
        item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for(timeout=10000)
        origin=f"chrome-extension://{item.get_attribute('id')}/";manager.close()
        page=browser.new_page();page.on('download',lambda download:downloads.append(download.suggested_filename));page.on('pageerror',lambda exc:errors.append(str(exc)));page.goto(origin+'options.html')
        page.get_by_role('button',name='Start tracking',exact=True).click()
        page.get_by_role('button',name='Pause',exact=True).click()
        page.get_by_role('button',name='Resume',exact=True).wait_for()
        date=page.evaluate(SEED,{})
        page.reload();page.get_by_role('button',name='Receipt',exact=True).click()
        page.locator('input[type=date]').fill(date)
        page.get_by_role('button',name='Make a shareable receipt').wait_for()
        page.evaluate(CAPTURE)
        def go_editor(mode='receipt'):
            page.get_by_role('button',name='Make a shareable receipt' if mode=='receipt' else 'Share personality',exact=True).click()
            wait_preview()
        def wait_preview():
            for _ in range(70):
                if page.evaluate("document.querySelector('.print-preview')?.complete && document.querySelector('.print-preview')?.naturalWidth===1080"):
                    return page.locator('.print-preview')
                time.sleep(.1)
            raise AssertionError('Preview failed: '+page.locator('body').inner_text())
        def radio(group,label):
            control=page.get_by_role('group',name=group,exact=True).get_by_role('radio',name=label,exact=False)
            if not control.is_checked(): control.locator("..").click()
            wait_preview()
        def printable():
            return page.locator('.print-equivalent').text_content()
        def pixels():
            wait_preview()
            return base64.b64decode(page.evaluate("window.bytes(window.testBlobs.get(document.querySelector('.print-preview').src))"))
        def save(name,size,expected):
            data=pixels();png_check(data,size)
            text=printable()
            assert not any(warning in text for warning in ['Totals include hidden sites','Some time may be missing','All recorded sites shown'])
            assert ('Your internet, itemized.' in text)==(expected!='internetreceipt-personality.png')
            with page.expect_download() as event:
                page.get_by_role('button',name=re.compile(r'^Save .*PNG')).click()
            download=event.value
            assert download.suggested_filename==expected,download.suggested_filename
            target=review/(name+'.png');download.save_as(str(target))
            assert target.read_bytes()==data,'Download differs from preview'
            page.get_by_text('Download requested.',exact=True).wait_for()
            return data
        page.get_by_role('button',name='Overview',exact=True).click()
        assert not page.get_by_role('button',name='Guess first').count()
        page.get_by_role('button',name='View receipt',exact=True).click()
        page.get_by_role('heading',name='Private receipt').wait_for()
        go_editor()
        assert 'youtube.com' not in printable() and 'hidden-secret' not in printable()
        capability=page.evaluate("(()=>{const file=new File(['sample'],'fictional.png',{type:'image/png'});return {share:typeof navigator.share,canShare:typeof navigator.canShare,files:typeof navigator.canShare==='function'&&navigator.canShare({files:[file]})}})()")
        print('headless native capability',capability,flush=True)
        if not capability['files']: assert page.get_by_role('button',name=re.compile('^Share image')).count()==0
        # Daily and weekly: 3 styles x 3 ratios x 3 disclosure paths, including maximum rows.
        for period in ['day','week']:
            if period=='week':
                page.get_by_role('button',name='← Private receipt').click()
                radio_period=page.get_by_role('group',name='Reporting period').get_by_role('radio',name='Week')
                radio_period.locator("..").click();page.get_by_role('button',name='Make a shareable receipt').wait_for();go_editor()
            for style in STYLES:
                radio('Style',style)
                for ratio,size in RATIOS.items():
                    radio('Website names','Numbers only');radio('Size',ratio)
                    assert 'youtube.com' not in printable()
                    expected=f'internetreceipt-{date}-{period}.png'
                    save(f'{period}-{style}-{ratio}-numbers',size,expected)
                    radio('Website names','Highlights')
                    assert 'youtube.com' not in printable()
                    page.get_by_role('button',name='Include these 3 sites').click();wait_preview()
                    assert all(name in printable() for name in ['youtube.com','github.com','reddit.com'])
                    page.get_by_role('checkbox',name=re.compile('Include this site joke')).check();wait_preview()
                    save(f'{period}-{style}-{ratio}-highlights',size,expected)
                    radio('Website names','Choose websites')
                    assert 'youtube.com' not in printable()
                    boxes=page.locator('.site-options input[type=checkbox]')
                    cap=4 if ratio=='Square' else 7
                    for index in range(cap): boxes.nth(index).check()
                    wait_preview();assert boxes.nth(cap).is_disabled()
                    assert 'hidden-secret.com' not in printable()
                    if cap>4: assert page.get_by_role('group',name='Size').get_by_role('radio',name=re.compile('Square')).is_disabled()
                    page.get_by_role('checkbox',name=re.compile('Playful observation')).check();wait_preview()
                    page.get_by_role('checkbox',name=re.compile('Include this site joke')).check();wait_preview()
                    save(f'{period}-{style}-{ratio}-choose',size,expected)
                    boxes.nth(0).uncheck();wait_preview()
                    assert 'youtube.com' not in printable() and 'YouTube' not in printable()
                    radio('Website names','Numbers only')
            print(period,'27 preview/download combinations passed',flush=True)
        # Personality is independent of selected period, prior reveal and dates.
        radio('Print content','Personality only')
        for style in STYLES:
            radio('Style',style)
            for ratio,size in RATIOS.items():
                radio('Size',ratio)
                text=printable();assert 'The Tab Collector' in text and 'Just one more for the collection.' in text
                assert 'youtube' not in text and date not in text and '12345678' not in text and 'EST.' not in text
                save(f'personality-{style}-{ratio}',size,'internetreceipt-personality.png')
        print('9 personality-only preview/download combinations passed',flush=True)
        page.get_by_role('button',name='← Private receipt').click();go_editor('personality');radio('Style','Terminal');radio('Size','Square')
        assert pixels()==(review/'personality-Terminal-Square.png').read_bytes()
        page.screenshot(path=str(review/'editor-desktop.png'),full_page=True)
        page.set_viewport_size({'width':360,'height':800});page.screenshot(path=str(review/'editor-mobile.png'),full_page=True)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.set_viewport_size({'width':1200,'height':1000});radio('Print content','Receipt');radio('Size','Portrait');radio('Style','Original')
        page.screenshot(path=str(review/'receipt-editor-desktop.png'),full_page=True)
        # Replaceable native adapter in the real packaged UI: never contact an OS target here.
        page.evaluate("""()=>{window.nativeMode='ok';window.nativeCalls=[];Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{
          window.nativeCalls.push({keys:Object.keys(data),name:data.files[0].name,type:data.files[0].type,bytes:await window.bytes(data.files[0])});
          if(window.nativeMode==='slow')await new Promise(r=>setTimeout(r,600));
          if(window.nativeMode==='cancel')throw new DOMException('cancel','AbortError');if(window.nativeMode==='reject')throw new DOMException('reject','DataError');
        }});}""")
        radio('Style','Midnight');share=page.get_by_role('button',name='Share image',exact=True)
        before=pixels();share.click();page.get_by_text('Share chooser completed.',exact=True).wait_for()
        payload=page.evaluate('window.nativeCalls[0]');assert payload['keys']==['files'] and payload['type']=='image/png' and base64.b64decode(payload['bytes'])==before
        assert payload['name']==f'internetreceipt-{date}-week.png'
        page.evaluate("window.nativeMode='slow'");share.click();page.evaluate("document.querySelector('.delivery-actions button').click()");page.get_by_text('Share chooser completed.',exact=True).wait_for();assert page.evaluate('window.nativeCalls.length')==2
        download_count=len(downloads);page.evaluate("window.nativeMode='cancel'");share.click();page.get_by_text('Sharing cancelled. Your preview is ready.',exact=True).wait_for();assert pixels()==before and len(downloads)==download_count
        page.evaluate("window.nativeMode='reject'");share.click();page.get_by_text('Could not deliver the image. Try again or save a PNG.',exact=True).wait_for();assert share.count()==0
        save('fallback-after-rejection',RATIOS['Portrait'],f'internetreceipt-{date}-week.png')
        page.get_by_role('button',name='← Private receipt').click();page.evaluate("()=>{Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});}");go_editor()
        assert share.count()==0;page.get_by_text('Save PNG, then upload the image in your chosen app.',exact=True).wait_for()
        save('unsupported-manual-fallback',RATIOS['Portrait'],f'internetreceipt-{date}-week.png')
        # Identical public bytes after changing a hidden name, and across source dates for a character.
        def open_date(week=False):
            page.reload();page.get_by_role('button',name='Receipt',exact=True).click()
            page.locator('input[type=date]').fill(date)
            page.get_by_role('button',name='Make a shareable receipt').wait_for()
            if week:
                page.get_by_role('group',name='Reporting period').get_by_role('radio',name='Week').locator('..').click()
                page.get_by_role('button',name='Make a shareable receipt').wait_for()
            page.evaluate(CAPTURE)
        page.get_by_role('button',name='← Private receipt').click();go_editor()
        radio('Website names','Choose websites');page.locator('.site-options input').first.check();wait_preview();before=pixels()
        page.evaluate(SEED,{'rename':True});open_date(week=True);go_editor()
        radio('Website names','Choose websites');page.locator('.site-options input').first.check();wait_preview();assert pixels()==before
        open_date();go_editor('personality');radio('Style','Terminal');radio('Size','Square')
        assert pixels()==(review/'personality-Terminal-Square.png').read_bytes()
        # Highlights proposes the actual top three recorded domains, even outside the joke catalogue.
        page.evaluate(SEED,{'customHighlights':True});open_date();go_editor();radio('Website names','Highlights')
        names=['example.net','example.com','example.org']
        assert page.locator('.name-options ul li').all_text_contents()==names
        assert all(name not in printable() for name in names)
        page.get_by_role('button',name='Include these 3 sites').click();wait_preview()
        assert all(name in printable() for name in names)
        assert page.get_by_role('checkbox',name=re.compile('Include this site joke')).count()==0
        save('actual-top-three-highlights',RATIOS['Portrait'],f'internetreceipt-{date}-day.png')
        page.screenshot(path=str(review/'actual-highlights-editor.png'),full_page=True)
        page.get_by_role('button',name='Hide all').click();wait_preview();assert all(name not in printable() for name in names)
        page.evaluate("chrome.runtime.sendMessage({kind:'exclude',key:'example.net'})")
        page.get_by_role('heading',name='Preview expired').wait_for();page.get_by_role('button',name='Refresh preview').click();wait_preview();radio('Website names','Highlights')
        assert page.locator('.name-options ul li').all_text_contents()==['example.com','example.org','wikipedia.org']
        page.evaluate("chrome.runtime.sendMessage({kind:'include',key:'example.net'})")
        print('Actual top three outside the reviewed joke catalogue, explicit approval and exclusion passed',flush=True)
        # All names approved, then one hidden. Global voice Off suppresses both optional controls.
        page.evaluate(SEED,{'short':True});open_date();go_editor();radio('Website names','Choose websites')
        boxes=page.locator('.site-options input');assert boxes.count()==3
        for index in range(3): boxes.nth(index).check()
        wait_preview();assert 'Other sites' not in printable() and 'All recorded sites shown' in page.locator('.disclosure').inner_text()
        boxes.nth(2).uncheck();wait_preview();assert 'Other sites' in printable() and 'Totals include hidden sites' in page.locator('.delivery-actions').inner_text()
        page.evaluate("chrome.runtime.sendMessage({kind:'preferences',theme:'system',voice:'off',siteHumor:true})")
        page.get_by_role('heading',name='Preview expired').wait_for();page.get_by_role('button',name='Refresh preview').click();wait_preview()
        radio('Website names','Choose websites');page.locator('.site-options input').first.check();wait_preview()
        assert page.get_by_role('checkbox',name=re.compile('Playful observation|Include this site joke')).count()==0
        # Font failure clears old pixels and offers a retry without saving a substituted font.
        page.evaluate("()=>{window.originalLoad=document.fonts.load.bind(document.fonts);document.fonts.load=async()=>[];}")
        page.get_by_role('group',name='Style').get_by_role('radio',name='Midnight').locator('..').click()
        page.get_by_text('Local fonts could not be loaded.',exact=True).wait_for()
        assert page.locator('.print-preview').count()==0 and page.get_by_role('button',name=re.compile('^Save .*PNG')).is_disabled()
        page.evaluate('()=>{document.fonts.load=window.originalLoad;}');page.get_by_role('button',name='Retry',exact=True).click();wait_preview()
        # A partial date has an identical public receipt at fixed stats and a private editor warning.
        page.evaluate(SEED,{'collision':True});open_date();go_editor();complete_pixels=pixels()
        page.evaluate(SEED,{'partial':True,'collision':True});open_date();go_editor();assert pixels()==complete_pixels
        assert 'Some time may be missing' in page.locator('.delivery-actions').inner_text() and 'Some time may be missing' not in printable()
        assert 'The Tab Collector' in printable()
        radio('Print content','Personality only');assert 'The Tab Collector' in printable() and 'Some time may be missing' not in printable()
        save('partial-personality-original-portrait',RATIOS['Portrait'],'internetreceipt-personality.png')
        radio('Print content','Receipt');assert 'Some time may be missing' in page.locator('.delivery-actions').inner_text() and 'The Tab Collector' in printable()
        radio('Size','Square');radio('Website names','Choose websites')
        for index in range(4): page.locator('.site-options input').nth(index).check()
        wait_preview();assert 'The Tab Collector' in printable() and 'Some time may be missing' not in printable() and 'Your internet, itemized.' in printable()
        save('partial-receipt-original-square',RATIOS['Square'],f'internetreceipt-{date}-day.png')
        radio('Website names','Numbers only');radio('Size','Portrait')
        radio('Website names','Choose websites')
        page.locator('.site-options input').nth(8).check();page.locator('.site-options input').nth(9).check()
        page.get_by_text('Two website names look the same. Hide one and try again.',exact=True).wait_for()
        assert page.locator('.print-preview').count()==0
        page.locator('.site-options input').nth(9).uncheck();wait_preview()
        # Delete a date during a deliberately delayed render. No late PNG may reappear.
        page.evaluate("()=>{window.originalLoad=document.fonts.load.bind(document.fonts);document.fonts.load=async(...args)=>{await new Promise(r=>setTimeout(r,700));return window.originalLoad(...args)};}")
        page.get_by_role('group',name='Style').get_by_role('radio',name='Midnight').locator('..').click()
        page.evaluate("date=>chrome.runtime.sendMessage({kind:'delete',date})",date)
        page.get_by_role('heading',name='Preview expired').wait_for();time.sleep(1)
        assert page.locator('.print-preview').count()==0
        page.evaluate(SEED,{});open_date();go_editor()
        print('Hidden-name and personality byte invariance, all visible, one hidden, Off, font retry, partial coverage, name collision and stale render passed',flush=True)
        # Delayed delivery validation with deletion must never hand off or save stale pixels.
        page.get_by_role('button',name='← Private receipt').click();go_editor();radio('Website names','Choose websites');page.locator('.site-options input').first.check();wait_preview()
        page.evaluate("""()=>{const send=chrome.runtime.sendMessage.bind(chrome.runtime);chrome.runtime.sendMessage=async command=>{if(command.kind==='export'){const response=await send(command);await new Promise(r=>setTimeout(r,750));return response;}return send(command);};}""")
        page.get_by_role('button',name=re.compile('^Save .*PNG')).click()
        page.evaluate("date=>chrome.runtime.sendMessage({kind:'delete',date})",date)
        page.get_by_role('heading',name='Preview expired').wait_for();assert page.locator('.print-preview').count()==0
        assert not errors,errors
        assert not requests,requests
        print('Native mock, cancellation, rejection, stale delivery and 360px layout passed',flush=True)
    finally:
        browser.close()
    netlog=json.loads((temp/'netlog.json').read_text())
    remote=[event for event in netlog['events'] if str(event.get('params',{}).get('url','')).startswith(('http:','https:')) and origin[:-1] in json.dumps(event.get('params',{}))]
    assert not remote, 'Extension-origin network request found'
    print('No extension-origin HTTP(S) events in netlog',flush=True)
