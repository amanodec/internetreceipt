"""Exercise a cached in-place unpacked worker upgrade without clearing profile data."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from reminder_fixture import SEED
import json, os, shutil, zipfile

DIST=Path(os.environ.get('IR_DIST',str(Path(__file__).resolve().parents[1]/'.output/chrome-mv3')))
BROWSER=os.environ.get('IR_BROWSER','/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
BASELINE=Path(os.environ.get('IR_BASELINE',str(DIST.parent/'internetreceipt-private-0.5.6.zip')))

with TemporaryDirectory(prefix='ir-reload-') as folder, sync_playwright() as pw:
    folder=Path(folder);extension=folder/'extension';profile=folder/'profile'
    def package(path):
        if extension.exists():shutil.rmtree(extension)
        if path.is_dir():shutil.copytree(path,extension)
        else:
            with zipfile.ZipFile(path) as z:z.extractall(extension)
    package(BASELINE)
    manifest=extension/'manifest.json';prior=json.loads(manifest.read_text());version=prior['version']
    def launch():
        return pw.chromium.launch_persistent_context(str(profile),executable_path=BROWSER,headless=not bool(os.environ.get('IR_HEADED')),offline=True,
            ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={extension}',f'--load-extension={extension}',
            '--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    def document(browser):
        manager=browser.new_page();manager.goto('chrome://extensions/');item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for(timeout=10000)
        root=f"chrome-extension://{item.get_attribute('id')}/";app=browser.new_page();app.set_default_timeout(10000);app.goto(root+'options.html',timeout=10000);manager.close();return app,root
    browser=launch()
    try:
        app,root=document(browser);app.get_by_role('button',name='Start tracking',exact=True).click()
        app.get_by_role('button',name='Settings',exact=True).click();app.get_by_role('button',name='Receipts & reminders',exact=True).click()
        app.locator('input[type=time]').fill('21:45');app.get_by_role('button',name='Save time').click();app.wait_for_timeout(200)
        app.get_by_role('button',name='Pause',exact=True).click();app.get_by_role('button',name='Resume',exact=True).wait_for();app.evaluate(SEED.replace('state.refs[date]=id;','state.reminder.enabled=true;state.refs[date]=id;'))
        app.get_by_role('button',name='Resume',exact=True).click();app.get_by_role('button',name='Pause',exact=True).wait_for()
        if os.environ.get('IR_LOST_PERMIT'):
            app.evaluate("chrome.storage.local.set({permit:false})")
    except Exception:
        browser.close();raise
    if os.environ.get('IR_LIVE_RELOAD'):
        manager=browser.new_page();manager.goto('chrome://extensions/')
        item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for(timeout=10000)
        shutil.copytree(DIST,extension,dirs_exist_ok=True)
        reload=item.locator('#dev-reload-button')
        if not reload.is_visible():
            manager.locator('#devMode').click()
        reload.click(timeout=10000)
        manager.wait_for_timeout(1200)
        manager.close()
    else:
        browser.close();package(DIST)
        if os.environ.get('IR_FRESH_WORKER'):
            worker_cache=profile/'Default'/'Service Worker'
            if worker_cache.exists():shutil.rmtree(worker_cache)
        # Deliberately keep the entire closed synthetic browser profile and its old
        # Service Worker cache. No cache clearing, key transfer, or worker debugger.
        browser=launch()
    try:
        app,new_root=document(browser);assert new_root==root
        response=app.evaluate("Promise.race([chrome.runtime.sendMessage({kind:'read'}),new Promise(resolve=>setTimeout(()=>resolve({ok:false,error:'timeout'}),8000))])")
        if response.get('error')=='timeout':
            cdp=browser.new_cdp_session(app)
            print('Worker targets:',[t['url'] for t in cdp.send('Target.getTargets')['targetInfos'] if t['type']=='service_worker' and t['url'].startswith(root)],flush=True)
            print('Runtime manifest worker:',app.evaluate('chrome.runtime.getManifest().background.service_worker'),flush=True)
            raise AssertionError('New worker read timed out')
        r=response.get('report',{})
        print('Upgrade',version,'->',app.evaluate('chrome.runtime.getManifest().version'),'report ok',response['ok'],'has reminderPending','reminderPending' in r,'status',r.get('status'),flush=True)
        if os.environ.get('IR_EXPECT_BUG'):
            app.get_by_text('Tracking interrupted. Your data is unavailable.',exact=False).wait_for(timeout=10000)
            assert 'reminderPending' not in r or not response['ok']
            print('Reproduced the reported interruption with the old worker cache intact',flush=True)
        elif os.environ.get('IR_EXPECT_STALE'):
            assert response['ok'] and 'workerProtocol' not in r
            app.get_by_text('Your saved receipt is available.',exact=False).wait_for(timeout=10000)
            assert r['day']['sites']['example.com']['ms']==60000
            assert app.get_by_text('Tracking interrupted. Your data is unavailable.',exact=False).count()==0
            app.get_by_role('button',name='Settings',exact=True).click()
            assert app.get_by_role('button',name='Enable reminder').count()==0
            app.get_by_role('button',name='Receipt',exact=True).click()
            app.get_by_role('heading',name='Private receipt').wait_for()
            print('Cached earlier worker shows the saved receipt and non-destructive update warning',flush=True)
        else:
            paused=bool(os.environ.get('IR_LOST_PERMIT'))
            app.get_by_role('button',name='Resume' if paused else 'Pause',exact=True).wait_for(timeout=10000)
            assert response['ok'] and r['status']==('paused' if paused else 'on')
            assert r['reminderEnabled'] and r['reminderMinute']==1305 and r['reminderPending'] is None
            assert r['day']['sites']['example.com']['ms']==60000
            if paused:
                assert not app.evaluate("chrome.storage.local.get('permit').then(x=>x.permit)")
                app.get_by_role('button',name='Resume',exact=True).click();app.get_by_role('button',name='Pause',exact=True).wait_for()
            assert app.evaluate("chrome.storage.local.get('permit').then(x=>x.permit)")
            assert app.evaluate("chrome.alarms.get('receipt-reminder').then(Boolean)")
            print('Saved minute and reminder preserved, actual updated UI available, tracking permit verified',flush=True)
    finally:browser.close()
