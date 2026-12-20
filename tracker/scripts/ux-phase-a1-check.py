"""Short comparative UI audit for Phase A.1, using only disposable offline profiles.

IR_UX_DIST chooses a packaged extension. IR_REVIEW_DIR records synthetic captures
and geometry. IR_ASSERT_FIXED=1 applies the corrected-state assertions.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from reminder_fixture import SEED
import json
import os

ROOT = Path(__file__).resolve().parents[1]
DIST = Path(os.environ.get('IR_UX_DIST', ROOT / '.output/ux-phase-a1/chrome-mv3')).resolve()
REVIEW = Path(os.environ.get('IR_REVIEW_DIR', ROOT / 'review/ux-phase-a1/after'))
FIXED = os.environ.get('IR_ASSERT_FIXED', '1') == '1'
CLOCK_ONLY = os.environ.get('IR_CLOCK_ONLY') == '1'
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
REVIEW.mkdir(parents=True, exist_ok=True)

# Only existing command kinds and UI timer installations are observed. The
# adapter can hold a real command until the corresponding screen is inspected.
HOLD = """() => {
  const send = chrome.runtime.sendMessage.bind(chrome.runtime);
  window.audit = { kinds: [], hold: [], waiting: null, fail: null, send };
  chrome.runtime.sendMessage = (command, ...rest) => {
    audit.kinds.push(command.kind);
    if (audit.fail === command.kind) {
      audit.fail = null;
      return Promise.resolve({ok:false,error:'interrupted'});
    }
    if (audit.hold[0] !== command.kind) return send(command, ...rest);
    audit.hold.shift();
    return new Promise(resolve => { audit.waiting = {kind:command.kind, release:() => {
      audit.waiting = null;
      resolve(send(command, ...rest));
    }}; });
  };
}"""

CLOCK = """() => {
  const interval = window.setInterval.bind(window);
  window.clockAudit = {starts:0, suspended:false};
  window.setInterval = (fn, delay, ...args) => {
    if (delay !== 1000 || typeof fn !== 'function') return interval(fn, delay, ...args);
    clockAudit.starts++;
    return interval((...values) => {
      if (!clockAudit.suspended) fn(...values);
    }, delay, ...args);
  };
}"""

def button(page, name):
    return page.get_by_role('button', name=name, exact=True)

def capture(page, name, popup=False):
    target = page.locator('main.popup') if popup else page
    target.screenshot(path=str(REVIEW/(name+'.png')), animations='allow')

def style(locator, prop):
    return locator.evaluate('(node,prop) => getComputedStyle(node)[prop]', prop)

def rect(locator):
    box = locator.bounding_box()
    assert box, 'expected visible target'
    return [round(box[k],1) for k in ('x','y','width','height')]

def row_geometry(form):
    field = rect(form.locator('input'))
    action = rect(form.locator('button'))
    return {'field':field, 'action':action, 'aligned':abs(field[1]-action[1])<1}

def popup_geometry(page):
    return {key:rect(page.locator(selector)) for key, selector in {
        'popup':'main.popup', 'status':'.status-row', 'toggle':'.status-row button',
        'hero':'.popup-total .hero-number', 'contributors':'.contributors-block',
        'receipt':'.popup-content > .button'
    }.items()}

def same_footprints(first, second):
    for key in first:
        assert all(abs(x-y)<1 for x,y in zip(first[key],second[key])), (key,first[key],second[key])

def wait_held(page, kind):
    page.wait_for_function('(kind) => audit.waiting?.kind === kind', arg=kind)

def release(page):
    page.evaluate('audit.waiting.release()')

def fits(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

def seconds(text):
    value=0
    for item in text.split(':'):
        value=value*60+int(item)
    return value

def session_snapshot(page):
    return page.evaluate("""async()=>{const r=await audit.send({kind:'read'});
      const {id,phase,paused,anchor,deadline,elapsed}=r.report.focus.session;
      return {id,phase,paused,anchor,deadline,elapsed,now:Date.now()};}""")

geometry=json.loads((REVIEW/'geometry.json').read_text()) if CLOCK_ONLY and (REVIEW/'geometry.json').exists() else {}
with TemporaryDirectory(prefix='ir-ux-a1-') as temp, sync_playwright() as pw:
    ctx=pw.chromium.launch_persistent_context(str(Path(temp)/'profile'),executable_path=BROWSER,
        headless=True,viewport={'width':1180,'height':920},color_scheme='light',offline=True,
        ignore_default_args=['--disable-extensions'],accept_downloads=True,
        args=[f'--disable-extensions-except={DIST}',f'--load-extension={DIST}',
            '--disable-background-networking','--disable-component-update','--disable-sync',
            '--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND'])
    try:
        ctx.set_default_timeout(6000)
        manager=ctx.new_page();manager.goto('chrome://extensions/')
        item=manager.locator('extensions-item').filter(has_text='InternetReceipt');item.wait_for()
        root=f"chrome-extension://{item.get_attribute('id')}/"
        manager.close()
        app=ctx.new_page()
        errors=[];app.on('pageerror',lambda e: errors.append(str(e)))
        app.goto(root+'options.html')
        button(app,'Start tracking').wait_for()
        capture(app,'consent')
        button(app,'Start tracking').click()
        button(app,'Pause').click();button(app,'Resume').wait_for()
        app.evaluate(SEED)
        button(app,'Resume').click();button(app,'Pause').wait_for()
        app.evaluate(HOLD);app.evaluate(CLOCK)
        button(app,'Overview').click();app.locator('.site-table').wait_for()
        capture(app,'overview')

        if not CLOCK_ONLY:
            # Same wide and compact form paths as the user's review.
            button(app,'Settings').click();capture(app,'tracking')
            button(app,'Website controls').click()
            host=app.get_by_label('Add a website',exact=True);host.wait_for()
            app.get_by_text('No website controls yet.',exact=True).wait_for()
            forms=app.locator('.site-add')
            geometry['website_wide']=[row_geometry(forms.nth(i)) for i in range(forms.count())]
            capture(app,'website-empty')
            heading_before=rect(app.get_by_role('heading',name='Settings',exact=True))
            if FIXED:
                assert all(item['aligned'] for item in geometry['website_wide'])
            host.fill('example.org')
            button(app,'Configure').click()
            dialog=app.get_by_role('dialog')
            dialog.get_by_label('Daily time budget').check()
            dialog.get_by_label('Whole minutes per day').fill('45')
            app.wait_for_timeout(170)
            capture(app,'site-dialog')
            radio=dialog.get_by_label('Mindful',exact=True)
            label=radio.locator('..')
            app.mouse.move(0,0)
            resting=[style(label,p) for p in ('backgroundColor','boxShadow','borderColor')]
            label.hover();app.wait_for_timeout(150)
            hovered=[style(label,p) for p in ('backgroundColor','boxShadow','borderColor')]
            geometry['radio_hover']={'rest':resting,'hover':hovered}
            capture(app,'radio-hover')
            if FIXED:
                assert resting==hovered, geometry['radio_hover']
            ask_before=rect(dialog.get_by_label('Ask when I visit'))
            dialog_before=rect(dialog)
            radio.check()
            geometry['mode_selection_ask_before']=ask_before
            geometry['mode_selection_ask_after']=rect(dialog.get_by_label('Ask when I visit'))
            if FIXED:
                assert geometry['mode_selection_ask_before']==geometry['mode_selection_ask_after']
                assert rect(dialog)==dialog_before
                radio.focus()
                app.keyboard.press('Tab');app.keyboard.press('Shift+Tab')
                expect(radio).to_be_focused()
                assert style(radio,'outlineStyle')=='solid'
                capture(app,'radio-keyboard')
            button(dialog,'Save').click()
            rule=app.get_by_role('button',name='Edit controls for example.org')
            rule.wait_for()
            app.mouse.move(0,0);capture(app,'website-configured')
            geometry['settings_heading_before']=heading_before
            geometry['settings_heading_after']=rect(app.get_by_role('heading',name='Settings',exact=True))
            if FIXED: assert geometry['settings_heading_after']==heading_before
            for width in (760,420,360,320):
                app.set_viewport_size({'width':width,'height':840})
                fits(app)
                geometry[f'website_{width}']=[row_geometry(forms.nth(i)) for i in range(forms.count())]
                if width==360: capture(app,'website-360')
                if FIXED:
                    if width==760: assert all(item['aligned'] for item in geometry[f'website_{width}'])
                    if width<=360: assert all(not item['aligned'] for item in geometry[f'website_{width}'])
            app.set_viewport_size({'width':1180,'height':920})
            for category,name in [('Appearance & voice','appearance'),('Receipts & reminders','reminders'),('Data & privacy','privacy')]:
                button(app,category).click();app.mouse.move(0,0);capture(app,name)

            # Reproduce the pre-existing Day/Week disappearance while the report is held.
            button(app,'Receipt').click()
            capture(app,'receipt')
            app.evaluate("audit.hold=['read']")
            app.locator('.period-nav label').filter(has_text='Week').click()
            wait_held(app,'read')
            geometry['receipt_pending']={'period_nav':app.locator('.period-nav').count(),'paper':app.locator('.paper').count()}
            assert geometry['receipt_pending']=={'period_nav':0,'paper':0}
            capture(app,'receipt-day-week-pending')
            release(app)
            app.get_by_label('Week',exact=True).wait_for()
            expect(app.get_by_label('Week',exact=True)).to_be_checked()
            app.locator('.period-nav label').filter(has_text='Day').click()
            app.get_by_label('Day',exact=True).wait_for()
            button(app,'Make a shareable receipt').click()
            app.get_by_role('button',name='Save PNG · 0 websites',exact=True).wait_for()
            capture(app,'share')
            button(app,'← Private receipt').click()

            # Hold each toggle and its existing report read separately. The
            # worker has committed by the second hold but the UI has not yet read it.
            popup=ctx.new_page();popup.set_viewport_size({'width':376,'height':640})
            popup.goto(root+'popup.html');button(popup,'Pause').wait_for()
            popup.evaluate(HOLD)
            popup.mouse.move(0,0);capture(popup,'popup-on',True)
            geometry['popup_on']=popup_geometry(popup)
            for action,command,confirmed in [('Pause','pause','Resume'),('Resume','resume','Pause')]:
                popup.evaluate('(kind)=>audit.hold=[kind,"read"]',command)
                toggle=button(popup,action)
                toggle.click();wait_held(popup,command)
                expect(toggle).to_be_disabled()
                expect(popup.locator('.status-row .status')).to_contain_text('Tracking on' if command=='pause' else 'Paused')
                geometry[f'popup_{command}_held']=popup_geometry(popup)
                capture(popup,f'popup-{command}-held',True)
                box=toggle.bounding_box()
                popup.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
                assert popup.evaluate('(kind)=>audit.kinds.filter(k=>k===kind).length',command)==1
                release(popup);wait_held(popup,'read')
                expect(toggle).to_be_disabled()
                expect(popup.locator('.status-row .status')).to_contain_text('Tracking on' if command=='pause' else 'Paused')
                geometry[f'popup_{command}_await_read']=popup_geometry(popup)
                capture(popup,f'popup-{command}-await-read',True)
                release(popup);expect(button(popup,confirmed)).to_be_enabled()
                expect(popup.locator('.status-row .status')).to_contain_text('Paused' if command=='pause' else 'Tracking on')
                popup.mouse.move(0,0)
                geometry[f'popup_{command}_confirmed']=popup_geometry(popup)
                capture(popup,f'popup-{command}-confirmed',True)
                if FIXED:
                    for suffix in ('held','await_read','confirmed'):
                        same_footprints(geometry['popup_on'],geometry[f'popup_{command}_{suffix}'])
            if FIXED:
                popup.evaluate("audit.fail='pause'")
                button(popup,'Pause').click()
                expect(popup.get_by_text('Tracking interrupted.',exact=False).first).to_be_visible()
                button(popup,'Retry').click();expect(button(popup,'Pause')).to_be_enabled()
                popup.emulate_media(color_scheme='dark')
                expect(popup.locator('html')).to_have_attribute('data-theme','dark')
                popup.mouse.move(0,0);capture(popup,'popup-dark',True)
                dark_start=popup_geometry(popup)
                popup.emulate_media(reduced_motion='reduce')
                button(popup,'Pause').click();expect(button(popup,'Resume')).to_be_enabled()
                same_footprints(dark_start,popup_geometry(popup))
                capture(popup,'popup-dark-paused',True)
                button(popup,'Resume').click();expect(button(popup,'Pause')).to_be_enabled()
                same_footprints(dark_start,popup_geometry(popup))
                popup.emulate_media(reduced_motion='no-preference')

        else:
            popup=ctx.new_page();popup.set_viewport_size({'width':376,'height':640})
            popup.goto(root+'popup.html');button(popup,'Pause').wait_for()

        # A deliberately suspended UI interval models missed display ticks
        # while a popup has focus. Timer authority remains in the real worker.
        app.bring_to_front();button(app,'Focus').click()
        preset=app.get_by_label('50m focus · 10m break',exact=True)
        preset_surface=preset.locator('..').locator('span')
        app.mouse.move(0,0);before=style(preset_surface,'backgroundColor')
        preset_surface.hover(force=True);app.wait_for_timeout(140)
        geometry['segment_hover']={'rest':before,'hover':style(preset_surface,'backgroundColor')}
        if FIXED:
            assert geometry['segment_hover']['rest']==geometry['segment_hover']['hover']
            selected=app.get_by_label('25m focus · 5m break',exact=True)
            selected.focus();app.keyboard.press('Tab');app.keyboard.press('Shift+Tab')
            expect(selected).to_be_focused()
            assert style(selected.locator('..').locator('span'),'outlineStyle')=='solid'
            app.emulate_media(forced_colors='active')
            tile=selected.locator('..').locator('span')
            selected_bounds=rect(tile);other_bounds=rect(preset_surface)
            preset.check()
            assert rect(tile)==selected_bounds and rect(preset_surface)==other_bounds
            selected.check()
            app.emulate_media(forced_colors='none')
        capture(app,'focus-radio-hover')
        app.get_by_label('Block distractions',exact=True).check()
        geometry['focus_add']=row_geometry(app.locator('.focus-page .site-add'))
        capture(app,'focus-add')
        if FIXED: assert geometry['focus_add']['aligned']
        app.get_by_label('Timer only',exact=True).check()
        button(app,'Start Focus').click()
        clock=app.locator('.focus-clock');clock.wait_for()
        app.wait_for_timeout(1100)
        before=session_snapshot(app)
        geometry['focus_clock_before']=clock.inner_text()
        starts=app.evaluate('clockAudit.starts')
        app.evaluate("clockAudit.suspended=true; audit.hold=['read']")
        popup.bring_to_front()
        popup.wait_for_timeout(3100)
        app.bring_to_front()
        # Headless tab selection does not consistently deliver window focus.
        # Exercise the same existing focus listener explicitly if needed.
        supplied_focus=app.evaluate("""()=>{if(audit.hold[0]==='read'&&!audit.waiting){
          window.dispatchEvent(new Event('focus'));return true;
        }return false;}""")
        geometry['focus_event_supplied']=supplied_focus
        wait_held(app,'read')
        app.evaluate('clockAudit.suspended=false')
        geometry['focus_clock_on_return']=clock.inner_text()
        geometry['focus_return_expected']=max(0,(before['deadline']-app.evaluate('Date.now()'))//1000)
        release(app)
        app.wait_for_timeout(1100)
        after=session_snapshot(app)
        geometry['focus_clock_after']=clock.inner_text()
        geometry['focus_interval_restarts']=app.evaluate('clockAudit.starts')-starts
        assert {k:before[k] for k in ('id','phase','paused','anchor','deadline','elapsed')}=={k:after[k] for k in ('id','phase','paused','anchor','deadline','elapsed')}, 'timer authority changed'
        expected=max(0,(after['deadline']-after['now'])//1000)
        assert abs(seconds(clock.inner_text())-expected)<=1, (clock.inner_text(),expected)
        if FIXED:
            assert geometry['focus_interval_restarts']==0, geometry['focus_interval_restarts']
            assert abs(seconds(geometry['focus_clock_on_return']) - geometry['focus_return_expected'])<=1
        capture(app,'focus-return')
        assert not errors, errors
        print(json.dumps(geometry,indent=2))
        print('Focused UX A.1 checks complete', DIST.name, 'fixed assertions',FIXED, flush=True)
    finally:
        (REVIEW/'geometry.json').write_text(json.dumps(geometry,indent=2)+'\n')
        ctx.close()
