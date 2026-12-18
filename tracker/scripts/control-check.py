"""Offline packaged P1 controls. All dates and activity are synthetic."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from reminder_fixture import SEED
import runpy,os,time,statistics,json,base64
probe=runpy.run_path(str(Path(__file__).with_name('foreground-check.py')))
dist=probe['dist']
def run(pw,binary):
    with TemporaryDirectory() as profile:
        ctx=pw.chromium.launch_persistent_context(profile,executable_path=binary,headless=True,color_scheme='dark',viewport={'width':1120,'height':850},
            ignore_default_args=['--disable-extensions'],args=[f'--load-extension={dist}',f'--disable-extensions-except={dist}',
            '--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            ctx.set_default_timeout(8000)
            ctx.route('https://example.com/**',lambda r:r.fulfill(body='<textarea></textarea>',content_type='text/html'))
            ctx.route('https://example.org/**',lambda r:r.fulfill(body='<h1>Other test site</h1>',content_type='text/html'))
            manager=ctx.new_page();manager.goto('chrome://extensions/')
            item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
            root='chrome-extension://'+item.get_attribute('id')+'/'
            app=ctx.new_page();app.goto(root+'options.html')
            def click(page,label):page.get_by_role('button',name=label,exact=True).first.click()
            def capture(page,name,selector):
                if os.environ.get('IR_REVIEW_DIR'):
                    page.locator(selector).first.screenshot(path=str(Path(os.environ['IR_REVIEW_DIR'])/(name+'.png')))
            click(app,'Start tracking');click(app,'Pause')
            app.get_by_text('Resume',exact=True).wait_for()
            app.evaluate(SEED);click(app,'Resume')
            click(app,'Site controls for example.com')
            app.get_by_label('Daily time budget').check()
            app.get_by_label('Whole minutes per day').fill('1')
            app.get_by_label('Mindful',exact=True).check()
            app.get_by_label('Already reached').check()
            capture(app,'budget','.controls')
            click(app,'Save')
            app.wait_for_timeout(500)
            site=ctx.new_page();site.goto('https://example.com/')
            site.evaluate("document.querySelector('textarea').value='draft'")
            site.bring_to_front()
            app.wait_for_timeout(2000)
            slips=lambda:[p for p in ctx.pages if p.url.endswith('#intervention')]
            def wait_slip(seconds=8):
                end=time.monotonic()+seconds
                while time.monotonic()<end:
                    if slips():return slips()[0]
                    app.wait_for_timeout(50)
                raise AssertionError('No intervention tab')
            print(binary.split('/')[-1],len(slips()),app.evaluate("chrome.runtime.sendMessage({kind:'sites',key:''})"),flush=True)
            assert len(slips())==1
            guard=slips()[0]
            capture(guard,'mindful','.slip')
            click(guard,'Add 5 minutes')
            app.wait_for_timeout(750)
            assert site.evaluate("document.visibilityState==='visible'&&document.querySelector('textarea').value==='draft'")
            report=app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report)")
            assert report['day']['notes']['example.com']['grants']==1
            print('grant, draft, opens',report['day']['opens'],flush=True)
            assert report['day']['opens']==2 and report['day']['closes']==0
            assert guard.is_closed() and not slips(), 'Resolved Mindful helper stayed open'
            def change(mode,minutes,ask):
                app.bring_to_front();app.wait_for_timeout(400)
                result=app.evaluate('''async ([mode,minutes,ask])=>{
                  const {directory:d}=await chrome.runtime.sendMessage({kind:'sites',key:''});
                  return (await chrome.runtime.sendMessage({kind:'rule',key:'example.com',date:d.date,generation:d.generation,confirm:true,mode,minutes,ask})).ok
                }''',[mode,minutes,ask])
                assert result
                app.wait_for_timeout(400);site.bring_to_front()
            source=app.evaluate("chrome.tabs.query({active:true,currentWindow:true}).then(([t])=>t.id)")
            change('Strict',1,True)
            guard=wait_slip()
            guard.get_by_text('Manage rule',exact=True).wait_for()
            assert not guard.get_by_text('Skip timer').count() and not guard.get_by_text('Add 5 minutes').count()
            samples=[]
            for i in range(30):
                start=time.monotonic()
                app.evaluate("id=>chrome.tabs.update(id,{active:true}).then(t=>t.id)",source)
                for _ in range(150):
                    if guard.evaluate("chrome.tabs.getCurrent().then(t=>t.active&&document.hasFocus()&&document.body.innerText.includes('Manage rule'))"):
                        break
                    time.sleep(.012)
                else:raise AssertionError('guard did not regain focus')
                samples.append(round(1000*(time.monotonic()-start)))
                assert len(slips())==1 and samples[-1]>=75,samples
            print('Strict selection to visible slip ms',statistics.median(samples),sorted(samples)[28],max(samples),flush=True)
            for i in range(2):
                site.bring_to_front();app.wait_for_timeout(600)
                assert guard.evaluate("document.visibilityState==='visible'") and len(slips())==1
            change('Gentle',0,True)
            guard.get_by_text('Skip timer',exact=True).wait_for()
            guard.set_viewport_size({'width':320,'height':850})
            capture(guard,'visit-narrow','.slip')
            guard.set_viewport_size({'width':1120,'height':850})
            capture(guard,'visit','.slip')
            assert guard.get_by_text('Visit duration',exact=True).is_visible()
            assert not guard.get_by_text('Recorded time',exact=True).count()
            guard.set_viewport_size({'width':320,'height':850})
            guard.get_by_label('Custom').check()
            guard.get_by_label('Whole minutes').fill('1.5')
            assert guard.get_by_text('Start timer',exact=True).is_disabled()
            assert guard.evaluate('document.documentElement.scrollWidth<=innerWidth')
            click(guard,'Skip timer');app.wait_for_timeout(500)
            site.reload();app.wait_for_timeout(700)
            assert site.evaluate("document.visibilityState==='visible'")
            assert guard.is_closed() and not slips(), 'Skip left a helper tab behind'
            assert app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report.day.closes)")==0
            print('Strict re-entry, precedence, helper reuse, visit skip cleanup and reload passed',flush=True)
            if os.environ.get('IR_DEADLINE'):
                change('Strict',2,False)
                app.wait_for_timeout(600)
                assert app.evaluate("chrome.alarms.get('site-check').then(Boolean)")
                guard=wait_slip(115)
                guard.get_by_text('Manage rule',exact=True).wait_for(timeout=8000)
                slip=guard.evaluate("chrome.runtime.sendMessage({kind:'slip'}).then(x=>x.slip)")
                assert slip['action']=='Strict' and slip['used']>=120000
                print('Accepted time above 2-minute target in ms',slip['used']-120000,flush=True)
            change('Gentle',1,False)
            app.wait_for_timeout(700)
            def reached():return app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report.reachedSite)")
            assert reached()=='example.com'
            def popup_check(name,expected):
                # Playwright's page list may omit the toolbar's separate popup target.
                app.evaluate('chrome.action.openPopup()')
                cdp=ctx.new_cdp_session(app)
                target=None
                for _ in range(40):
                    target=next((t for t in cdp.send('Target.getTargets')['targetInfos'] if t['url'].endswith('/popup.html')),None)
                    if target:break
                    app.wait_for_timeout(50)
                assert target, 'Actual popup target unavailable'
                session=cdp.send('Target.attachToTarget',{'targetId':target['targetId'],'flatten':False})['sessionId']
                responses={}
                def receive(event):
                    if event['sessionId']==session:
                        message=json.loads(event['message'])
                        if 'id' in message:responses[message['id']]=message
                cdp.on('Target.receivedMessageFromTarget',receive)
                sequence=0
                def command(method,params={}):
                    nonlocal sequence
                    sequence+=1
                    cdp.send('Target.sendMessageToTarget',{'sessionId':session,'message':json.dumps({'id':sequence,'method':method,'params':params})})
                    for _ in range(100):
                        if sequence in responses:
                            result=responses.pop(sequence)
                            assert 'error' not in result,result
                            return result['result']
                        app.wait_for_timeout(25)
                    raise AssertionError('Popup CDP timeout: '+method)
                def evaluate(expression):
                    return command('Runtime.evaluate',{'expression':expression,'returnByValue':True})['result'].get('value')
                try:
                    for _ in range(40):
                        if evaluate("document.body?.innerText.includes('View receipt')"):break
                        app.wait_for_timeout(50)
                    assert evaluate("document.body.innerText.includes('View receipt')")
                    assert evaluate("!document.querySelector('.popup-links')&&!document.body.innerText.includes('Guess first')")
                    assert evaluate("!!document.querySelector('.popup-budget')")==expected,evaluate('document.body.innerText')
                    if expected:assert 'example.com' in evaluate("document.querySelector('.popup-budget').innerText")
                    if os.environ.get('IR_REVIEW_DIR'):
                        png=command('Page.captureScreenshot',{'format':'png'})['data']
                        (Path(os.environ['IR_REVIEW_DIR'])/(name+'.png')).write_bytes(base64.b64decode(png))
                finally:
                    cdp.send('Target.closeTarget',{'targetId':target['targetId']})
                    cdp.detach()
            popup_check('popup-budget',True)
            other=ctx.new_page();other.goto('https://example.org/');other.bring_to_front();app.wait_for_timeout(700)
            assert reached() is None
            popup_check('popup-other-site',False)
            app.bring_to_front();click(app,'Pause')
            app.get_by_text('Resume',exact=True).wait_for()
            app.evaluate(HISTORY)
            app.reload();app.set_viewport_size({'width':360,'height':850})
            assert not app.get_by_text('At this pace',exact=True).count()
            assert not app.get_by_text('Time budget reached today',exact=False).count()
            assert app.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not app.get_by_role('button',name='Guess first').count()
            click(app,'View receipt')
            app.get_by_role('heading',name='Private receipt').wait_for()
            assert 'All grants today' in app.locator('.paper-items').inner_text()
            assert not app.get_by_text('Guess first',exact=True).count()
            assert not app.get_by_text('At this pace',exact=True).count()
            app.set_viewport_size({'width':1120,'height':850})
            capture(app,'receipt','#root')
            print('Contextual toolbar notice, direct receipt and itemization passed',flush=True)
            # Open another trusted extension document to exercise real cross-view invalidation.
            second=ctx.new_page();second.goto(root+'options.html#overview')
            snapshots=app.evaluate("""async()=>{
              const {report:r}=await chrome.runtime.sendMessage({kind:'read'});
              return {today:r.today,yesterday:new Date(Date.parse(r.today)-86400000).toISOString().slice(0,10)};
            }""")
            click(app,'Overview')
            assert second.evaluate("date=>chrome.runtime.sendMessage({kind:'delete',date}).then(r=>r.ok)",snapshots['yesterday'])
            app.bring_to_front()
            click(app,'Settings')
            nav=app.get_by_role('navigation',name='Settings categories')
            panel=app.locator('.settings-panel')
            for name,heading in [('Tracking','Time estimate'),('Website controls','Excluded websites'),('Appearance & voice','Voice'),('Receipts & reminders','Receipt reminder'),('Data & privacy','Delete data')]:
                nav.get_by_role('button',name=name,exact=True).click()
                panel.get_by_role('heading',name=heading,exact=True).wait_for()
                assert nav.get_by_role('button',name=name,exact=True).get_attribute('aria-current')=='true'
                assert nav.bounding_box()['x']+nav.bounding_box()['width']<panel.bounding_box()['x']
                app.mouse.move(1100,25)
                capture(app,'settings-'+name.split()[0].lower(),'#root')
            nav.get_by_role('button',name='Appearance & voice').click()
            panel.get_by_label('Theme',exact=True).select_option('light')
            app.locator('html[data-theme="light"]').wait_for(state='attached')
            assert panel.get_by_label('Theme',exact=True).input_value()=='light'
            assert nav.get_by_role('button',name='Appearance & voice').get_attribute('aria-current')=='true'
            capture(app,'settings-light','#root')
            panel.get_by_label('Theme',exact=True).select_option('dark')
            app.locator('html[data-theme="dark"]').wait_for(state='attached')
            nav.get_by_role('button',name='Receipts & reminders').click()
            app.set_viewport_size({'width':360,'height':850})
            assert app.evaluate('document.documentElement.scrollWidth<=innerWidth')
            capture(app,'settings-mobile','#root')
            app.set_viewport_size({'width':1120,'height':850})
            assert not app.get_by_label('Ask before today’s receipt').count()
            assert not app.get_by_text('Guess your receipt',exact=True).count()
            for route in ['receipt','guess','direct']:
                app.goto(root+'options.html#'+route)
                app.reload()  # Force a new document even for same-document hash navigation.
                app.get_by_role('heading',name='Private receipt').wait_for()
                assert not app.get_by_role('button',name='Skip, show receipt').count()
            assert app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(r=>r.ok&&!Object.hasOwn(r.report,'guess'))")
            for command in [{'kind':'guessPreference','enabled':True},{'kind':'open','page':'guess'}]:
                assert app.evaluate("c=>chrome.runtime.sendMessage(c).then(r=>!r?.ok,()=>true)",command)
            click(app,'Overview')
            assert not app.get_by_role('button',name='Guess first').count()
            click(app,'View receipt');click(app,'Make a shareable receipt')
            app.locator('.print-preview').wait_for()
            assert second.evaluate("date=>chrome.runtime.sendMessage({kind:'delete',date}).then(r=>r.ok)",snapshots['today'])
            app.locator('.print-preview').wait_for(state='detached')
            assert app.get_by_role('button',name='Save PNG · 0 websites').count()==0
            print('All five settings categories, mobile reflow, direct and legacy receipt routes, deletion clears receipt preview',flush=True)
        finally:ctx.close()
HISTORY=SEED.split(' const date=report.today')[0]+''' const entries=[];
 for(let i=1;i<=5;i++){
   const date=new Date(Date.parse(report.today)-86400000*i).toISOString().slice(0,10);
   const id=crypto.randomUUID();state.refs[date]=id;
   const sites={'example.org':{ms:(i<=3?60:90)*60000,visits:1}};
   if(i<=3)sites['example.com']={ms:1800000,visits:1};
   const day={date,version:state.version,sites,buckets:Array(96).fill(0),coverage:Array(96).fill(true),opens:1,closes:0,audio:0,longest:60000,partial:false,cutoff:Date.parse(date)+43200000};
   day.buckets.fill(900000,0,6);entries.push([id,await seal('day:'+id,day)]);
 }
 state.generation++;entries.push(['control',await seal('control',state)],['meta',{schema:1,revision:meta.revision+1}]);
 await new Promise((resolve,reject)=>{const tx=db.transaction('sealed','readwrite');tx.oncomplete=resolve;tx.onerror=reject;for(const [id,value] of entries)tx.objectStore('sealed').put(value,id)});
 db.close();
}'''
with sync_playwright() as pw:
    for binary in probe['browsers']:run(pw,binary)
