"""Short offline packaged diagnostics and exact-time UI check in a disposable profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
import json
import os
DIST = Path(__file__).resolve().parents[1] / ".output/chrome-mv3"
BROWSER = os.environ.get("IR_BROWSER", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser")
with TemporaryDirectory(prefix='ir-061-diagnostics-') as temp, sync_playwright() as pw:
    ctx=pw.chromium.launch_persistent_context(str(Path(temp)/'profile'),executable_path=BROWSER,headless=True,
        viewport={'width':1180,'height':920},offline=True,accept_downloads=True,ignore_default_args=['--disable-extensions'],
        args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}','--disable-background-networking',
              '--disable-component-update','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND'])
    try:
        ctx.set_default_timeout(6000)
        ctx.route('https://example.com/**',lambda r:r.fulfill(body='<h1>Synthetic website</h1>',content_type='text/html'))
        manager=ctx.new_page();manager.goto('chrome://extensions/')
        item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
        root=f"chrome-extension://{item.get_attribute('id')}/"
        manager.close()
        app=ctx.new_page();errors=[];app.on('pageerror',lambda e:errors.append(str(e)))
        app.goto(root+'options.html')
        def button(name):return app.get_by_role('button',name=name,exact=True)
        button('Start tracking').click();button('Pause').wait_for()
        button('Settings').click();button('Data & privacy').click()
        check=app.get_by_label('Collect tracking diagnostics',exact=True)
        expect(check).to_be_enabled();expect(check).not_to_be_checked()
        expect(app.get_by_text('Build 0.6.1',exact=True)).to_be_visible()
        check.click();expect(check).to_be_checked();expect(button('Refresh report')).to_be_visible()
        site=ctx.new_page();site.goto('https://example.com/');site.bring_to_front()
        site.wait_for_timeout(850)
        app.bring_to_front();site.close()
        button('Refresh report').click();expect(button('Export JSON')).to_be_enabled()
        with app.expect_download() as download:
            button('Export JSON').click()
        report=json.loads(download.value.path().read_text())
        assert report['build']=='0.6.1' and report['enabled']
        assert 'example.com' not in json.dumps(report)
        assert report['days'], report
        assert 'SOUND_ONLY' in report['reasonGroups']['credited']
        assert 'GAP_EXCEEDED' in report['reasonGroups']['unverified']
        app.set_viewport_size({'width':360,'height':800})
        assert app.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'mobile overflow'
        button('Clear diagnostics').click()
        expect(app.get_by_text('No settled observations yet.',exact=True)).to_be_visible()
        button('Pause').click();button('Resume').wait_for()
        check.click();expect(check).not_to_be_checked()
        # Private overview exposes exact detail; the actual accounting tests use a synthetic clock.
        button('Overview').click()
        expect(app.get_by_text('Exact recorded time',exact=True)).to_be_visible()
        assert not errors, errors
        print('Packaged 0.6.1 disposable offline Brave UI smoke passed: opt-in, aggregate JSON export, 360px, clear, pause, disable, exact details.')
    finally:
        ctx.close()
