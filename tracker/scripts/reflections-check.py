"""Offline packaged Reflections verification in a disposable Brave profile.
Tests Daily Reflections (including zero-browsing historical date), Focus Intention &
durable Focus Reflections (surviving Dismiss and subsequent sessions), Website Notes
(rule-independent, surviving date deletion, deleted on exclusion), boundary isolation
(popup.html, options.html#intervention, Weekly Receipt), mobile 360px layout, and reset.
All dates, sites, and notes are synthetic.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import os
import time

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/chrome-mv3'
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')

with TemporaryDirectory(prefix='internetreceipt-reflections-') as temp, sync_playwright() as pw:
    temp = Path(temp)
    ctx = pw.chromium.launch_persistent_context(
        str(temp / 'profile'),
        executable_path=BROWSER,
        headless=True,
        color_scheme='dark',
        viewport={'width': 1180, 'height': 920},
        offline=True,
        ignore_default_args=['--disable-extensions'],
        args=[
            f'--disable-extensions-except={DIST}',
            f'--load-extension={DIST}',
            '--disable-background-networking',
            '--disable-component-update',
            '--disable-sync',
            '--no-proxy-server',
            '--no-first-run',
            '--host-resolver-rules=MAP * ~NOTFOUND',
        ],
    )
    errors = []
    ctx.route('https://example.com/**', lambda r: r.fulfill(body='<h1>Blocked test page</h1>', content_type='text/html'))
    try:
        ctx.set_default_timeout(9000)
        manager = ctx.new_page()
        manager.goto('chrome://extensions/')
        item = manager.locator('extensions-item').filter(has_text='InternetReceipt')
        item.wait_for()
        root = f"chrome-extension://{item.get_attribute('id')}/"
        manager.close()

        app = ctx.new_page()
        app.on('pageerror', lambda exc: errors.append(str(exc)))
        app.goto(root + 'options.html')
        app.get_by_role('button', name='Start tracking', exact=True).click()
        app.get_by_role('button', name='Pause', exact=True).wait_for()

        # 1. Daily Reflection on Today & prior zero-browsing date
        app.get_by_role('button', name='Receipt', exact=True).click()
        app.get_by_role('button', name='+ Add a reflection', exact=True).click()
        daily_text = 'CANARY_DAILY_REFLECTION_1'
        app.get_by_label('Daily reflection', exact=True).fill(daily_text)
        app.get_by_role('button', name='Save', exact=True).click()
        app.get_by_text(daily_text, exact=True).wait_for()

        # Reload app to confirm encrypted IDB persistence
        app.reload()
        app.get_by_role('button', name='Receipt', exact=True).click()
        app.get_by_text(daily_text, exact=True).wait_for()

        # Navigate to yesterday (zero browsing) and add a reflection
        app.locator('.date-stepper button').first.click()
        app.get_by_text('No record for this period.', exact=True).wait_for()
        app.get_by_role('button', name='+ Add a reflection', exact=True).click()
        yesterday_text = 'CANARY_YESTERDAY_OFFLINE'
        app.get_by_label('Daily reflection', exact=True).fill(yesterday_text)
        app.get_by_role('button', name='Save', exact=True).click()
        app.get_by_text(yesterday_text, exact=True).wait_for()

        # Return to Today and check Week receipt remains aggregate-only
        app.get_by_role('button', name='Today', exact=True).click()
        app.get_by_text(daily_text, exact=True).wait_for()
        app.locator('fieldset.segmented label', has_text='Week').click()
        assert app.get_by_text(daily_text).count() == 0
        assert app.get_by_role('button', name='+ Add a reflection').count() == 0
        app.locator('fieldset.segmented label', has_text='Day').click()
        app.get_by_text(daily_text, exact=True).wait_for()

        # 2. Focus Intention -> Intervention omission -> Popup omission -> Durable attachment
        app.get_by_role('button', name='Focus', exact=True).click()
        goal1 = 'CANARY_FOCUS_GOAL_1'
        app.get_by_label('What are you focusing on?', exact=False).fill(goal1)
        app.get_by_label('Block distractions', exact=False).check()
        app.get_by_label('Add site to block').fill('example.com')
        app.get_by_role('button', name='Add', exact=True).click()
        app.get_by_role('button', name='Start Focus', exact=True).click()
        app.get_by_text(f'Focusing on: “{goal1}”', exact=True).wait_for()

        # Popup omits intention
        popup = ctx.new_page()
        popup.goto(root + 'popup.html')
        popup.locator('.popup-focus-link').wait_for()
        assert goal1 not in popup.locator('body').inner_text()
        popup.close()

        # Blocked site -> intervention omits intention
        site = ctx.new_page()
        site.goto('https://example.com/')
        site.bring_to_front()
        end = time.monotonic() + 8
        slips = lambda: [p for p in ctx.pages if p.url.endswith('#intervention')]
        while time.monotonic() < end and not slips():
            app.wait_for_timeout(50)
        assert len(slips()) == 1
        guard = slips()[0]
        guard.get_by_text('Focus session active', exact=True).wait_for()
        assert goal1 not in guard.locator('body').inner_text()
        guard.get_by_role('button', name='Return to focus', exact=True).click()
        guard.wait_for_url('**/options.html#focus')
        guard.close()

        # Finish first Focus session, save accomplishment, dismiss slip, start & finish second session
        app.bring_to_front()
        app.get_by_role('button', name='Finish now', exact=True).click()
        app.get_by_text(goal1, exact=True).wait_for()
        acc1 = 'CANARY_FOCUS_ACCOMPLISHMENT_1'
        app.get_by_label('What did you accomplish?', exact=False).fill(acc1)
        app.get_by_role('button', name='Save', exact=True).click()
        app.get_by_text('Saved to daily receipt', exact=False).wait_for()
        app.get_by_role('button', name='Dismiss', exact=True).click()

        goal2 = 'CANARY_FOCUS_GOAL_2'
        acc2 = 'CANARY_FOCUS_ACCOMPLISHMENT_2'
        app.get_by_label('What are you focusing on?', exact=False).fill(goal2)
        app.get_by_role('button', name='Start Focus', exact=True).click()
        app.get_by_role('button', name='Finish now', exact=True).click()
        app.get_by_label('What did you accomplish?', exact=False).fill(acc2)
        app.get_by_role('button', name='Save', exact=True).click()
        app.get_by_text('Saved to daily receipt', exact=False).wait_for()

        # Verify popup omits all reflections/intentions even with completed Focus slip
        popup2 = ctx.new_page()
        popup2.goto(root + 'popup.html')
        popup2.get_by_role('button', name='View receipt', exact=True).wait_for()
        body_text = popup2.locator('body').inner_text()
        for canary in (daily_text, goal1, acc1, goal2, acc2):
            assert canary not in body_text
        popup2.close()

        # Open Private Receipt and confirm BOTH Focus reflections survived!
        app.get_by_role('button', name='Receipt', exact=True).click()
        app.get_by_text('FOCUS REFLECTIONS', exact=True).wait_for()
        app.get_by_text(acc1, exact=True).wait_for()
        app.get_by_text(acc2, exact=True).wait_for()
        app.get_by_text('Intention', exact=True).first.wait_for()
        app.get_by_text(goal1, exact=True).wait_for()

        # 3. Website Notes (rule-independent), date deletion survival, exclusion removal, mobile 360px
        app.get_by_role('button', name='Settings', exact=True).click()
        app.get_by_role('button', name='Website controls', exact=True).click()
        app.get_by_label('Add a website', exact=True).fill('arxiv.org')
        app.get_by_role('button', name='Configure', exact=True).click()
        dialog = app.get_by_role('dialog')
        note_text = 'CANARY_SITE_NOTE_PREPRINTS'
        dialog.get_by_label('Private note', exact=False).fill(note_text)
        dialog.get_by_role('button', name='Save', exact=True).click()
        row = app.get_by_role('button', name='Edit controls for arxiv.org', exact=True)
        row.wait_for()
        assert 'Note ·' in row.inner_text()

        # Delete Today in Data & privacy -> removes today's reflections, keeps arxiv.org Website Note!
        app.get_by_role('button', name='Data & privacy', exact=True).click()
        app.get_by_role('button', name='Delete date', exact=True).click()
        app.get_by_role('dialog').get_by_text('Daily or Focus reflections', exact=False).wait_for()
        app.get_by_role('dialog').get_by_role('button', name='Delete date', exact=True).click()
        app.get_by_role('button', name='Website controls', exact=True).click()
        row.wait_for()

        # Check 360px mobile layout on Private Receipt & Website Controls
        app.set_viewport_size({'width': 360, 'height': 850})
        assert app.evaluate('document.documentElement.scrollWidth <= innerWidth')
        app.get_by_role('button', name='Receipt', exact=True).click()
        assert app.evaluate('document.documentElement.scrollWidth <= innerWidth')
        app.set_viewport_size({'width': 1180, 'height': 920})

        # Exclude arxiv.org -> disclosure mentions private note, note removed atomically
        app.get_by_role('button', name='Settings', exact=True).click()
        app.get_by_role('button', name='Website controls', exact=True).click()
        app.get_by_label('Website hostname', exact=True).fill('arxiv.org')
        app.get_by_role('button', name='Add exclusion', exact=True).click()
        app.get_by_role('dialog').get_by_text('private note', exact=False).wait_for()
        app.get_by_role('dialog').get_by_role('button', name='Exclude website', exact=True).click()
        row.wait_for(state='detached')

        # Erase everything and stop -> wipes remaining yesterday reflection cleanly
        app.get_by_role('button', name='Data & privacy', exact=True).click()
        app.get_by_role('button', name='Erase everything and stop', exact=True).click()
        app.get_by_role('dialog').get_by_role('button', name='Erase everything and stop', exact=True).click()
        app.get_by_role('button', name='Start tracking', exact=True).wait_for()

        assert not errors, f'Unexpected page errors: {errors}'
        print('Brave packaged Reflections verification passed!', flush=True)
    finally:
        ctx.close()
