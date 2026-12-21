"""Focused Phase K (Issue 2: voluntary controls, defaults, Focus popup disclosure) checks."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
import os, json, hashlib

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/ux-phase-k2/chrome-mv3'
PRIMARY = ROOT / '.output/ux-phase-a/chrome-mv3'
REVIEW = ROOT / 'review/ux-phase-k2'
REVIEW.mkdir(parents=True, exist_ok=True)
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')

errors = []
console_errors = []
remote = []


def attach(page):
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: remote.append(r.url) if r.url.startswith(('https:', 'http:')) else None)


with TemporaryDirectory(prefix='ir-phase-k2-') as temp, sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(
        temp,
        executable_path=BROWSER,
        headless=True,
        offline=True,
        viewport={'width': 1280, 'height': 800},
        color_scheme='light',
        ignore_default_args=['--disable-extensions'],
        args=[
            f'--disable-extensions-except={DIST}',
            f'--load-extension={DIST}',
            '--disable-background-networking',
            '--disable-component-update',
            '--disable-sync',
            '--no-first-run',
            '--host-resolver-rules=MAP * ~NOTFOUND',
        ],
    )
    try:
        ctx.set_default_timeout(4500)
        manager = ctx.new_page()
        manager.goto('chrome://extensions/')
        item = manager.locator('extensions-item').filter(has_text='InternetReceipt')
        item.wait_for()
        ext_id = item.get_attribute('id')
        root = f'chrome-extension://{ext_id}/options.html'
        manager.close()

        p = ctx.new_page()
        attach(p)
        p.goto(root)
        p.get_by_role('button', name='Start tracking', exact=True).click()

        # 1. Verify site budgets empty & daily reminders off by default
        p.get_by_role('button', name='Settings', exact=True).click()
        p.get_by_role('button', name='Website controls', exact=True).click()
        expect(p.locator('.site-directory')).to_contain_text('No website controls yet.')
        p.get_by_role('button', name='Receipts & reminders', exact=True).click()
        expect(p.locator('.reminder-settings')).to_contain_text('Off. Enable to get a reminder in your toolbar.')

        # 2. Verify Focus defaults to Timer only & discloses completion popup above Start Focus
        p.get_by_role('button', name='Focus', exact=True).click()
        start_focus = p.get_by_role('button', name='Start Focus', exact=True)
        start_focus.wait_for()
        assert p.get_by_label('Timer only').is_checked()
        disclosure_copy = p.locator('.focus-card').get_by_text('opens the toolbar popup once (toggle this off below)')
        expect(disclosure_copy).to_be_visible()
        assert disclosure_copy.bounding_box()['y'] + disclosure_copy.bounding_box()['height'] < start_focus.bounding_box()['y']
        p.screenshot(path=str(REVIEW / 'focus-disclosure-on.png'))

        # 3. Toggle autoOpen off in the disclosure and verify live copy update
        summary = p.locator('.focus-prefs-disclosure summary')
        expect(summary).to_have_text('Toolbar badge, popup & chime')
        summary.click()
        popup_checkbox = p.get_by_label('Show completion popup when Focus or break ends')
        assert popup_checkbox.is_checked()
        popup_checkbox.click()
        expect(popup_checkbox).not_to_be_checked()
        expect(p.locator('.focus-card').get_by_text('Completion popup is off; a toolbar dot marks finished timers.')).to_be_visible()
        p.screenshot(path=str(REVIEW / 'focus-disclosure-off.png'))

        assert not errors, f'Page errors: {errors}'
        assert not console_errors, f'Console errors: {console_errors}'
        assert not remote, f'Remote requests: {remote}'

        for name in ('manifest.json', 'background.js'):
            assert hashlib.sha256((DIST / name).read_bytes()).hexdigest() == hashlib.sha256((PRIMARY / name).read_bytes()).hexdigest(), name

        (REVIEW / 'results.json').write_text(json.dumps({
            'ok': True,
            'errors': errors,
            'consoleErrors': console_errors,
            'remoteRequests': remote,
            'stagedDir': str(DIST),
        }, indent=2))
        print('Phase K2 packaged offline check passed!', flush=True)
    finally:
        ctx.close()
