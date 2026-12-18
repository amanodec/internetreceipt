"""Repeated actual popup dismissal with the badge active, disposable offline profiles only."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from reminder_fixture import SEED
import os,runpy,time,re

probe=runpy.run_path(str(Path(__file__).with_name('foreground-check.py')))
browsers=[os.environ['IR_BROWSER']] if os.environ.get('IR_BROWSER') else probe['browsers']

def run(pw,binary):
    with TemporaryDirectory(prefix='ir-badge-popup-') as profile:
        ctx=pw.chromium.launch_persistent_context(profile,executable_path=binary,headless=not bool(os.environ.get('IR_HEADED')),
            ignore_default_args=['--disable-extensions'],args=[f'--load-extension={probe["dist"]}',f'--disable-extensions-except={probe["dist"]}',
            '--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            ctx.set_default_timeout(8000)
            ctx.route('https://example.com/**',lambda r:r.fulfill(body='<h1>Fictional sample</h1><button>Click outside the popup</button>',content_type='text/html'))
            ctx.route('https://example.org/**',lambda r:r.fulfill(body='<h1>Fictional sample</h1>',content_type='text/html'))
            manager=ctx.new_page();manager.goto('chrome://extensions/')
            item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
            root='chrome-extension://'+item.get_attribute('id')+'/'
            app=ctx.new_page();app.goto(root+'options.html')
            app.get_by_role('button',name='Start tracking',exact=True).click()
            app.get_by_role('button',name='Pause',exact=True).click();app.get_by_role('button',name='Resume',exact=True).wait_for()
            app.evaluate(SEED);app.get_by_role('button',name='Resume',exact=True).click();app.get_by_role('button',name='Pause',exact=True).wait_for()
            site=ctx.new_page();site.goto('https://example.com/');site.bring_to_front()
            tab=app.evaluate("chrome.tabs.query({}).then(ts=>ts.find(t=>t.url==='https://example.com/')?.id)")
            def badge():return app.evaluate('id=>chrome.action.getBadgeText({tabId:id})',tab)
            def wait_for(fn,seconds=4):
                end=time.monotonic()+seconds
                while time.monotonic()<end:
                    result=fn()
                    if result:return result
                    app.wait_for_timeout(25)
                return None
            assert wait_for(lambda:badge()=='1m')
            cdp=ctx.new_cdp_session(app)
            def popup():return next((t for t in cdp.send('Target.getTargets')['targetInfos'] if t['url']==root+'popup.html'),None)
            recoveries=[];blanks=0
            for i in range(12):
                app.evaluate('chrome.action.openPopup()')
                target=wait_for(popup)
                assert target,'Actual popup missing'
                app.wait_for_timeout(100+75*(i%4))
                if not badge():blanks+=1
                # On desktop clicking the page dismisses the popover. Some headless
                # builds keep it open, in which case close the actual popup target.
                if i%2==0:site.mouse.click(50,80)
                target=popup()
                if target:cdp.send('Target.closeTarget',{'targetId':target['targetId']})
                start=time.monotonic()
                assert wait_for(lambda:not popup()),'Popup did not close'
                if not wait_for(lambda:bool(badge()),1.8):
                    raise AssertionError(f'Badge stayed blank after popup dismissal {i+1}')
                assert re.fullmatch(r'\d+m',badge())
                recoveries.append(round(1000*(time.monotonic()-start)))
            print(binary.split('/')[-1], '12 popup dismissals; blank while popup open',blanks,'max ms to visible badge',max(recoveries),flush=True)
            second=ctx.new_page();second.goto('https://example.org/');second.bring_to_front()
            other=app.evaluate("chrome.tabs.query({}).then(ts=>ts.find(t=>t.url==='https://example.org/')?.id)")
            def other_badge():return app.evaluate('id=>chrome.action.getBadgeText({tabId:id})',other)
            assert wait_for(lambda:re.fullmatch(r'\d+s',other_badge())) and not badge()
            for _ in range(6):
                app.evaluate('chrome.action.openPopup()');assert wait_for(popup)
                app.wait_for_timeout(200);second.mouse.click(50,80)
                target=popup()
                if target:cdp.send('Target.closeTarget',{'targetId':target['targetId']})
                assert wait_for(lambda:not popup())
                assert wait_for(lambda:re.fullmatch(r'\d+s',other_badge()),1.8) and not badge()
            app.bring_to_front();app.get_by_role('button',name='Pause',exact=True).click();app.get_by_role('button',name='Resume',exact=True).wait_for()
            second.bring_to_front();assert wait_for(lambda:not badge() and not other_badge())
            app.evaluate('chrome.action.openPopup()');target=wait_for(popup);assert target
            cdp.send('Target.closeTarget',{'targetId':target['targetId']});app.wait_for_timeout(700)
            assert not badge() and not other_badge()
            print('Six seconds-badge dismissals, site switch and paused popup cleared correctly',flush=True)
            cdp.detach()
        finally:ctx.close()

with sync_playwright() as pw:
    for binary in browsers:run(pw,binary)
