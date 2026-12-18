"""Packaged optional receipt reminder check, using a disposable offline Chromium profile.
No ordinary profile, real browsing, or remote request is used.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import os
import time
import json
import re

DIST=Path(__file__).resolve().parents[1]/'.output/chrome-mv3'
BROWSER=os.environ.get('IR_BROWSER','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
from reminder_fixture import SEED

def poll(fn, seconds=8):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        value=fn()
        if value:return value
        time.sleep(.15)
    return None

with TemporaryDirectory(prefix='internetreceipt-reminder-') as temp, sync_playwright() as pw:
    temp=Path(temp)
    browser=pw.chromium.launch_persistent_context(str(temp/'profile'),executable_path=BROWSER,headless=True,
        viewport={'width':1100,'height':950},offline=True,ignore_default_args=['--disable-extensions'],
        args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}',f'--log-net-log={temp}/netlog.json',
        '--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    page_errors=[]
    try:
        manager=browser.new_page();manager.goto('chrome://extensions/');item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for(timeout=10000)
        origin=f"chrome-extension://{item.get_attribute('id')}/";manager.close()
        page=browser.new_page();page.on('pageerror',lambda error:page_errors.append(str(error)));page.goto(origin+'options.html')
        report=lambda:page.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report)")
        alarm=lambda:page.evaluate("chrome.alarms.get('receipt-reminder').then(x=>x??null)")
        granted=lambda:page.evaluate("chrome.permissions.contains({permissions:['notifications']})")
        assert not granted() and alarm() is None
        page.get_by_role('button',name='Start tracking',exact=True).click();page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Resume',exact=True).wait_for()
        assert report()['reminderMinute']==1320 and not report()['reminderEnabled']
        page.evaluate(SEED);page.get_by_role('button',name='Resume',exact=True).click();page.get_by_role('button',name='Pause',exact=True).wait_for()
        page.get_by_role('button',name='Settings',exact=True).click();page.get_by_role('button',name='Receipts & reminders',exact=True).click();page.get_by_role('heading',name='Receipt reminder').wait_for()
        assert page.locator('input[type=time]').input_value()=='22:00'
        page.locator('input[type=time]').fill('21:45');page.get_by_role('button',name='Save time').click()
        assert poll(lambda: report()['reminderMinute']==1305)
        assert not granted() and alarm() is None
        # Simulate a declined prompt at the document boundary; the actual worker also denies a forged enable without a grant.
        page.evaluate("()=>{window.realRequest=chrome.permissions.request.bind(chrome.permissions);chrome.permissions.request=async()=>false;}")
        page.get_by_role('button',name='Enable reminder').click();page.get_by_text('Notification permission was declined. The reminder is off.').wait_for()
        assert not granted() and alarm() is None
        assert not page.evaluate("chrome.runtime.sendMessage({kind:'reminder',enabled:true,minute:1320})")['ok']
        page.evaluate("()=>{chrome.permissions.request=window.realRequest;}")
        review=os.environ.get('IR_REVIEW_DIR')
        if review:
            Path(review).mkdir(parents=True,exist_ok=True);page.locator('.reminder-settings').screenshot(path=str(Path(review)/'synthetic-reminder-settings.png'))
        page.set_viewport_size({'width':360,'height':800});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.set_viewport_size({'width':1100,'height':950})
        # Actual permission request via the production Settings button. Some headless browsers cannot present the prompt.
        page.get_by_role('button',name='Enable reminder').click(no_wait_after=True)
        approved=poll(granted,6)
        print('Packaged default off, time preferences, declined permission, forged command refusal and 360 px Settings passed',flush=True)
        if not approved:
            print('Actual optional grant was not completed in headless browser; no reminder alarm exists.',flush=True)
            assert alarm() is None
        else:
            print('Actual optional permission granted from Settings',flush=True)
            assert poll(lambda: report()['reminderEnabled'] and alarm())
            page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Resume',exact=True).wait_for();assert alarm() is None
            page.get_by_role('button',name='Resume',exact=True).click();page.get_by_role('button',name='Pause',exact=True).wait_for();assert poll(alarm)
            # Choose a nearby real civil minute, without changing the system clock.
            local=page.evaluate("""()=>{const d=new Date(Date.now()+70000);return new Intl.DateTimeFormat('en-GB',{timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d)}""")
            page.locator('input[type=time]').fill(local);page.get_by_role('button',name='Save time').click()
            scheduled=poll(lambda: alarm() if report()['reminderMinute']==int(local[:2])*60+int(local[3:]) else None)
            assert scheduled and 0<scheduled['scheduledTime']-time.time()*1000<71000
            print('Alarm scheduled at chosen local minute, pause/resume repaired',flush=True)
            # Observe that the one-shot alarm has moved to tomorrow after firing (no worker inspector).
            delay=(scheduled['scheduledTime']-time.time()*1000)/1000
            if delay>0:time.sleep(delay+2)
            next_alarm=poll(lambda: (a:=alarm()) and a['scheduledTime']>scheduled['scheduledTime'],12)
            assert next_alarm,'Reminder alarm did not advance'
            ids=page.evaluate("chrome.notifications.getAll().catch(()=>({}))")
            print('Native notification IDs',list(ids),flush=True)
            page.get_by_role('button',name='Disable reminder').click();assert poll(lambda: not granted() and alarm() is None and not report()['reminderEnabled'])
            print('Actual optional permission and alarm removed on disable',flush=True)
        assert not page_errors,page_errors
    finally:browser.close()
    netlog=json.loads((temp/'netlog.json').read_text());remote=[e for e in netlog['events'] if str(e.get('params',{}).get('url','')).startswith(('http:','https:')) and origin[:-1] in json.dumps(e.get('params',{}))]
    assert not remote
    print('No extension-origin HTTP(S) events',flush=True)
