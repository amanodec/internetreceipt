"""Verify visible saved website rules in packaged Chromium using disposable offline profiles."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import os
import runpy

probe=runpy.run_path(str(Path(__file__).with_name('foreground-check.py')))

def run(pw,binary):
    with TemporaryDirectory(prefix='ir-site-directory-') as profile:
        ctx=pw.chromium.launch_persistent_context(profile,executable_path=binary,headless=True,
            color_scheme='dark',viewport={'width':1120,'height':850},offline=True,
            ignore_default_args=['--disable-extensions'],args=[f'--load-extension={probe["dist"]}',
            f'--disable-extensions-except={probe["dist"]}','--disable-background-networking',
            '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND'])
        try:
            ctx.set_default_timeout(6000)
            manager=ctx.new_page();manager.goto('chrome://extensions/')
            item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
            root='chrome-extension://'+item.get_attribute('id')+'/'
            app=ctx.new_page();app.goto(root+'options.html')
            def button(name):return app.get_by_role('button',name=name,exact=True)
            def row(site):return app.get_by_role('button',name='Edit controls for '+site,exact=True)
            def capture(name):
                if os.environ.get('IR_REVIEW_DIR'):
                    app.mouse.move(0,0)
                    app.screenshot(path=str(Path(os.environ['IR_REVIEW_DIR'])/(name+'.png')),full_page=True)
            button('Start tracking').click();button('Pause').click();button('Resume').wait_for()
            button('Settings').click();button('Website controls').click()
            app.get_by_text('No website controls yet.',exact=True).wait_for()
            assert not app.get_by_role('button',name='Manage sites',exact=True).count()
            capture('website-controls-empty')
            def add(host,minutes,mode,ask):
                app.get_by_label('Add a website',exact=True).fill(host)
                button('Configure').click()
                dialog=app.get_by_role('dialog')
                if minutes:
                    dialog.get_by_label('Daily time budget').check()
                    dialog.get_by_label('Whole minutes per day').fill(str(minutes))
                    dialog.get_by_label(mode,exact=True).check()
                if ask:dialog.get_by_label('Ask when I visit').check()
                dialog.get_by_role('button',name='Save',exact=True).click()
                row(host).wait_for()
                assert app.get_by_label('Add a website',exact=True).input_value()==''
            add('example.com',60,'Gentle',True)
            add('example.org',0,'Gentle',True)
            add('example.net',30,'Strict',False)
            assert '1h 00m' in row('example.com').inner_text() and 'Gentle' in row('example.com').inner_text() and 'Ask when I visit' in row('example.com').inner_text()
            assert 'Ask when I visit' in row('example.org').inner_text()
            assert '30 min' in row('example.net').inner_text() and 'Strict' in row('example.net').inner_text()
            assert not app.get_by_role('dialog').count()
            button('Overview').click();button('Settings').click();row('example.com').wait_for()
            capture('website-controls')
            app.set_viewport_size({'width':360,'height':850})
            assert app.evaluate('document.documentElement.scrollWidth<=innerWidth')
            capture('website-controls-mobile');app.set_viewport_size({'width':1120,'height':850})
            # The same list is available via the pre-existing strict-slip route.
            app.goto(root+'options.html#sites');app.reload();row('example.com').wait_for()
            assert not app.get_by_role('dialog').count()
            row('example.com').click()
            dialog=app.get_by_role('dialog')
            assert dialog.get_by_label('Whole minutes per day').input_value()=='60'
            dialog.get_by_label('Whole minutes per day').fill('45');dialog.get_by_role('button',name='Save',exact=True).click()
            row('example.com').get_by_text('45 min',exact=False).wait_for()
            row('example.org').click();dialog.get_by_role('button',name='Remove rule').click()
            row('example.org').wait_for(state='detached')
            button('Overview').click();button('Manage sites').click();row('example.net').wait_for()
            assert not app.get_by_role('dialog').count()
            # Exclusion invalidates and removes the corresponding saved rule.
            app.get_by_label('Website hostname',exact=True).fill('example.net');button('Add exclusion').click()
            app.get_by_role('dialog').get_by_role('button',name='Exclude website').click()
            row('example.net').wait_for(state='detached')
            row('example.com').wait_for()
            print(binary.split('/')[-1], 'inline saved settings, add/edit/remove, exclusion, direct route, Overview shortcut, narrow layout passed',flush=True)
        finally:ctx.close()

with sync_playwright() as pw:
    for binary in probe['browsers']:run(pw,binary)
