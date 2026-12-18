"""Verify migration from the notification-based reminder with a disposable prior grant.
Set IR_BASELINE to an unpacked 0.5.6 package. All profiles and records are synthetic.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from reminder_fixture import SEED
import json, os, shutil, time

DIST=Path(__file__).resolve().parents[1]/'.output/chrome-mv3'
BASELINE=Path(os.environ['IR_BASELINE'])
BROWSER=os.environ.get('IR_BROWSER','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')

def wait_for(fn,seconds=10):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        if fn():return
        time.sleep(.15)
    raise AssertionError('Timed out waiting for migrated reminder')

with sync_playwright() as pw:
    for gentle in [False,True]:
        with TemporaryDirectory(prefix='ir-reminder-upgrade-') as temp:
            temp=Path(temp);extension=temp/'extension';shutil.copytree(BASELINE,extension)
            manifest=extension/'manifest.json';fixture=json.loads(manifest.read_text())
            assert fixture['version']=='0.5.6'
            fixture['permissions'].append('notifications');fixture.pop('optional_permissions');manifest.write_text(json.dumps(fixture))
            def launch():
                return pw.chromium.launch_persistent_context(str(temp/'profile'),executable_path=BROWSER,headless=True,offline=True,
                    ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={extension}',f'--load-extension={extension}',
                    '--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
            def document(browser):
                manager=browser.new_page();manager.goto('chrome://extensions/');item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for(timeout=10000)
                origin=f"chrome-extension://{item.get_attribute('id')}/";manager.close();page=browser.new_page();page.goto(origin+'options.html');return page
            browser=launch()
            try:
                page=document(browser)
                assert page.evaluate("chrome.permissions.contains({permissions:['notifications']})")
                page.get_by_role('button',name='Start tracking',exact=True).click();page.get_by_role('button',name='Settings',exact=True).click()
                page.get_by_role('button',name='Receipts & reminders',exact=True).click()
                page.locator('input[type=time]').fill('21:45');page.get_by_role('button',name='Enable reminder').click()
                page.get_by_role('button',name='Disable reminder').wait_for()
                if gentle:
                    assert page.evaluate("""async()=>{const {report:r}=await chrome.runtime.sendMessage({kind:'read'});return (await chrome.runtime.sendMessage({kind:'rule',key:'example.com',generation:r.generation,date:r.today,mode:'Gentle',minutes:5,ask:false,confirm:false})).ok;}""")
                    page.get_by_role('button',name='Website controls',exact=True).click();page.get_by_role('button',name='Enable Gentle alerts').click();page.get_by_role('button',name='Disable Gentle alerts').wait_for()
                page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Resume',exact=True).wait_for();page.evaluate(SEED)
            finally:browser.close()
            shutil.copytree(DIST,extension,dirs_exist_ok=True)
            # Discard only the closed disposable profile's cached worker script.
            # Preserve its encrypted IndexedDB and extension permission preferences.
            worker_cache=temp/'profile'/'Default'/'Service Worker'
            if worker_cache.exists():shutil.rmtree(worker_cache)
            browser=launch()
            try:
                page=document(browser);page.get_by_role('button',name='Resume',exact=True).wait_for(timeout=10000)
                report=lambda:page.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report)")
                granted=lambda:page.evaluate("chrome.permissions.contains({permissions:['notifications']})")
                r=report();assert r['reminderEnabled'] and r['reminderMinute']==1305 and r['reminderPending'] is None and r['alerts']==gentle
                assert r['day']['sites']['example.com']['ms']==60000
                wait_for(lambda:granted()==gentle)
                page.get_by_role('button',name='Resume',exact=True).click();page.get_by_role('button',name='Pause',exact=True).wait_for()
                wait_for(lambda:page.evaluate("chrome.alarms.get('receipt-reminder').then(Boolean)"))
                if gentle:
                    page.get_by_role('button',name='Settings',exact=True).click();page.get_by_role('button',name='Website controls',exact=True).click()
                    page.get_by_role('button',name='Disable Gentle alerts').click();wait_for(lambda:not granted() and not report()['alerts'])
                    assert report()['reminderEnabled'] and page.evaluate("chrome.alarms.get('receipt-reminder').then(Boolean)")
                print('0.5.6 -> 0.5.7: preserved enabled reminder, chosen time, history and independent Gentle choice; legacy grant retired, Gentle opted in:',gentle,flush=True)
            finally:browser.close()
