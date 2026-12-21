"""Focused Phase K (Issue 1: Privacy disclosure & policy) checks in a disposable offline Brave profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
import os, json, hashlib

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/ux-phase-k1/chrome-mv3'
PRIMARY = ROOT / '.output/ux-phase-a/chrome-mv3'
REVIEW = ROOT / 'review/ux-phase-k1'
REVIEW.mkdir(parents=True, exist_ok=True)
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')


def fits_x(p):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), (
        p.evaluate('document.documentElement.scrollWidth'),
        p.evaluate('innerWidth'),
    )


def fits_laptop_y(p):
    sh = p.evaluate('document.documentElement.scrollHeight')
    ih = p.evaluate('innerHeight')
    assert sh <= ih, f'First-install screen scrolled vertically at 1280x800: scrollHeight={sh} > innerHeight={ih}'


def capture(p, name):
    p.screenshot(path=str(REVIEW / (name + '.png')))


errors = []
console_errors = []
remote = []


def attach_listeners(page):
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: remote.append(r.url) if r.url.startswith(('https:', 'http:')) else None)


with TemporaryDirectory(prefix='ir-phase-k1-') as temp, sync_playwright() as pw:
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
        policy_url = f'chrome-extension://{ext_id}/privacy.html'
        manager.close()

        p = ctx.new_page()
        attach_listeners(p)

        # 1. Onboarding disclosure & link (1280x800 light & dark)
        p.goto(root)
        start_btn = p.get_by_role('button', name='Start tracking', exact=True)
        start_btn.wait_for()
        p.locator('.welcome-showcase .art img').wait_for()
        assurance = p.locator('.welcome-assurance')
        expect(assurance).to_contain_text('What it reads:')
        expect(assurance).to_contain_text('No data is sent to our servers.')
        # Verify disclosure appears above Start tracking
        assert assurance.bounding_box()['y'] + assurance.bounding_box()['height'] < start_btn.bounding_box()['y']
        welcome_link = p.locator('.welcome-links a[href="privacy.html"]')
        expect(welcome_link).to_have_text('Privacy policy')
        fits_x(p)
        fits_laptop_y(p)
        capture(p, 'onboarding-light')

        p.emulate_media(color_scheme='dark')
        p.wait_for_timeout(120)
        fits_x(p)
        fits_laptop_y(p)
        capture(p, 'onboarding-dark')
        p.emulate_media(color_scheme='light')

        # 2. Mobile 360px onboarding reflow
        p.set_viewport_size({'width': 360, 'height': 800})
        p.wait_for_timeout(80)
        assert p.evaluate('document.body.scrollWidth <= innerWidth')
        capture(p, 'onboarding-mobile')
        p.set_viewport_size({'width': 1280, 'height': 800})

        # 3. Bundled Privacy policy link from onboarding opens privacy.html cleanly
        with ctx.expect_page() as policy_page_info:
            welcome_link.click()
        policy = policy_page_info.value
        attach_listeners(policy)
        policy.wait_for_url(policy_url)
        policy.wait_for_load_state('domcontentloaded')
        assert policy.url == policy_url, policy.url
        expect(policy.locator('h1')).to_have_text('Privacy Policy')
        expect(policy.locator('main')).to_contain_text('Chrome Web Store User Data Policy')
        fits_x(policy)
        capture(policy, 'privacy-policy-light')

        policy.emulate_media(color_scheme='dark')
        policy.wait_for_timeout(120)
        fits_x(policy)
        capture(policy, 'privacy-policy-dark')
        policy.close()

        # 4. Start tracking -> Settings -> Data & privacy link
        start_btn.click()
        p.get_by_role('button', name='Settings', exact=True).click()
        p.get_by_role('button', name='Data & privacy', exact=True).click()
        settings_link = p.locator('a[href="privacy.html"]')
        expect(settings_link).to_have_text('Privacy policy')
        settings_link.scroll_into_view_if_needed()
        fits_x(p)
        capture(p, 'settings-privacy-link')

        with ctx.expect_page() as settings_policy_info:
            settings_link.click()
        policy2 = settings_policy_info.value
        attach_listeners(policy2)
        policy2.wait_for_url(policy_url)
        policy2.wait_for_load_state('domcontentloaded')
        assert policy2.url == policy_url, policy2.url
        policy2.close()

        assert not errors, f'Page errors: {errors}'
        assert not console_errors, f'Console errors: {console_errors}'
        assert not remote, f'Remote requests: {remote}'

        # Verify manifest & background unchanged vs primary build
        for name in ('manifest.json', 'background.js'):
            h1 = hashlib.sha256((DIST / name).read_bytes()).hexdigest()
            h2 = hashlib.sha256((PRIMARY / name).read_bytes()).hexdigest()
            assert h1 == h2, f'{name} differs from primary build'

        (REVIEW / 'results.json').write_text(json.dumps({
            'ok': True,
            'errors': errors,
            'consoleErrors': console_errors,
            'remoteRequests': remote,
            'stagedDir': str(DIST),
        }, indent=2))
        print('Phase K1 packaged offline check passed!', flush=True)
    finally:
        ctx.close()
