"""Focused Phase K (Issue 3: production name, browser-neutral copy, manifest/worker invariance) checks."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
import os, json, hashlib

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / '.output/ux-phase-k3/chrome-mv3'
PRIMARY = ROOT / '.output/ux-phase-a/chrome-mv3'
REVIEW = ROOT / 'review/ux-phase-k3'
REVIEW.mkdir(parents=True, exist_ok=True)
BROWSER = os.environ.get('IR_BROWSER', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser')

# 1. Manifest diff check: only `name` may differ; background.js must match byte-for-byte
m_k3 = json.loads((DIST / 'manifest.json').read_text())
m_pri = json.loads((PRIMARY / 'manifest.json').read_text())
assert m_k3['name'] == 'InternetReceipt', m_k3['name']
assert m_pri['name'] == 'InternetReceipt · Private build', m_pri['name']
assert {k: v for k, v in m_k3.items() if k != 'name'} == {k: v for k, v in m_pri.items() if k != 'name'}
assert hashlib.sha256((DIST / 'background.js').read_bytes()).hexdigest() == hashlib.sha256((PRIMARY / 'background.js').read_bytes()).hexdigest()

# 2. Bundle string audit: zero built JS/HTML/CSS references to "Brave" or "Private build"
for asset in sorted(DIST.rglob('*')):
    if asset.is_file() and asset.suffix in ('.js', '.html', '.css', '.json'):
        text = asset.read_text(errors='ignore')
        assert 'Brave' not in text, f'Found Brave in {asset}'
        assert 'Private build' not in text, f'Found Private build in {asset}'

errors = []
console_errors = []
remote = []


def attach(page):
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: remote.append(r.url) if r.url.startswith(('https:', 'http:')) else None)


with TemporaryDirectory(prefix='ir-phase-k3-') as temp, sync_playwright() as pw:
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
        assert 'Private build' not in item.inner_text()
        ext_id = item.get_attribute('id')
        root = f'chrome-extension://{ext_id}/options.html'
        manager.close()

        p = ctx.new_page()
        attach(p)
        p.goto(root)

        # Preserve Issue 1 onboarding check
        expect(p.locator('.welcome-assurance')).to_contain_text('No data is sent to our servers.')
        expect(p.locator('.welcome-links a[href="privacy.html"]')).to_have_text('Privacy policy')
        p.get_by_role('button', name='Start tracking', exact=True).click()

        # Preserve Issue 2 Focus disclosure check
        p.get_by_role('button', name='Focus', exact=True).click()
        expect(p.locator('.focus-card')).to_contain_text('opens the toolbar popup once (toggle this off below)')

        # Issue 3 neutral browser copy check in Settings -> Data & privacy
        p.get_by_role('button', name='Settings', exact=True).click()
        p.get_by_role('button', name='Data & privacy', exact=True).click()
        expect(p.locator('main')).to_contain_text('Cleanup may wait until your browser is open.')
        assert 'Brave' not in p.locator('main').inner_text()
        p.screenshot(path=str(REVIEW / 'settings-neutral-copy.png'))

        assert not errors, f'Page errors: {errors}'
        assert not console_errors, f'Console errors: {console_errors}'
        assert not remote, f'Remote requests: {remote}'

        (REVIEW / 'results.json').write_text(json.dumps({
            'ok': True,
            'manifestName': m_k3['name'],
            'manifestOnlyNameChanged': True,
            'backgroundShaMatchesPrimary': True,
            'errors': errors,
            'consoleErrors': console_errors,
            'remoteRequests': remote,
            'stagedDir': str(DIST),
        }, indent=2))
        print('Phase K3 packaged offline check passed!', flush=True)
    finally:
        ctx.close()
