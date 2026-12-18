"""Default-on cumulative toolbar badge checks in disposable offline Chromium profiles."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from reminder_fixture import SEED
import os,time,runpy,re

probe=runpy.run_path(str(Path(__file__).with_name('foreground-check.py')))
BROWSERS=probe['browsers']
LABEL='Show current website’s time on the toolbar icon'

def run(pw,binary):
    with TemporaryDirectory(prefix='ir-badge-browser-') as profile:
        def launch():
            return pw.chromium.launch_persistent_context(profile,executable_path=binary,headless=True,
                color_scheme='dark',viewport={'width':1120,'height':850},ignore_default_args=['--disable-extensions'],
                args=[f'--load-extension={probe["dist"]}',f'--disable-extensions-except={probe["dist"]}',
                    '--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND'])
        def open_app(ctx):
            ctx.set_default_timeout(7000)
            ctx.route('https://example.com/**',lambda r:r.fulfill(body='<h1>Fictional example</h1>',content_type='text/html'))
            ctx.route('https://example.org/**',lambda r:r.fulfill(body='<h1>Fictional example</h1>',content_type='text/html'))
            manager=ctx.new_page();manager.goto('chrome://extensions/')
            item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
            app=ctx.new_page();app.goto('chrome-extension://'+item.get_attribute('id')+'/options.html#settings')
            return app
        def open_site(ctx,url):
            page=ctx.new_page();page.goto(url);page.bring_to_front();return page
        def poll(app,fn,seconds=7):
            end=time.monotonic()+seconds
            while time.monotonic()<end:
                v=fn()
                if v:return v
                app.wait_for_timeout(100)
            raise AssertionError('Timed out waiting for badge state')
        def tab_id(app,url):
            return app.evaluate('url=>chrome.tabs.query({}).then(t=>t.find(x=>x.url===url)?.id)',url)
        def badge(app,tab):return app.evaluate('id=>chrome.action.getBadgeText({tabId:id})',tab)
        def seconds_at_least(app,tab,minimum):
            value=badge(app,tab)
            return value if re.fullmatch(r'\d+s',value) and int(value[:-1])>=minimum else False
        def button(app,label):return app.get_by_role('button',name=label,exact=True)
        def pref(app):return app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report.badge)")
        ctx=launch()
        try:
            app=open_app(ctx);assert not pref(app)
            button(app,'Start tracking').click();button(app,'Pause').click();button(app,'Resume').wait_for()
            app.evaluate(SEED)
            if app.evaluate('chrome.idle.queryState(180)')=='idle' and app.evaluate('chrome.idle.queryState(600)')=='active':
                assert app.evaluate("chrome.runtime.sendMessage({kind:'estimate',idle:600,audio:true}).then(x=>x.ok)")
                print('Disposable test selected 10-minute idle threshold for active trace',flush=True)
            button(app,'Settings').click();button(app,'Appearance & voice').click()
            opt=app.get_by_label(LABEL,exact=True);assert opt.is_checked() and pref(app)
            button(app,'Resume').click();button(app,'Pause').wait_for()
            if os.environ.get('IR_REVIEW_DIR'):
                app.screenshot(path=str(Path(os.environ['IR_REVIEW_DIR'])/'badge-settings.png'),full_page=True)
            first=open_site(ctx,'https://example.com/');a=tab_id(app,first.url)
            poll(app,lambda:badge(app,a)=='1m')
            assert app.evaluate('id=>chrome.action.getBadgeBackgroundColor({tabId:id})',a)==[221,245,104,255]
            assert app.evaluate('id=>chrome.action.getBadgeTextColor({tabId:id})',a)==[23,23,23,255]
            # A fresh site starts in seconds and changes autonomously without a read command.
            second=open_site(ctx,'https://example.org/');b=tab_id(app,second.url)
            initial=poll(app,lambda:re.fullmatch(r'\d+s',badge(app,b)) and badge(app,b))
            try:advanced=poll(app,lambda:seconds_at_least(app,b,int(initial[:-1])+2))
            except AssertionError:
                print('Seconds diagnostic',initial,badge(app,b),app.evaluate("chrome.idle.queryState(180)"),app.evaluate("chrome.idle.queryState(600)"),app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(r=>({activity:r.report?.activity,idle:r.report?.idle}))"),flush=True)
                raise
            assert badge(app,a)=='' and int(advanced[:-1])>=int(initial[:-1])+2
            first.bring_to_front();poll(app,lambda:badge(app,a)=='1m');poll(app,lambda:badge(app,b)=='')
            second.bring_to_front();returned=poll(app,lambda:seconds_at_least(app,b,int(advanced[:-1])-1))
            # Same grouped website in another tab has the daily total, and only one badge stays visible.
            again=open_site(ctx,'https://example.com/?another');c=tab_id(app,again.url)
            poll(app,lambda:badge(app,c)=='1m');assert badge(app,a)=='' and badge(app,b)==''
            window=app.evaluate("chrome.windows.create({url:'https://example.org/?window',focused:true}).then(w=>({id:w.id,tab:w.tabs[0].id}))")
            destination=poll(app,lambda:next((p for p in ctx.pages if p.url=='https://example.org/?window'),None))
            destination.bring_to_front();app.wait_for_timeout(400)
            focused=app.evaluate("chrome.windows.getAll({populate:false}).then(ws=>ws.filter(w=>w.focused&&w.type==='normal').map(w=>w.id))")
            if focused==[window['id']]:
                poll(app,lambda:seconds_at_least(app,window['tab'],int(advanced[:-1])-1))
                print('Verified focused second window displayed its grouped total',flush=True)
            elif len(focused)!=1:
                poll(app,lambda:badge(app,c)=='' and badge(app,window['tab'])=='')
                assert app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(x=>x.report.activity)")=='no-focus'
                print('Headless multiple-focus ambiguity cleared both badges',flush=True)
            else:
                raise AssertionError('Unexpected uniquely focused window')
            assert badge(app,c)==''
            app.evaluate('id=>chrome.windows.remove(id)',window['id'])
            blank=ctx.new_page();blank.goto('about:blank');blank.bring_to_front();poll(app,lambda:badge(app,c)=='')
            app.bring_to_front();button(app,'Pause').click();button(app,'Resume').wait_for()
            assert not badge(app,a) and not badge(app,b) and not badge(app,c) and pref(app)
            assert app.evaluate("chrome.storage.session.get('badgeTab').then(x=>!Object.hasOwn(x,'badgeTab'))")
            button(app,'Resume').click();button(app,'Pause').wait_for()
            again.bring_to_front();poll(app,lambda:badge(app,c)=='1m')
            print(binary.split('/')[-1], 'default-on after consent, seconds',initial,'to',advanced,'return',returned, 'daily site switching, same-key tabs, pause, resume, colors passed',flush=True)
            if os.environ.get('IR_BADGE_LIFECYCLE'):
                session=ctx.new_cdp_session(app)
                app.wait_for_timeout(37000)
                suspended=not any(t['type']=='service_worker' and t['url'].startswith('chrome-extension://') for t in session.send('Target.getTargets')['targetInfos'])
                first.bring_to_front();poll(app,lambda:badge(app,a)=='1m');assert badge(app,c)==''
                session.detach();print('37-second idle worker suspension observed:',suspended,flush=True)
        finally:ctx.close()
        ctx=launch()
        try:
            app=open_app(ctx);button(app,'Appearance & voice').click();opt=app.get_by_label(LABEL,exact=True);assert opt.is_checked()
            again=open_site(ctx,'https://example.com/?restart');a=tab_id(app,again.url);poll(app,lambda:re.fullmatch(r'\d+m',badge(app,a)))
            app.bring_to_front();opt.click();poll(app,lambda:not pref(app));again.bring_to_front();app.wait_for_timeout(1300);assert badge(app,a)==''
        finally:ctx.close()
        ctx=launch()
        try:
            app=open_app(ctx);button(app,'Appearance & voice').click();opt=app.get_by_label(LABEL,exact=True);assert not opt.is_checked() and not pref(app)
            again=open_site(ctx,'https://example.com/?disabled-restart');a=tab_id(app,again.url);app.wait_for_timeout(1300);assert badge(app,a)==''
            app.bring_to_front();opt.click();poll(app,lambda:pref(app));app.wait_for_timeout(250);again.bring_to_front()
            try:poll(app,lambda:badge(app,a)!='')
            except AssertionError:
                print('Re-enable diagnostic',app.evaluate("chrome.windows.getAll({populate:false}).then(ws=>ws.map(w=>({id:w.id,focused:w.focused})))"),app.evaluate("chrome.tabs.query({active:true}).then(ts=>ts.map(t=>({id:t.id,window:t.windowId})))"),a,app.evaluate("chrome.storage.session.get('badgeTab')"),app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(r=>({activity:r.report?.activity,status:r.report?.status,badge:r.report?.badge}))"),badge(app,a),flush=True)
                raise
            app.bring_to_front();assert app.evaluate("chrome.runtime.sendMessage({kind:'reset'}).then(x=>x.ok)")
            poll(app,lambda:badge(app,a)=='');assert not pref(app)
            print('Restarts preserved enabled and disabled preferences; erase cleared badge',flush=True)
        finally:ctx.close()

with sync_playwright() as pw:
    for binary in BROWSERS:run(pw,binary)
