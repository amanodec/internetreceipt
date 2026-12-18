"""Exercise an actual sealed old -> new -> old reader sequence, using only disposable data."""
import os,runpy,shutil
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from reminder_fixture import SEED
probe=runpy.run_path(str(Path(__file__).with_name('foreground-check.py')))
old=Path(os.environ['IR_BASELINE'])
with sync_playwright() as pw:
    for binary in probe['browsers']:
        with TemporaryDirectory() as folder:
            extension=Path(folder)/'extension'
            for step,package in enumerate((old,probe['dist'],old)):
                # Swap packages at one extension path. Carry only this closed synthetic
                # profile's IndexedDB forward. This isolates reader compatibility from
                # Chromium's unpacked service-worker cache.
                shutil.copytree(package,extension,dirs_exist_ok=True)
                profile=Path(folder)/str(step)
                if step:
                    previous=Path(folder)/str(step-1)/'Default'/'IndexedDB'
                    shutil.copytree(previous,profile/'Default'/'IndexedDB')
                ctx=pw.chromium.launch_persistent_context(str(profile),executable_path=binary,headless=True,
                    offline=True,ignore_default_args=['--disable-extensions'],args=[f'--load-extension={extension}',f'--disable-extensions-except={extension}',
                    '--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND'])
                try:
                    ctx.set_default_timeout(8000)
                    manager=ctx.new_page();manager.goto('chrome://extensions/')
                    item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
                    root='chrome-extension://'+item.get_attribute('id')+'/'
                    app=ctx.new_page();app.goto(root+'options.html')
                    if step==0:
                        app.get_by_role('button',name='Start tracking').click()
                        app.get_by_role('button',name='Pause',exact=True).click()
                        app.get_by_role('button',name='Resume',exact=True).wait_for()
                        app.evaluate(SEED)
                    response=app.evaluate("Promise.race([chrome.runtime.sendMessage({kind:'read'}),new Promise((_,reject)=>setTimeout(()=>reject(Error('No worker reply')),6000))])")
                    print(binary.split('/')[-1],step,app.evaluate('chrome.runtime.getManifest().version'),response['ok'],flush=True)
                    if step==2:
                        assert not response['ok'] and response['error']=='interrupted'
                    else:
                        r=response['report']
                        assert r['status']=='paused' and r['day']['sites']['example.com']['ms']==60000
                        if step==1:
                            assert not any(r[k] for k in ['gentle','alerts','reminderEnabled'])
                            assert 'guess' not in r and r['reachedSite'] is None and r['badge']
                            assert not app.evaluate("chrome.runtime.sendMessage({kind:'sites',key:''}).then(r=>r.directory.sites)")
                            assert not app.evaluate("chrome.alarms.get('site-check')")
                finally:ctx.close()
