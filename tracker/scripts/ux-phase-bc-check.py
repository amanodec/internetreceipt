"""Focused B+C packaged UI checks. Disposable offline profile and fictional records only."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from reminder_fixture import SEED
import json
import os

ROOT = Path(__file__).resolve().parents[1]
DIST = Path(os.environ.get('IR_UX_DIST', ROOT / '.output/ux-phase-bc/chrome-mv3')).resolve()
REVIEW = ROOT / 'review/ux-phase-bc'
REVIEW.mkdir(parents=True, exist_ok=True)
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
AUDIT = """() => {
 const send=chrome.runtime.sendMessage.bind(chrome.runtime);
 window.bc={kinds:[],hold:false,waiting:[],fail:false};
 chrome.runtime.sendMessage=(command,...rest)=>{
   bc.kinds.push(command.kind);
   if(command.kind==='read'&&bc.fail){bc.fail=false;return Promise.resolve({ok:false,error:'interrupted'});}
   if(command.kind==='read'&&bc.hold)return new Promise(resolve=>bc.waiting.push(()=>resolve(send(command,...rest))));
   return send(command,...rest);
 };
}"""

def button(page, name):
    return page.get_by_role('button', name=name, exact=True)

def capture(page, name):
    page.screenshot(path=str(REVIEW / (name + '.png')), animations='disabled')

def fits(page):
    if not page.evaluate('document.documentElement.scrollWidth <= innerWidth'):
        print(page.evaluate("JSON.stringify({width:innerWidth,overflow:[...document.querySelectorAll('*')].filter(n=>n.getBoundingClientRect().right>innerWidth+1).map(n=>({tag:n.tagName,cls:n.className,right:n.getBoundingClientRect().right,width:n.getBoundingClientRect().width})).slice(-12)})"),flush=True)
        capture(page,'overflow')
        raise AssertionError('horizontal overflow')
    panel = page.locator('.calendar-panel')
    if panel.count():
        r = panel.bounding_box()
        assert r['x'] >= 0 and r['x'] + r['width'] <= page.viewport_size['width'] + 1, r

with TemporaryDirectory(prefix='ir-ux-bc-') as temp, sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(
        temp, executable_path=BROWSER, headless=True, offline=True,
        viewport={'width': 1180, 'height': 920}, color_scheme='light',
        ignore_default_args=['--disable-extensions'],
        args=[f'--disable-extensions-except={DIST}', f'--load-extension={DIST}',
              '--disable-background-networking', '--disable-component-update',
              '--disable-sync', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND'])
    try:
        ctx.set_default_timeout(6000)
        manager = ctx.new_page(); manager.goto('chrome://extensions/')
        item = manager.locator('extensions-item').filter(has_text='InternetReceipt'); item.wait_for()
        root = f"chrome-extension://{item.get_attribute('id')}/"; manager.close()
        app = ctx.new_page(); errors = []
        app.on('pageerror', lambda error: errors.append(str(error)))
        app.goto(root + 'options.html')
        button(app, 'Start tracking').click(); button(app, 'Pause').click()
        button(app, 'Resume').wait_for(); app.evaluate(SEED); app.reload()
        app.locator('.overview-grid').wait_for(); app.evaluate(AUDIT)
        button(app,'Settings').click()
        checkbox=app.locator('input[type=checkbox]').first
        checkbox.wait_for();checkbox.scroll_into_view_if_needed()
        def face(node):
            return node.evaluate("n=>{const s=getComputedStyle(n);return {background:s.backgroundColor,border:s.borderColor,shadow:s.boxShadow,outline:s.outline,transform:s.transform,transition:s.transitionDuration}}")
        label=checkbox.locator('..')
        for theme in ['light','dark']:
            app.emulate_media(color_scheme=theme)
            for checked in [False,True]:
                checkbox.evaluate('(n,v)=>{n.checked=v}',checked)
                app.mouse.move(0,0);rest=face(checkbox);label_rest=face(label)
                checkbox.hover();app.wait_for_timeout(160)
                assert face(checkbox)==rest, (rest,face(checkbox))
                assert face(label)==label_rest, (label_rest,face(label))
                if checked:
                    assert rest['background']==checkbox.evaluate('n=>getComputedStyle(n).accentColor')
            capture(app,'checkbox-'+theme)
        app.keyboard.press('Tab');checkbox.focus()
        expect(checkbox).to_be_focused()
        app.emulate_media(forced_colors='active')
        assert checkbox.evaluate('n=>getComputedStyle(n).appearance')=='auto'
        app.emulate_media(forced_colors='none',color_scheme='light')
        button(app,'Overview').click()
        today = app.evaluate("chrome.runtime.sendMessage({kind:'read'}).then(r=>r.report.today)")
        for view in ['Overview', 'Receipt']:
            button(app, view).click()
            app.evaluate("bc.hold=true; window.originalNav=document.querySelector('.period-nav');window.originalSurface=document.querySelector('.overview-grid,.private-receipt-col>.paper');window.surfaceBox=originalSurface.getBoundingClientRect().toJSON();window.navBox=originalNav.getBoundingClientRect().toJSON()")
            app.get_by_role('radio', name='Week', exact=True).locator('..').click()
            app.wait_for_function('bc.waiting.length===1')
            assert app.evaluate("document.querySelector('.period-nav')===originalNav")
            expect(app.locator('.report-status')).to_contain_text('Opening')
            assert app.evaluate("document.querySelector('.overview-grid,.private-receipt-col>.paper')===originalSurface")
            expect(app.locator('.overview-grid,.private-receipt-col>.paper')).to_have_attribute('aria-busy','true')
            assert app.evaluate("Math.abs(originalSurface.getBoundingClientRect().height-surfaceBox.height)<1")
            assert app.evaluate("Math.abs(originalNav.getBoundingClientRect().height-navBox.height)<1")
            assert 'example.com' not in app.locator('.overview-grid,.private-receipt-col>.paper').inner_text()
            capture(app, view.lower() + '-pending')
            app.evaluate('bc.hold=false;bc.waiting.shift()()')
            expect(app.locator('.report-status')).to_have_text('')
            assert app.evaluate("document.querySelector('.period-nav')===originalNav")
            # Exploration changes no worker command count; keyboard commits once.
            before = app.evaluate('bc.kinds.length')
            app.locator('.calendar-trigger').click()
            expect(app.get_by_role('dialog', name='Choose reporting date')).to_be_visible()
            expect(app.locator('.calendar-grid [role=gridcell]')).to_have_count(42)
            app.keyboard.press('ArrowLeft'); app.keyboard.press('Home'); app.keyboard.press('End')
            app.keyboard.press('PageUp'); app.keyboard.press('PageDown')
            button(app, 'Previous month').click(); button(app, 'Next month').click()
            assert app.evaluate('bc.kinds.length') == before
            capture(app, view.lower() + '-calendar')
            app.keyboard.press('Escape'); expect(app.locator('.calendar-trigger')).to_be_focused()
            expect(button(app, 'Type date')).to_have_count(0)
            expect(app.locator('input[type=date]')).to_have_count(0)
            button(app, 'Today').click(); expect(app.locator('.report-status')).to_have_text('')
            app.evaluate('bc.fail=true'); app.get_by_role('button', name='Previous period:', exact=False).click()
            expect(app.locator('.report-status')).to_contain_text('unavailable')
            assert app.evaluate("document.querySelector('.period-nav')===originalNav")
            expect(app.locator('.overview-grid,.private-receipt-col>.paper')).to_have_attribute('aria-busy','true')
            assert 'example.com' not in app.locator('.overview-grid,.private-receipt-col>.paper').inner_text()
            button(app, 'Retry').click(); expect(app.locator('.report-status')).to_have_text('')
            for width in [320, 360, 760, 1180]:
                app.set_viewport_size({'width': width, 'height': 920})
                app.locator('.calendar-trigger').click(); fits(app)
                if width in [320, 1180]: capture(app, f'{view.lower()}-{width}')
                app.keyboard.press('Escape')
            app.emulate_media(color_scheme='dark', reduced_motion='reduce')
            app.locator('.calendar-trigger').click(); capture(app, view.lower() + '-dark-still')
            app.emulate_media(forced_colors='active'); fits(app)
            app.keyboard.press('Escape'); app.emulate_media(color_scheme='light', reduced_motion='no-preference', forced_colors='none')
        button(app, 'Overview').click(); app.get_by_role('radio', name='Week', exact=True).locator('..').click()
        expect(app.locator('.report-status')).to_have_text('')
        column = app.locator('.plot-column:enabled').first
        column.focus(); expect(app.locator('#chart-readout')).not_to_have_text('')
        column.click(); expect(app.locator('.report-status')).to_have_text('')
        expect(app.locator('.report-heading')).to_be_focused()
        assert app.locator('.hour-column').count() == 24
        app.locator('.hour-column').first.focus(); expect(app.locator('#chart-readout')).to_contain_text('00:00')
        app.keyboard.press('Escape'); expect(app.locator('#chart-readout')).to_have_text('')
        app.get_by_role('radio', name='Week', exact=True).locator('..').click()
        expect(app.locator('.report-status')).to_have_text('')
        assert app.locator('.marked-weekday').count() == 1
        # Presentation-only fixture for simultaneous reminders. No real alarm or engine change.
        popup = ctx.new_page(); popup.set_viewport_size({'width': 376, 'height': 900})
        popup.add_init_script("""(()=>{
          const send=chrome.runtime.sendMessage.bind(chrome.runtime);
          chrome.runtime.sendMessage=async(c,...args)=>{const r=await send(c,...args);
            if(c.kind==='read'&&r.ok&&r.report){const p=r.report;p.status='on';p.activity='active';p.reminderPending=p.today;p.day.sites['example.org']={ms:30000,visits:1};p.day.buckets[48]+=30000;p.periodDays=p.periodDays.map(d=>d.date===p.today?p.day:d);
              p.focus.session=null;p.focus.slip={id:'fictional-slip',finishedAt:Date.now(),mode:'timed',plannedMs:1500000,elapsedMs:1500000,early:false,delayed:true,browsingMs:0,audioMs:0,opens:0,blocks:0,partial:false,breakMs:300000,breakUsed:true,dates:[p.today],intention:null,reflection:null};p.focus.completion={id:'fictional-completion',phase:'break',finishedAt:Date.now(),delayed:true,popupAttempted:true,chimePending:false,dates:[p.today]};}
            return r;};
        })()""")
        popup.goto(root + 'popup.html'); button(popup, 'Show today’s summary').click()
        expect(button(popup, 'View receipt')).to_have_class('button primary')
        expect(button(popup, 'Start another Focus')).to_have_class('button secondary')
        expect(button(popup, 'View Focus receipt')).to_be_visible()
        first = popup.locator('.contributor-strip button').first
        first.focus(); expect(popup.locator('.contributor-readout')).not_to_have_text('')
        bounds = popup.locator('.contributor-readout').bounding_box()
        popup.locator('.contributor-strip button').nth(1).focus()
        assert popup.locator('.contributor-readout').bounding_box() == bounds
        first.hover(); expect(popup.locator('.contributor-readout')).to_contain_text('example.com')
        popup.mouse.move(10,10); expect(popup.locator('.contributor-readout')).to_contain_text('example.org')
        popup.keyboard.press('Escape'); expect(popup.locator('.contributor-readout')).to_have_text('')
        fits(popup); capture(popup, 'popup-simultaneous')
        assert not errors, errors
        print('Packaged B+C checks passed: stable shells, failures, calendar selection, keyboard, local-only exploration, chart drill, 320–1180 px, dark/still/forced colors and simultaneous popup reminders.', flush=True)
    finally:
        ctx.close()
