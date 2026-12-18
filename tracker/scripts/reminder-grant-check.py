"""Verify the packaged reminder after a consented disposable installation upgrade.
The initial fixture declares notifications as required, the final package uses its real
optional manifest. This deliberately grants notifications only to the disposable fixture.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import json
import os
import shutil
import time
from reminder_fixture import SEED

DIST=Path(__file__).resolve().parents[1]/'.output/chrome-mv3'
BROWSER=os.environ.get('IR_BROWSER','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
with TemporaryDirectory(prefix='internetreceipt-reminder-granted-') as temp, sync_playwright() as pw:
    temp=Path(temp);extension=temp/'extension';shutil.copytree(DIST,extension)
    manifest=extension/'manifest.json';actual=json.loads(manifest.read_text())
    fixture={**actual,'version':'0.4.0','permissions':[*actual['permissions'],'notifications']};fixture.pop('optional_permissions')
    manifest.write_text(json.dumps(fixture))
    def launch():
        return pw.chromium.launch_persistent_context(str(temp/'profile'),executable_path=BROWSER,headless=True,offline=True,
            ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={extension}',f'--load-extension={extension}',
            '--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    def document(browser):
        manager=browser.new_page();manager.goto('chrome://extensions/');item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for(timeout=10000)
        origin=f"chrome-extension://{item.get_attribute('id')}/";manager.close();page=browser.new_page();page.goto(origin+'options.html');page.get_by_role('button',name='Start tracking',exact=True).wait_for();return page
    browser=launch()
    try:
        page=document(browser);assert page.evaluate("chrome.permissions.contains({permissions:['notifications']})")
        assert page.evaluate("chrome.alarms.get('receipt-reminder').then(x=>!x)")
    finally:browser.close()
    manifest.write_text(json.dumps(actual))
    browser=launch()
    try:
        page=document(browser)
        retained=page.evaluate("chrome.permissions.contains({permissions:['notifications']})")
        print('Previously granted permission retained by actual optional manifest:',retained,flush=True)
        if not retained:
            print('Production upgrade removed grant; native optional permission approval must be checked separately.',flush=True)
        else:
            page.get_by_role('button',name='Start tracking',exact=True).click();page.get_by_role('button',name='Settings',exact=True).click()
            page.get_by_role('button',name='Receipts & reminders',exact=True).click()
            page.get_by_role('heading',name='Receipt reminder').wait_for()
            # The grant already exists in this explicitly authorized disposable test profile.
            page.get_by_role('button',name='Enable reminder').click()
            def report():return page.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report)")
            def alarm():return page.evaluate("chrome.alarms.get('receipt-reminder').then(x=>x??null)")
            for _ in range(30):
                r=report();a=alarm()
                if r['reminderEnabled'] and a:break
                time.sleep(.2)
            assert r['reminderEnabled'] and a,(r['reminderEnabled'],r['reminderAvailable'],a)
            print('Actual package scheduled opted-in reminder',flush=True)
            page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Resume',exact=True).wait_for();assert alarm() is None
            page.get_by_role('button',name='Resume',exact=True).click();page.get_by_role('button',name='Pause',exact=True).wait_for();assert alarm()
            # Seed a synthetic record while paused, then configure a real upcoming civil minute.
            page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Resume',exact=True).wait_for()
            assert page.evaluate('''async()=>{
              const {report:r}=await chrome.runtime.sendMessage({kind:'read'});
              return (await chrome.runtime.sendMessage({kind:'rule',key:'example.com',generation:r.generation,date:r.today,mode:'Gentle',minutes:1,ask:false,confirm:false})).ok;
            }''')
            assert not report()['alerts']
            page.get_by_role('button',name='Website controls',exact=True).click()
            page.get_by_role('button',name='Enable Gentle alerts').click()
            page.get_by_role('button',name='Disable Gentle alerts').wait_for()
            assert report()['alerts']
            page.evaluate(SEED);page.get_by_role('button',name='Resume',exact=True).click();page.get_by_role('button',name='Pause',exact=True).wait_for()
            assert 'gentle-budget' in page.evaluate('chrome.notifications.getAll()')
            page.get_by_role('button',name='Disable Gentle alerts').click()
            page.get_by_role('button',name='Enable Gentle alerts').wait_for()
            assert 'gentle-budget' not in page.evaluate('chrome.notifications.getAll()')
            assert report()['reminderEnabled'] and alarm() and page.evaluate("chrome.permissions.contains({permissions:['notifications']})")
            print('Independent Gentle opt-in, generic notification ID, cancellation and retained reminder passed',flush=True)
            page.get_by_role('button',name='Receipts & reminders',exact=True).click()
            local=page.evaluate("""()=>{const d=new Date(Date.now()+70000);return new Intl.DateTimeFormat('en-GB',{timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d)}""")
            page.locator('input[type=time]').fill(local);page.get_by_role('button',name='Save time').click()
            for _ in range(30):
                r=report();a=alarm()
                if r['reminderMinute']==int(local[:2])*60+int(local[3:]) and a:break
                time.sleep(.2)
            assert a and 0<a['scheduledTime']-time.time()*1000<71000
            scheduled=a['scheduledTime'];print('Waiting for the actual one-shot alarm in the disposable profile.',flush=True)
            time.sleep(max(0,(scheduled-time.time()*1000)/1000)+1.5)
            for _ in range(40):
                ids=page.evaluate('chrome.notifications.getAll()');a=alarm()
                if 'receipt-reminder' in ids and a and a['scheduledTime']>scheduled:break
                time.sleep(.25)
            assert 'receipt-reminder' in ids and a and a['scheduledTime']>scheduled,(ids,a)
            print('Actual alarm created the generic notification and scheduled the following date.',flush=True)
            page.get_by_role('button',name='Disable reminder').click()
            for _ in range(30):
                if not page.evaluate("chrome.permissions.contains({permissions:['notifications']})") and alarm() is None:break
                time.sleep(.2)
            assert not page.evaluate("chrome.permissions.contains({permissions:['notifications']})") and alarm() is None and not report()['reminderEnabled']
            print('Pause, resume, disable, optional permission removal passed',flush=True)
    finally:browser.close()
