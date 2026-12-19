"""Actual toolbar reminder and one-shot alarm, in a disposable offline profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from reminder_fixture import SEED
import base64, json, os, re, time

DIST=Path(__file__).resolve().parents[1]/'.output/chrome-mv3'
BROWSER=os.environ.get('IR_BROWSER','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
background=bool(os.environ.get('IR_REMINDER_BACKGROUND'))

def wait_for(fn,seconds=10):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        result=fn()
        if result:return result
        app.wait_for_timeout(100)
    raise AssertionError('Timed out waiting for reminder state')

with TemporaryDirectory(prefix='ir-toolbar-reminder-') as temp, sync_playwright() as pw:
    browser=pw.chromium.launch_persistent_context(str(Path(temp)/'profile'),executable_path=BROWSER,headless=not bool(os.environ.get('IR_HEADED')),offline=True,
        ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}',f'--log-net-log={temp}/netlog.json',
        '--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    try:
        browser.set_default_timeout(10000)
        browser.route('https://example.com/**',lambda r:r.fulfill(body='<h1>Fictional sample</h1><textarea></textarea>',content_type='text/html'))
        manager=browser.new_page();manager.goto('chrome://extensions/');item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
        root=f"chrome-extension://{item.get_attribute('id')}/";manager.close();app=browser.new_page();app.goto(root+'options.html')
        report=lambda:app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report)")
        alarm=lambda:app.evaluate("chrome.alarms.get('receipt-reminder').then(x=>x??null)")
        granted=lambda:app.evaluate("chrome.permissions.contains({permissions:['notifications']})")
        title=lambda:app.evaluate('chrome.action.getTitle({})')
        assert not granted() and alarm() is None
        app.get_by_label('Stop after inactivity').select_option('600')
        app.get_by_role('button',name='Start tracking',exact=True).click();app.get_by_role('button',name='Pause',exact=True).click();app.get_by_role('button',name='Resume',exact=True).wait_for()
        app.evaluate(SEED);app.get_by_role('button',name='Resume',exact=True).click();app.get_by_role('button',name='Pause',exact=True).wait_for()
        app.get_by_role('button',name='Settings',exact=True).click();app.get_by_role('button',name='Receipts & reminders',exact=True).click()
        assert app.locator('input[type=time]').input_value()=='22:00' and not report()['reminderEnabled']
        now_time=app.evaluate("""()=>{const d=new Date(Date.now()+70000);return new Intl.DateTimeFormat('en-GB',{timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d)}""")
        app.locator('input[type=time]').fill(now_time);app.get_by_role('button',name='Enable reminder').click()
        wait_for(lambda:report()['reminderEnabled'] and alarm());assert not granted()
        app.get_by_role('button',name='Pause',exact=True).click();app.get_by_role('button',name='Resume',exact=True).wait_for();assert alarm() is None
        app.get_by_role('button',name='Resume',exact=True).click();app.get_by_role('button',name='Pause',exact=True).wait_for();scheduled=wait_for(alarm)['scheduledTime']
        assert 0<scheduled-time.time()*1000<71000
        app.set_viewport_size({'width':360,'height':800});assert app.evaluate('document.documentElement.scrollWidth<=innerWidth')
        app.set_viewport_size({'width':1100,'height':950})
        review=os.environ.get('IR_REVIEW_DIR')
        if review:
            Path(review).mkdir(parents=True,exist_ok=True);app.locator('.reminder-settings').screenshot(path=str(Path(review)/'synthetic-reminder-settings.png'))
        cdp=browser.new_cdp_session(app)
        def popup():return next((t for t in cdp.send('Target.getTargets')['targetInfos'] if t['url']==root+'popup.html'),None)
        if not background:
            site=browser.new_page();site.goto('https://example.com/');site.bring_to_front();site.locator('textarea').fill('Fictional draft')
            tab=app.evaluate("chrome.tabs.query({}).then(ts=>ts.find(t=>t.url==='https://example.com/')?.id)")
            wait_for(lambda:app.evaluate('id=>chrome.action.getBadgeText({tabId:id})',tab)=='1m')
            def restored_duration():
                # The real one-shot alarm can be almost 70 seconds away. The
                # site may legitimately accrue another full minute before the
                # reminder is dismissed. Verify the live cumulative badge
                # against the most recently accepted site total.
                r=report()
                accepted=r['day']['sites']['example.com']['ms']//60000
                def matching_duration():
                    text=app.evaluate('id=>chrome.action.getBadgeText({tabId:id})',tab)
                    return text if re.fullmatch(r'[1-9][0-9]*m',text) and accepted<=int(text[:-1])<=accepted+1 else None
                text=wait_for(matching_duration)
                print('Restored cumulative badge',text,'accepted whole minutes',accepted,flush=True)
        else:app.bring_to_front()
        print('Enabled without notifications permission; waiting for real alarm',flush=True)
        time.sleep(max(0,(scheduled-time.time()*1000)/1000)-2 if scheduled-time.time()*1000>2000 else 0)
        if not background:
            site.bring_to_front()
            print('Foreground before alarm:',app.evaluate("Promise.all([chrome.windows.getAll().then(ws=>ws.map(w=>({focused:w.focused,state:w.state}))),chrome.idle.queryState(600),chrome.runtime.getContexts({contextTypes:[chrome.runtime.ContextType.POPUP]}).then(xs=>xs.length)])"),flush=True)
        time.sleep(max(0,(scheduled-time.time()*1000)/1000)+1)
        wait_for(lambda:alarm() and alarm()['scheduledTime']>scheduled)
        wait_for(lambda:'Daily receipt ready' in title())
        pending=report()['reminderPending'];assert pending and not granted()
        if background:
            assert not popup(),'Popup opened without a verified active website'
            print('No active website: reminder indicator persists without automatically opening popup',flush=True)
            app.evaluate('chrome.action.openPopup()')
        try:target=wait_for(popup)
        except AssertionError:
            print('After alarm:',report()['activity'],app.evaluate("Promise.all([chrome.windows.getAll().then(ws=>ws.map(w=>({focused:w.focused,state:w.state}))),chrome.idle.queryState(600),chrome.runtime.getContexts({contextTypes:[chrome.runtime.ContextType.POPUP]}).then(xs=>xs.length)])"),flush=True)
            raise
        if not background:
            # Dismiss the actual automatic popup, verify the stored marker and
            # duration recovery, then open manually to view the pending receipt.
            site.locator('textarea').click()
            if popup():cdp.send('Target.closeTarget',{'targetId':target['targetId']})
            wait_for(lambda:not popup())
            assert report()['reminderPending']==pending and 'Daily receipt ready' in title()
            restored_duration()
            app.evaluate('chrome.action.openPopup()');target=wait_for(popup)
            print('Dismissed automatic popup; marker and cumulative badge persisted',flush=True)
        session=cdp.send('Target.attachToTarget',{'targetId':target['targetId'],'flatten':False})['sessionId']
        responses={}
        def receive(event):
            if event['sessionId']==session:
                message=json.loads(event['message'])
                if 'id' in message:responses[message['id']]=message
        cdp.on('Target.receivedMessageFromTarget',receive)
        sequence=0
        def command(method,params=None):
            global sequence
            sequence+=1;ident=sequence
            cdp.send('Target.sendMessageToTarget',{'sessionId':session,'message':json.dumps({'id':ident,'method':method,'params':params or {}})})
            for _ in range(100):
                if ident in responses:
                    result=responses.pop(ident);assert 'error' not in result,result
                    return result['result']
                app.wait_for_timeout(30)
            raise AssertionError('Popup CDP response missing')
        def evaluate(js):return command('Runtime.evaluate',{'expression':js,'returnByValue':True})['result'].get('value')
        wait_for(lambda:evaluate("document.body.innerText.includes('Your daily receipt is ready.')"))
        assert not evaluate("!!document.querySelector('.popup-summary')"),'Automatic reminder exposed detailed summary'
        if review:
            for theme in ['light','dark']:
                command('Emulation.setEmulatedMedia',{'features':[{'name':'prefers-color-scheme','value':theme}]});app.wait_for_timeout(150)
                png=command('Page.captureScreenshot')['data'];(Path(review)/f'synthetic-reminder-popup-{theme}.png').write_bytes(base64.b64decode(png))
        print('Actual toolbar popup contains generic invitation; no details until deliberate action',flush=True)
        wait_for(lambda:evaluate("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='View receipt'&&!b.disabled)"))
        evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='View receipt').click()")
        receipt=wait_for(lambda:next((p for p in browser.pages if p.url==root+'options.html#reminder'),None))
        receipt.get_by_role('heading',name='Private receipt').wait_for()
        wait_for(lambda:report()['reminderPending'] is None and title()=='InternetReceipt')
        if not background:
            site.bring_to_front();assert site.locator('textarea').input_value()=='Fictional draft'
            restored_duration()
        app.bring_to_front();app.get_by_role('button',name='Disable reminder').click();wait_for(lambda:alarm() is None and not report()['reminderEnabled'])
        print('Viewing the receipt clears the indicator; one-shot advanced; disable, pause/resume and unchanged source draft passed',flush=True)
    finally:browser.close()
    netlog=json.loads((Path(temp)/'netlog.json').read_text());remote=[e for e in netlog['events'] if str(e.get('params',{}).get('url','')).startswith(('http:','https:')) and root[:-1] in json.dumps(e.get('params',{}))]
    assert not remote
    print('No extension-origin HTTP(S) events',flush=True)
