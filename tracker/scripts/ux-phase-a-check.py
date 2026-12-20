"""Focused Phase A UI checks in a fresh, offline Brave profile.

Only synthetic activity. Holds one existing command in the document to inspect
pending states. No background worker debugger, timer or tracking benchmark.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
import os
from reminder_fixture import SEED

ROOT = Path(__file__).resolve().parents[1]
DIST = Path(os.environ.get('IR_UX_DIST', ROOT / '.output/ux-phase-a/chrome-mv3')).resolve()
REVIEW = Path(os.environ.get('IR_REVIEW_DIR', ROOT / 'review/ux-phase-a'))
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')
REVIEW.mkdir(parents=True, exist_ok=True)

# Only command kinds are recorded, never payloads. A held action is still
# submitted through the real worker after release.
HOLD = """() => {
  const send = chrome.runtime.sendMessage.bind(chrome.runtime);
  window.phaseA = { kinds: [], hold: null, fail: null, release: null };
  chrome.runtime.sendMessage = (command, ...rest) => {
    phaseA.kinds.push(command.kind);
    if (phaseA.fail === command.kind) {
      phaseA.fail = null;
      return Promise.resolve({ok:false,error:'interrupted'});
    }
    if (phaseA.hold !== command.kind) return send(command, ...rest);
    phaseA.hold = null;
    return new Promise(resolve => { phaseA.release = () => {
      phaseA.release = null;
      resolve(send(command, ...rest));
    }; });
  };
}"""

def style(locator, prop, pseudo=None):
    return locator.evaluate('(node, args) => getComputedStyle(node, args[1])[args[0]]', [prop, pseudo])

def capture(page, name):
    target = page.locator('main.popup') if name.startswith('popup-') else page
    target.screenshot(path=str(REVIEW / (name + '.png')), animations='allow')

def fits(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'horizontal page overflow'

def button(page, name):
    return page.get_by_role('button', name=name, exact=True)

def focus_is(page, locator):
    expect(locator).to_be_focused()

with TemporaryDirectory(prefix='ir-ux-a-') as temp, sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(
        str(Path(temp) / 'profile'), executable_path=BROWSER, headless=True,
        viewport={'width': 1180, 'height': 920}, color_scheme='light', offline=True,
        ignore_default_args=['--disable-extensions'],
        args=[f'--disable-extensions-except={DIST}', f'--load-extension={DIST}',
              '--disable-background-networking', '--disable-component-update',
              '--disable-sync', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND'])
    try:
        ctx.set_default_timeout(6000)
        manager = ctx.new_page()
        manager.goto('chrome://extensions/')
        item = manager.locator('extensions-item').filter(has_text='InternetReceipt')
        item.wait_for()
        root = f"chrome-extension://{item.get_attribute('id')}/"
        manager.close()
        app = ctx.new_page()
        errors = []
        app.on('pageerror', lambda e: errors.append(str(e)))
        app.goto(root+'options.html')
        start = button(app, 'Start tracking')
        start.scroll_into_view_if_needed()
        bounds = start.bounding_box()
        start.hover()
        app.wait_for_timeout(150)
        assert style(start, 'backgroundColor') == 'rgb(210, 235, 88)'
        app.mouse.down()
        app.wait_for_timeout(90)
        assert start.bounding_box() == bounds, 'press moved the hit area'
        assert style(start, 'backgroundColor') == 'rgb(197, 222, 78)'
        app.mouse.up()
        button(app, 'Pause').wait_for()
        # Reuse the established sealed synthetic-day fixture in a paused test
        # profile. This is a visual fixture, independent of measurement accuracy.
        button(app, 'Pause').click()
        button(app, 'Resume').wait_for()
        app.evaluate(SEED)
        button(app, 'Resume').click()
        button(app, 'Pause').wait_for()
        app.evaluate(HOLD)
        button(app, 'Overview').click()
        app.locator('.site-table').wait_for()
        next_period = app.get_by_role('button', name='Next period:', exact=False)
        expect(next_period).to_be_disabled()
        calls_before = app.evaluate('phaseA.kinds.length')
        before = [style(next_period, p) for p in ('backgroundColor','boxShadow','borderColor')]
        next_period.hover(force=True)
        app.wait_for_timeout(140)
        assert before == [style(next_period, p) for p in ('backgroundColor','boxShadow','borderColor')]
        app.mouse.down()
        assert before == [style(next_period, p) for p in ('backgroundColor','boxShadow','borderColor')]
        app.mouse.up()
        assert style(next_period, 'cursor') == 'not-allowed'
        assert app.evaluate('phaseA.kinds.length') == calls_before

        # Main navigation updates its semantics and marker without moving.
        settings = button(app, 'Settings')
        app.mouse.move(0, 0)
        rect = settings.bounding_box()
        settings.focus()
        app.keyboard.press('Tab')
        app.keyboard.press('Shift+Tab')
        assert style(settings, 'outlineStyle') == 'solid'
        settings.press('Enter')
        expect(settings).to_have_attribute('aria-current', 'page')
        app.wait_for_timeout(180)
        assert style(settings, 'transform', '::after') == 'matrix(1, 0, 0, 1, 0, 0)'
        assert settings.bounding_box() == rect
        button(app,'Focus').click()
        settings.click()
        expect(settings).to_have_attribute('aria-current','page')
        expect(app.get_by_role('heading',name='Settings',exact=True)).to_be_visible()
        button(app, 'Appearance & voice').click()
        expect(button(app, 'Appearance & voice')).to_have_attribute('aria-current', 'true')
        theme = app.get_by_label('Theme', exact=True)
        app.mouse.move(0, 0)
        theme.focus()
        app.keyboard.press('Tab')
        app.keyboard.press('Shift+Tab')
        app.wait_for_timeout(180)
        capture(app, 'settings-light')

        # Pending controls preserve their occupied space; trust confirmed state.
        app.evaluate("phaseA.hold = 'preferences'")
        theme.select_option('dark')
        expect(theme).to_be_disabled()
        expect(theme).to_have_attribute('aria-busy', 'true')
        assert style(theme, 'cursor') == 'progress'
        app.wait_for_function("phaseA.release !== null")
        assert app.locator('html').get_attribute('data-theme') == 'light'
        app.evaluate('phaseA.release()')
        expect(theme).to_be_enabled()
        expect(app.locator('html')).to_have_attribute('data-theme', 'dark')
        app.mouse.move(0, 0)
        theme.focus()
        app.keyboard.press('Tab')
        app.keyboard.press('Shift+Tab')
        app.wait_for_timeout(160)
        capture(app, 'settings-dark')

        # A held Pause stays a single real mutation despite another pointer click.
        app.evaluate("phaseA.hold = 'pause'")
        pause = button(app, 'Pause')
        box = pause.bounding_box()
        pause.click()
        expect(pause).to_be_disabled()
        expect(pause).to_have_attribute('aria-busy', 'true')
        assert pause.bounding_box() == box and style(pause, 'cursor') == 'progress'
        app.mouse.click(box['x']+box['width']/2, box['y']+box['height']/2)
        assert app.evaluate("phaseA.kinds.filter(k=>k==='pause').length") == 1
        capture(app, 'pending-pause-dark')
        app.evaluate('phaseA.release()')
        button(app, 'Resume').wait_for()

        # Native dialog containment, cancel-first and return to an existing opener.
        button(app, 'Data & privacy').click()
        erase = button(app, 'Erase everything and stop')
        erase.scroll_into_view_if_needed()
        erase.focus()
        erase.press('Enter')
        dialog = app.get_by_role('dialog')
        cancel = button(dialog, 'Cancel')
        focus_is(app, cancel)
        app.keyboard.press('Tab')
        focus_is(app, button(dialog, 'Erase everything and stop'))
        app.keyboard.press('Shift+Tab')
        focus_is(app, cancel)
        app.keyboard.press('Shift+Tab')
        assert dialog.evaluate('(node) => node.contains(document.activeElement) || document.activeElement === document.body')
        cancel.focus()
        app.wait_for_timeout(165)
        capture(app, 'confirm-dark')
        app.keyboard.press('Escape')
        expect(dialog).not_to_be_visible()
        focus_is(app, erase)
        assert app.evaluate("phaseA.kinds.filter(k=>k==='reset').length") == 0

        # A disabled Configure opener returns to the adjacent hostname input.
        button(app, 'Website controls').click()
        host = app.get_by_label('Add a website', exact=True)
        host.fill('example.com')
        configure = button(app, 'Configure')
        configure.click()
        dialog = app.get_by_role('dialog')
        focus_is(app, button(dialog, 'Cancel'))
        app.emulate_media(reduced_motion='reduce')
        expect(dialog.get_by_label('Daily time budget')).to_be_visible()
        assert style(dialog, 'animationName') == 'none'
        app.keyboard.press('Escape')
        expect(dialog).not_to_be_visible()
        focus_is(app, host)
        expect(configure).to_be_disabled()

        button(app, 'Appearance & voice').click()
        theme.select_option('system')
        expect(theme).to_be_enabled()
        app.emulate_media(color_scheme='dark')
        expect(app.locator('html')).to_have_attribute('data-theme','dark')
        app.emulate_media(color_scheme='light')
        expect(app.locator('html')).to_have_attribute('data-theme','light')
        # Reduced motion applies to live marker changes; forced colours retain native focus.
        assert style(settings,'transitionDuration','::after') == '0s'
        app.emulate_media(forced_colors='active')
        theme.focus()
        app.keyboard.press('Tab')
        app.keyboard.press('Shift+Tab')
        assert style(theme,'outlineStyle') == 'solid'
        assert style(theme,'appearance') == 'auto'
        capture(app, 'forced-colors')
        app.emulate_media(forced_colors='none',reduced_motion='no-preference')

        # Test actual native fieldsets and a stable disclosure at narrow widths.
        button(app, 'Focus').click()
        preset = app.locator('.focus-segmented input').first
        preset.focus()
        app.keyboard.press('Tab')
        app.keyboard.press('Shift+Tab')
        assert style(preset.locator('..').locator('span'), 'outlineStyle') == 'solid'
        for width in (320,360):
            app.set_viewport_size({'width':width,'height':800})
            fits(app)
        capture(app, 'focus-360-light')
        disabled_radios=app.locator('.segmented input:disabled')
        assert disabled_radios.count() > 0
        assert style(disabled_radios.first, 'opacity') == '0'
        button(app, 'Overview').click()
        for width in (320,360):
            app.set_viewport_size({'width':width,'height':800})
            fits(app)
        detail = app.get_by_text('Exact recorded time',exact=True)
        detail.focus()
        detail.press('Enter')
        expect(detail.locator('..')).to_have_attribute('open','')
        detail.press('Enter')
        assert not detail.locator('..').evaluate('(node) => node.open')
        button(app, 'Receipt').click()
        paper = app.locator('article.paper')
        expect(paper).to_be_visible()
        assert style(paper,'backgroundColor') == 'rgb(253, 251, 243)'
        fits(app)

        app.set_viewport_size({'width':1180,'height':920})
        app.evaluate('async()=>{const tab=await chrome.tabs.getCurrent(); await chrome.tabs.setZoom(tab.id,2)}')
        app.wait_for_function('innerWidth < 700')
        fits(app)
        app.evaluate('async()=>{const tab=await chrome.tabs.getCurrent(); await chrome.tabs.setZoom(tab.id,1)}')
        app.wait_for_function('innerWidth > 1000')

        # The existing print delivery lock disables the entire choice fieldset.
        # Inspect that foundation state on one synthetic Numbers only proof.
        button(app,'Make a shareable receipt').click()
        expect(app.locator('nav button[aria-current]')).to_have_text('Receipt')
        save = app.get_by_role('button',name='Save PNG · 0 websites',exact=True)
        expect(save).to_be_enabled()
        app.evaluate("phaseA.hold = 'export'")
        save.click()
        expect(save).to_be_disabled()
        expect(save).to_have_attribute('aria-busy','true')
        options=app.locator('fieldset.share-options')
        expect(options).to_have_attribute('aria-busy','true')
        style_radio=app.get_by_role('radio',name='Midnight',exact=True)
        expect(style_radio).to_be_disabled()
        label=style_radio.locator('..')
        before=style(label,'backgroundColor')
        label.hover(force=True)
        app.wait_for_timeout(150)
        assert style(label,'backgroundColor') == before
        assert style(label,'cursor') in ('not-allowed','progress')
        force_format=app.locator('.format-choices input:disabled').first
        assert style(force_format,'opacity') == '0'
        capture(app,'share-pending-light')
        with app.expect_download() as download:
            app.evaluate('phaseA.release()')
        assert download.value.suggested_filename.endswith('.png')
        expect(save).to_be_enabled()
        button(app,'← Private receipt').click()

        # Review packaged popup documents at their native layout width in both themes.
        popup = ctx.new_page()
        popup.set_viewport_size({'width':376,'height':640})
        popup.goto(root+'popup.html')
        view = button(popup,'View receipt')
        view.wait_for()
        expect(view).to_be_enabled()
        popup.mouse.move(0,0)
        capture(popup,'popup-light')
        view.hover()
        popup.wait_for_timeout(150)
        assert style(view,'backgroundColor') == 'rgb(210, 235, 88)'
        capture(popup,'popup-hover-light')
        box = view.bounding_box()
        popup.mouse.down()
        popup.wait_for_timeout(90)
        assert view.bounding_box() == box
        capture(popup,'popup-pressed-light')
        popup.mouse.move(0,0)
        popup.mouse.up()
        popup.emulate_media(color_scheme='dark')
        expect(popup.locator('html')).to_have_attribute('data-theme','dark')
        popup.mouse.move(0,0)
        capture(popup,'popup-dark')
        fits(popup)
        popup.close()

        # An interrupted existing mutation retains the recovery route. The
        # test adapter declines this one message without touching stored data.
        app.bring_to_front()
        button(app, 'Settings').click()
        button(app, 'Appearance & voice').click()
        theme = app.get_by_label('Theme',exact=True)
        expect(theme).to_be_enabled()
        app.evaluate("phaseA.fail = 'preferences'")
        theme.select_option('dark')
        expect(app.get_by_text('Tracking interrupted.',exact=False).first).to_be_visible()
        capture(app, 'interrupted-light')
        button(app,'Retry').click()
        expect(theme).to_be_enabled()
        expect(theme).to_have_value('system')
        assert not errors, errors
        print('Phase A packaged offline Brave: stable hit targets, disabled/pending, command fence, navigation, native modals/focus, live theme/reduced motion, forced colors, interrupted recovery, 200% zoom, 320/360/376 px passed.')
    finally:
        ctx.close()
